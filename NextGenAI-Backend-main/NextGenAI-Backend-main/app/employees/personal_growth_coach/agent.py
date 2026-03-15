"""
Personal Growth Coach Agent - LangGraph implementation.

Supports three task types:
- daily_plan
- checklist
- routine

Each task type generates one clear, comprehensive output.
"""

from __future__ import annotations

import hashlib
import json
import logging
import threading
import time
import uuid
from contextvars import ContextVar
from datetime import datetime, timedelta
from typing import Literal, Dict, List, Tuple, Optional

from langgraph.graph import StateGraph, END, START

from .llm_chat import GPTClient
from app.employees.personal_growth_coach import prompts
from app.employees.personal_growth_coach.schemas import (
    TaskType,
    Status,
    PersonalGrowthCoachState,
    PersonalGrowthCoachInput,
)
from app.memory.shared_memory import SharedMemoryService
from app.core.agent_inspirations import get_inspiration
import os

logger = logging.getLogger(__name__)

# Maximum number of messages to keep in conversation history
# Prevents LangSmith payload size issues (25MB limit) while maintaining recent context
# Configurable via environment variable (default: 100 messages)
MAX_HISTORY_MESSAGES = int(os.getenv("MAX_HISTORY_MESSAGES", "100"))

# Correlation ID for request tracing
request_id: ContextVar[Optional[str]] = ContextVar('request_id', default=None)


class PersonalGrowthCoachAgent:
    """LangGraph-powered Personal Growth Coach agent."""

    def __init__(self) -> None:
        self.client = GPTClient()
        self.shared_memory = SharedMemoryService().get_memory()
        self.graph = self._build_graph().compile(checkpointer=self.shared_memory)
        
        # Rate limiting (in-memory)
        self._request_times: List[float] = []
        self._rate_limit_lock = threading.Lock()  # Thread-safe rate limiting
        self._max_requests_per_minute = 60
        
        # Simple caching (in-memory)
        self._cache: Dict[str, Tuple[dict, datetime]] = {}
        self._cache_ttl = timedelta(hours=1)
        self._max_cache_size = 100  # Prevent memory exhaustion
        
        # Input sanitization patterns
        self._dangerous_patterns = [
            "ignore previous instructions",
            "forget everything",
            "you are now",
            "disregard",
            "system:",
            "assistant:",
        ]
        self._max_input_length = 10000

    # ------------------------------------------------------------------ #
    # Public API
    # ------------------------------------------------------------------ #
    def process(self, inputs: dict) -> dict:
        """
        Process a coaching request.

        Args:
            inputs: Dictionary with key:
                - input (required): Natural language input
                  Examples:
                  - "Create a daily plan to improve my productivity"
                  - "Create a checklist for starting a fitness routine"
                  - "Create a morning routine to boost energy"
                  - OR "prompt" (alias for input, chat-style)

        Returns:
            Plain dict with status, output_content, and any clarifications/errors.
        """
        # Generate correlation ID for request tracing
        req_id = request_id.get() or str(uuid.uuid4())
        request_id.set(req_id)
        logger.info(f"[req_id={req_id}] Processing coaching request")
        
        # Allow alias "prompt" as input key (chat-style input)
        if "input" not in inputs and "prompt" in inputs:
            inputs = dict(inputs)
            inputs["input"] = inputs.pop("prompt")
        
        # 1. Check rate limit
        if not self._check_rate_limit():
            logger.warning(f"[req_id={req_id}] Rate limit exceeded")
            return {
                "status": "error",
                "error_message": (
                    "Rate limit exceeded. You're making requests too quickly. "
                    "Please wait a moment and try again."
                ),
            }
        
        # 2. Sanitize input
        sanitized_input, warning = self._sanitize_input(inputs.get("input", ""))
        if warning:
            logger.warning(f"[req_id={req_id}] Input sanitization warning: {warning}")
        inputs["input"] = sanitized_input
        
        # Validate input using Pydantic model
        validated = PersonalGrowthCoachInput(**inputs)

        # 3. Check cache
        cache_key = self._get_cache_key(inputs)
        cached_result = self._get_from_cache(cache_key)
        if cached_result:
            logger.info(f"[req_id={req_id}] Cache hit - returning cached result")
            return cached_result
        
        # 4. Configure thread for LangGraph memory
        # Use agent-specific thread_id to prevent state leakage from other agents
        agent_specific_thread_id = f"{validated.session_id}_personal_growth_coach"
        run_config = {"configurable": {"thread_id": agent_specific_thread_id}}
        
        # Get existing state from memory (if any) to preserve conversation history
        existing_history = []
        try:
            existing_state = self.graph.get_state(run_config)
            if existing_state and existing_state.values:
                # Extract history from existing state
                existing_state_values = existing_state.values
                if isinstance(existing_state_values, dict):
                    existing_history = existing_state_values.get("history", [])
                elif hasattr(existing_state_values, "history"):
                    existing_history = existing_state_values.history
                    
            # Ensure history is a list
            if not isinstance(existing_history, list):
                existing_history = []
                
            logger.debug(f"[req_id={req_id}] Loaded {len(existing_history)} messages from history")
        except Exception as e:
            # If no existing state or error, start fresh
            logger.debug(f"[req_id={req_id}] No existing state found or error loading: {e}")
            existing_history = []
        
        # Append new message to existing history
        updated_history = existing_history + [{"role": "user", "content": validated.input}]
        
        # Truncate history to prevent LangSmith payload size issues
        if len(updated_history) > MAX_HISTORY_MESSAGES:
            original_count = len(updated_history)
            updated_history = updated_history[-MAX_HISTORY_MESSAGES:]
            logger.info(f"[req_id={req_id}] History truncated: {original_count} → {MAX_HISTORY_MESSAGES} messages (prevents LangSmith payload size issues)")
        
        # Prepare state data with updated history
        state_data = validated.model_dump()
        state_data["history"] = updated_history

        # 5. Process request with checkpointer
        try:
            result = self.graph.invoke(state_data, config=run_config)
            
            # LangGraph may return a dict; normalize to model
            if isinstance(result, dict):
                result_state = PersonalGrowthCoachState.model_validate(result)
            else:
                result_state = result
        except Exception as e:
            logger.error(f"[req_id={req_id}] Graph invocation failed: {e}")
            return {
                "status": "error",
                "error_message": "An internal error occurred while processing your request.",
            }
        
        response = self._state_to_response(result_state)
        
        # 5. Cache successful results
        if response.get("status") == "completed":
            self._save_to_cache(cache_key, response)
        
        logger.info(f"[req_id={req_id}] Request completed with status: {response.get('status')}")
        return response

    # ------------------------------------------------------------------ #
    # Graph construction
    # ------------------------------------------------------------------ #
    def _build_graph(self):
        graph = StateGraph(PersonalGrowthCoachState)

        graph.add_node("validate_input", self._validate_input)
        graph.add_node("extract_input_details", self._extract_input_details)
        graph.add_node("determine_task_type", self._determine_task_type)
        graph.add_node("process_coaching_task", self._process_coaching_task)
        graph.add_node("request_clarification", self._request_clarification)

        # Entry point
        graph.add_edge(START, "validate_input")

        # Terminal nodes
        graph.add_edge("request_clarification", END)
        graph.add_conditional_edges(
            "process_coaching_task",
            self._route_after_process,
            {
                "end": END,
            },
        )

        # Conditional routing after validation
        graph.add_conditional_edges(
            "validate_input",
            self._route_after_validation,
            {
                "clarify": "request_clarification",
                "extract": "extract_input_details",
            },
        )

        # After extracting input details, determine task type
        graph.add_conditional_edges(
            "extract_input_details",
            self._route_after_extraction,
            {
                "clarify": "request_clarification",
                "determine_task": "determine_task_type",
            },
        )

        # After determining task type, check if clarification is needed
        graph.add_conditional_edges(
            "determine_task_type",
            self._route_after_determination,
            {
                "clarify": "request_clarification",
                "process": "process_coaching_task",
            },
        )

        return graph

    # ------------------------------------------------------------------ #
    # Node implementations
    # ------------------------------------------------------------------ #
    def _validate_input(self, state: PersonalGrowthCoachState) -> PersonalGrowthCoachState:
        """
        Validate that input exists and is not empty.

        Extraction of details happens in extract_input_details node.
        """
        # Reset transient state fields for a new turn
        state.clarification_needed = False
        state.clarification_message = None
        state.missing_fields = []
        
        user_input = state.input.strip() if state.input else ""

        user_input = state.input.strip() if state.input else ""
        content_lower = user_input.lower().strip()
        simple_greetings = ["hi", "hello", "hey", "good morning", "good afternoon", "good evening", "greetings", "thanks", "thank you"]

        # If it's a short message but we have history, it might be a follow-up answer
        is_follow_up = len(state.history) > 1 and len(user_input.split()) <= 3

        if not user_input or content_lower in simple_greetings or (len(user_input.split()) <= 2 and not is_follow_up):
            # Simple greetings or very short messages should get friendly response
            state.clarification_needed = True
            state.missing_fields = ["input"]
            if content_lower in simple_greetings:
                state.clarification_message = (
                    f"Hello! I'm your Personal Growth Coach, ready to help with daily plans, checklists, and routines. "
                    f"What would you like me to help you with today?"
                )
            else:
                # Generate context-aware empty input message
                req_id = request_id.get() or "unknown"
                try:
                    system_prompt = "You are a Personal Growth Coach, an NXTGENAI Digital Employee. Generate clear, friendly clarification messages that help users understand what information you need."
                    user_prompt = (
                        f"User input: '{user_input[:100] if user_input else '(empty or very short message)'}'\n\n"
                        f"You are a Personal Growth Coach. The user sent an empty or very short message. "
                        f"Generate a brief, helpful clarification message (2-3 sentences max) that:\n"
                        f"1. Acknowledges what they might be trying to do\n"
                        f"2. Clearly explains what personal growth coaching information you need\n"
                        f"3. Provides 1-2 specific examples of what they can request (daily plans, checklists, routines)\n"
                        f"Keep it professional, friendly, and encouraging. Use Australian spelling."
                    )
                    messages = [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ]
                    response = self.client.chat(messages, max_tokens=150)
                    state.clarification_message = response["content"].strip()
                except Exception as e:
                    logger.warning(f"[req_id={req_id}] Failed to generate clarification: {e}")
                    # Fallback: try simpler LLM call
                    try:
                        messages = [
                            {"role": "user", "content": f"User said: '{user_input[:50] if user_input else 'nothing'}'. As Personal Growth Coach, ask what they need help with (daily plans, checklists, routines). Keep under 2 sentences."}
                        ]
                        response = self.client.chat(messages, max_tokens=100)
                        state.clarification_message = response["content"].strip()
                    except Exception:
                        state.clarification_message = "I'm ready to help with your personal growth needs! I can assist with daily plans, checklists, and routines. What would you like me to help you with?"
            
            # Add inspiration to the message
            state.clarification_message += get_inspiration("personal_growth_coach")

            # Reset task-specific fields on greeting or empty input to allow fresh start
            state.user_goals = None
            state.time_frame = None
            state.focus_areas = None
            state.current_habits = None
            state.challenges = None
            state.motivation_type = None
            state.preferred_format = None
            state.task_type = None
            state.output_content = None

            state.status = Status.CLARIFYING
            return state

        state.validated = True
        state.status = Status.PROCESSING
        return state

    def _extract_input_details(self, state: PersonalGrowthCoachState) -> PersonalGrowthCoachState:
        """
        Extract user_goals and optional fields from natural language input.

        Uses LLM to parse the input and extract structured information.
        First validates if input is coaching-related.
        """
        # Always run extraction to catch follow-up information
        try:
            # TINY validation call - no system prompt needed
            validation_prompt = prompts.build_capability_validation_prompt(state.input, state.history)
            validation_messages = [
                {"role": "user", "content": validation_prompt},
            ]

            validation_response = self.client.chat(validation_messages, max_tokens=50)
            validation_result = validation_response["content"].strip().upper()

            # Check if input is NOT coaching-related
            if "NOT_COACHING" in validation_result or "NOT COACHING" in validation_result:
                state.clarification_needed = True
                state.missing_fields = ["coaching_task"]
                state.clarification_message = self._generate_capability_clarification(state.input)
                
                # Add inspiration to the message
                state.clarification_message += get_inspiration("personal_growth_coach")

                # Reset task-specific fields on irrelevant input
                state.user_goals = None
                state.time_frame = None
                state.focus_areas = None
                state.current_habits = None
                state.challenges = None
                state.motivation_type = None
                state.preferred_format = None
                state.task_type = None
                state.output_content = None

                state.status = Status.CLARIFYING
                return state

            # TINY extraction call - no system prompt needed
            # Pass history for context-aware extraction
            user_prompt = prompts.build_input_extraction_prompt(state.input, history=state.history)
            messages = [
                {"role": "user", "content": user_prompt},
            ]

            response = self.client.chat(messages, max_tokens=400)
            extraction_result = response["content"].strip()

            # Parse the extraction result
            user_goals = None
            time_frame = None
            focus_areas = None
            current_habits = None
            challenges = None
            motivation_type = None
            preferred_format = None

            for line in extraction_result.split("\n"):
                line = line.strip()
                if line.startswith("user_goals:"):
                    value = line.split(":", 1)[1].strip()
                    if value.lower() != "null" and value:
                        user_goals = value
                elif line.startswith("time_frame:"):
                    value = line.split(":", 1)[1].strip()
                    if value.lower() != "null" and value:
                        time_frame = value
                elif line.startswith("focus_areas:"):
                    value = line.split(":", 1)[1].strip()
                    if value.lower() != "null" and value:
                        focus_areas = value
                elif line.startswith("current_habits:"):
                    value = line.split(":", 1)[1].strip()
                    if value.lower() != "null" and value:
                        current_habits = value
                elif line.startswith("challenges:"):
                    value = line.split(":", 1)[1].strip()
                    if value.lower() != "null" and value:
                        challenges = value
                elif line.startswith("motivation_type:"):
                    value = line.split(":", 1)[1].strip()
                    if value.lower() != "null" and value:
                        motivation_type = value
                elif line.startswith("preferred_format:"):
                    value = line.split(":", 1)[1].strip()
                    if value.lower() != "null" and value:
                        preferred_format = value

            # Smart Fallback: Use existing state if extraction missed it
            if not user_goals and state.user_goals:
                user_goals = state.user_goals
            if not time_frame and state.time_frame:
                time_frame = state.time_frame
            if not focus_areas and state.focus_areas:
                focus_areas = state.focus_areas
            if not current_habits and state.current_habits:
                current_habits = state.current_habits
            if not challenges and state.challenges:
                challenges = state.challenges
            if not motivation_type and state.motivation_type:
                motivation_type = state.motivation_type
            if not preferred_format and state.preferred_format:
                preferred_format = state.preferred_format

            # SMART FALLBACK: Check Brain AI context for product_info if user_goals is missing
            if not user_goals:
                # Prioritize direct business_name from state (shared memory)
                if state.business_name:
                    user_goals = f"Personal growth goals for {state.business_name}"
                    req_id = request_id.get() or "N/A"
                    logger.info(f"[req_id={req_id}] Using business_name from state: {user_goals}")
                elif state.business_context and state.business_context.get("product_info"):
                    product_info = state.business_context.get("product_info")
                    product_details = state.business_context.get("product_details")
                    if product_details:
                        user_goals = f"{product_info} ({product_details})"
                    else:
                        user_goals = product_info
                    req_id = request_id.get() or "N/A"
                    logger.info(f"[req_id={req_id}] Using product_info from Brain AI context: {user_goals}")

            # Check if required fields were extracted (user_goals is required)
            missing = []
            if not user_goals:
                missing.append("user_goals")

            if missing:
                state.clarification_needed = True
                state.missing_fields = missing
                # Generate LLM-based clarification message
                try:
                    system_prompt = "You are a Personal Growth Coach, an NXTGENAI Digital Employee. Generate clear, friendly clarification messages."
                    user_prompt = (
                        f"User input: '{state.input[:200] if state.input else '(empty)'}'\n"
                        f"Missing fields: {', '.join(missing)}\n\n"
                        f"You are a Personal Growth Coach. Generate a helpful clarification message (2-3 sentences max) that:\n"
                        f"1. Acknowledges the user's request\n"
                        f"2. Clearly explains what specific information is needed ({', '.join([f.replace('_', ' ') for f in missing])})\n"
                        f"3. Provides 1-2 concrete examples of how to provide this information\n"
                        f"Keep it professional, friendly, and encouraging. Use Australian spelling."
                    )
                    messages = [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ]
                    response = self.client.chat(messages, max_tokens=200)
                    state.clarification_message = response["content"].strip()
                except Exception as e:
                    logger.warning(f"Failed to generate clarification: {e}")
                    # Fallback: try simpler LLM call
                    try:
                        messages = [
                            {"role": "user", "content": f"User said: '{state.input[:100] if state.input else 'something'}'. As Personal Growth Coach, ask for {', '.join(missing)}. Give 1 example. Keep under 3 sentences."}
                        ]
                        response = self.client.chat(messages, max_tokens=150)
                        state.clarification_message = response["content"].strip()
                    except Exception:
                        state.clarification_message = (
                            f"I need more information to proceed. Please provide: {', '.join([f.replace('_', ' ') for f in missing])}. "
                            f"For example: 'I want to improve my productivity' or 'I want to start a fitness routine'."
                        )
                state.status = Status.CLARIFYING
                return state

            # Store extracted values
            state.user_goals = user_goals
            state.time_frame = time_frame
            state.focus_areas = focus_areas
            state.current_habits = current_habits
            state.challenges = challenges
            state.motivation_type = motivation_type
            state.preferred_format = preferred_format
            state.input_extracted = True

            state.status = Status.PROCESSING
            return state

        except Exception as e:
            logger.error(f"Input extraction failed: {str(e)}")
            state.status = Status.ERROR
            state.error_message = "An error occurred while processing your request."
            return state

    def _determine_task_type(self, state: PersonalGrowthCoachState) -> PersonalGrowthCoachState:
        """
        Automatically determine task type from user's input.

        Uses TINY LLM call (30-40 tokens) - no system prompt, just classification.
        """
        # Early return if task type is already set (e.g., from a previous turn)
        if state.task_type:
            logger.info(f"Task type already set to {state.task_type}, skipping inference")
            return state

        try:
            # TINY classification prompt - no system prompt needed
            user_prompt = prompts.build_task_type_inference_prompt(state.input, state.history)
            messages = [
                {"role": "user", "content": user_prompt},
            ]

            response = self.client.chat(messages, max_tokens=50)
            inferred = response["content"].strip().lower()

            # Clean up response (remove any extra text, get just the task type)
            for task in ["daily_plan", "checklist", "routine"]:
                if task in inferred or task.replace("_", " ") in inferred:
                    inferred = task
                    break

            # Default to clarification if inference is unclear
            if inferred not in {"daily_plan", "checklist", "routine"}:
                logger.info(f"Unclear task type inference: '{inferred}', requesting clarification")
                state.clarification_needed = True
                state.missing_fields = ["task_type"]
                state.clarification_message = (
                    "I couldn't determine the specific task type. "
                    "Please specify if you need a Daily Plan, Checklist, or Routine."
                )
                return state

            state.task_type = TaskType(inferred)
            state.inferred_task_type = state.task_type
            state.status = Status.PROCESSING
            logger.info(f"Auto-detected task type: {inferred}")
            return state
        except Exception as e:
            logger.error("Task type inference failed: %s", str(e))
            # On error, ask for clarification instead of defaulting
            state.clarification_needed = True
            state.missing_fields = ["task_type"]
            state.status = Status.CLARIFYING
            return state

    def _process_coaching_task(self, state: PersonalGrowthCoachState) -> PersonalGrowthCoachState:
        """
        Generate coaching output using LLM based on task type.
        
        Sets status to COMPLETED on success or ERROR on failure.
        """
        try:
            # Get task type (use inferred if not explicitly set)
            task_type = state.task_type or state.inferred_task_type
            if not task_type:
                task_type = TaskType.DAILY_PLAN  # Default

            # Normalize task_type to string
            if isinstance(task_type, TaskType):
                task_type_str = task_type.value
            else:
                task_type_str = str(task_type)

            system_prompt = prompts.build_system_prompt(
                business_name=state.business_name,
                business_context=state.business_context
            )
            user_prompt = prompts.build_coaching_analysis_prompt(
                task_type=task_type_str,
                user_goals=state.user_goals or "",
                time_frame=state.time_frame,
                focus_areas=state.focus_areas,
                current_habits=state.current_habits,
                challenges=state.challenges,
                motivation_type=state.motivation_type,
                preferred_format=state.preferred_format,
                business_name=state.business_name,
                business_context=state.business_context
            )

            messages = [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ]

            response = self.client.chat(messages)
            state.output_content = response["content"].strip()
            state.status = Status.COMPLETED
            # Add assistant response to history for future context
            if state.output_content:
                state.history.append({"role": "assistant", "content": state.output_content})
            return state
        except Exception as e:
            logger.error("Coaching task processing failed: %s", str(e))
            state.status = Status.ERROR
            state.error_message = "An error occurred while generating the coaching output."
            return state

    def _request_clarification(self, state: PersonalGrowthCoachState) -> PersonalGrowthCoachState:
        """Request clarification from user for missing information."""
        if not state.clarification_message and state.missing_fields:
            # Generate LLM-based clarification message
            req_id = request_id.get() or "unknown"
            try:
                system_prompt = "You are a Personal Growth Coach, an NXTGENAI Digital Employee. Generate clear, friendly clarification messages."
                user_prompt = (
                    f"User input: '{state.input[:200] if state.input else '(empty)'}'\n"
                    f"Missing fields: {', '.join(state.missing_fields)}\n\n"
                    f"Generate a brief, helpful clarification message (2-3 sentences max) asking for the missing information. "
                    f"Acknowledge what was provided, be specific about what's needed, and provide 1 example. "
                    f"Keep it professional, friendly, and encouraging. Use Australian spelling."
                )
                messages = [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ]
                response = self.client.chat(messages, max_tokens=150)
                state.clarification_message = response["content"].strip()
            except Exception as e:
                logger.warning(f"[req_id={req_id}] Failed to generate clarification: {e}")
                # Fallback
                try:
                    messages = [{"role": "user", "content": f"As Personal Growth Coach, ask for {', '.join(state.missing_fields)}. Keep under 2 sentences."}]
                    response = self.client.chat(messages, max_tokens=100)
                    state.clarification_message = response["content"].strip()
                except Exception:
                    state.clarification_message = f"I need more information: {', '.join([f.replace('_', ' ') for f in state.missing_fields])}."
        # Add clarification message to history for future context
        if state.clarification_message:
            state.history.append({"role": "assistant", "content": state.clarification_message})
        state.status = Status.CLARIFYING
        return state
    
    def _generate_capability_clarification(self, user_input: str) -> str:
        """Generate context-aware clarification message for out-of-scope tasks."""
        req_id = request_id.get() or "unknown"
        try:
            system_prompt = "You are a Personal Growth Coach, an NXTGENAI Digital Employee. Generate clear, friendly clarification messages."
            user_prompt = (
                f"User input: '{user_input[:200] if user_input else '(empty)'}'\n\n"
                f"You are a Personal Growth Coach. The user's request appears to be outside your capabilities. "
                f"You specialise in: daily plans, checklists, routines, habit building, goal setting, and personal development strategies. "
                f"You CANNOT help with: web design, coding/development, database setup, system integrations, automation scripts, SEO, copywriting, sales, data analysis, or actually building/implementing things.\n\n"
                f"Generate a helpful clarification message (2-3 sentences max) that:\n"
                f"1. Acknowledges what the user asked for\n"
                f"2. Politely explains that this is outside your capabilities (especially if it's web design, coding, database, integrations, automation, or implementation)\n"
                f"3. Suggests what you can help with instead (daily plans, checklists, routines)\n"
                f"Keep it professional, friendly, and encouraging. Use Australian spelling."
            )
            
            messages = [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ]
            
            response = self.client.chat(messages, max_tokens=150)
            return response["content"].strip()
        except Exception as e:
            logger.warning(f"[req_id={req_id}] Failed to generate capability clarification: {e}")
            # Fallback
            if user_input:
                return (
                    f"I understand you're asking about '{user_input[:50]}...', but that's outside my capabilities. "
                    f"I'm a Personal Growth Coach specialising in daily plans, checklists, and routines. "
                    f"Please provide a personal growth coaching request."
                )
            return (
                "I'm a Personal Growth Coach specialising in daily plans, checklists, and routines. "
                "I can't help with SEO, copywriting, sales, coding, or other non-coaching tasks. "
                "Please provide a personal growth coaching request."
            )

    # ------------------------------------------------------------------ #
    # Response helper
    # ------------------------------------------------------------------ #
    @staticmethod
    def _state_to_response(state: PersonalGrowthCoachState) -> dict:
        """
        Convert state to a plain dict response.

        Returns keys:
        - status
        - task_type
        - output_content
        - clarification_message
        - missing_fields
        - error_message
        """
        # Handle task_type - could be enum or string
        task_type_value = None
        if state.task_type:
            if isinstance(state.task_type, TaskType):
                task_type_value = state.task_type.value
            else:
                task_type_value = str(state.task_type)

        return {
            "status": state.status,
            "task_type": task_type_value,
            "output_content": state.output_content,
            "clarification_message": state.clarification_message,
            "missing_fields": state.missing_fields or [],
            "error_message": state.error_message,
        }
    
    # ------------------------------------------------------------------ #
    # Rate Limiting, Caching, and Sanitization Helpers
    # ------------------------------------------------------------------ #
    def _check_rate_limit(self) -> bool:
        """
        Check if request is within rate limit (thread-safe).
        
        Returns:
            True if allowed, False if rate limit exceeded
        """
        now = time.time()
        
        with self._rate_limit_lock:
            # Clean old requests (older than 1 minute)
            self._request_times = [t for t in self._request_times if now - t < 60]
            
            # Check limit
            if len(self._request_times) >= self._max_requests_per_minute:
                logger.warning(
                    f"Rate limit exceeded: {len(self._request_times)} requests in last minute"
                )
                return False
            
            # Record this request
            self._request_times.append(now)
            return True
    
    def _sanitize_input(self, input_text: str) -> Tuple[str, Optional[str]]:
        """
        Sanitize user input to prevent prompt injection and other issues.
        
        Args:
            input_text: Raw user input
            
        Returns:
            Tuple of (sanitized_text, warning_message)
        """
        if not input_text:
            return "", None
        
        # Check length
        if len(input_text) > self._max_input_length:
            return (
                input_text[:self._max_input_length],
                f"Input truncated from {len(input_text)} to {self._max_input_length} characters"
            )
        
        # Check for dangerous patterns
        lower_input = input_text.lower()
        for pattern in self._dangerous_patterns:
            if pattern in lower_input:
                return (
                    input_text,
                    f"Suspicious pattern detected: '{pattern}'"
                )
        
        return input_text, None
    
    def _get_cache_key(self, inputs: dict) -> str:
        """
        Generate cache key from inputs.
        
        Args:
            inputs: Input dictionary
            
        Returns:
            MD5 hash as cache key
        """
        # Use only the input text for cache key
        cache_data = {"input": inputs.get("input", "")}
        key_str = json.dumps(cache_data, sort_keys=True)
        return hashlib.md5(key_str.encode()).hexdigest()
    
    def _get_from_cache(self, cache_key: str) -> Optional[dict]:
        """
        Get cached result if not expired, with periodic cleanup.
        
        Args:
            cache_key: Cache key
            
        Returns:
            Cached result or None
        """
        # Periodic cleanup: remove expired entries (every 10 reads)
        if len(self._cache) > 0 and hash(cache_key) % 10 == 0:
            self._cleanup_expired_cache()
        
        if cache_key in self._cache:
            result, timestamp = self._cache[cache_key]
            now = datetime.now()
            if now - timestamp < self._cache_ttl:
                return result
            else:
                # Expired, remove it
                del self._cache[cache_key]
        
        return None
    
    def _save_to_cache(self, cache_key: str, result: dict):
        """
        Save result to cache with size limit and periodic cleanup.
        
        Args:
            cache_key: Cache key
            result: Result to cache
        """
        # Cleanup expired entries before adding new one
        if len(self._cache) >= self._max_cache_size:
            self._cleanup_expired_cache()
            # If still at capacity after cleanup, remove oldest (LRU)
            if len(self._cache) >= self._max_cache_size:
                self._cache.popitem(last=False)
        
        self._cache[cache_key] = (result, datetime.now())
        logger.debug(f"Cached result for key: {cache_key[:8]}...")
    
    def _cleanup_expired_cache(self) -> None:
        """Remove expired entries from cache."""
        now = datetime.now()
        expired_keys = [
            key for key, (_, ts) in self._cache.items()
            if now - ts >= self._cache_ttl
        ]
        for key in expired_keys:
            del self._cache[key]

    # ------------------------------------------------------------------ #
    # Routing helpers
    # ------------------------------------------------------------------ #
    @staticmethod
    def _route_after_validation(state: PersonalGrowthCoachState) -> Literal["clarify", "extract"]:
        """Route after validation."""
        if state.clarification_needed:
            return "clarify"
        # Always extract input details after validation
        return "extract"

    @staticmethod
    def _route_after_extraction(state: PersonalGrowthCoachState) -> Literal["clarify", "determine_task"]:
        """Route after extracting input details."""
        if state.clarification_needed:
            return "clarify"
        # Always determine task type after extraction
        return "determine_task"

    @staticmethod
    def _route_after_process(state: PersonalGrowthCoachState) -> Literal["end"]:
        """Route after processing - always ends (status is set in processing node)."""
        return "end"

    @staticmethod
    def _route_after_determination(state: PersonalGrowthCoachState) -> Literal["clarify", "process"]:
        """Route after determination: clarification or processing."""
        if state.clarification_needed:
            return "clarify"
        return "process"

