"""
Email Marketer Agent - LangGraph implementation.

Supports three task types:
- email_sequence
- newsletter
- subject_lines

Each task type generates 3 variations of polished email marketing content.
"""

from __future__ import annotations

import hashlib
import json
import logging
import re
import threading
import time
import uuid
from contextvars import ContextVar
from datetime import datetime, timedelta
from typing import Literal, Dict, List, Tuple, Optional

from langgraph.graph import StateGraph, END, START

from .llm_chat import GPTClient
from app.employees.email_marketer import prompts
from app.employees.email_marketer.schemas import (
    TaskType,
    Status,
    EmailMarketerState,
    EmailMarketerInput,
)
from app.memory.shared_memory import SharedMemoryService
from app.core.agent_inspirations import get_inspiration
from app.core.capability_validator import get_capability_validator
import os

logger = logging.getLogger(__name__)

# Maximum number of messages to keep in conversation history
# Prevents LangSmith payload size issues (25MB limit) while maintaining recent context
# Configurable via environment variable (default: 100 messages)
MAX_HISTORY_MESSAGES = int(os.getenv("MAX_HISTORY_MESSAGES", "100"))

# Correlation ID for request tracing
request_id: ContextVar[Optional[str]] = ContextVar('request_id', default=None)

# Validation constants for strict clarification (match Sales Strategist approach)
TASK_TYPE_KEYWORDS = [
    "email sequence", "subject line", "subject lines",
    "newsletter", "email", "sequence", "campaign",
    "email campaign", "marketing email", "email marketing"
]

GENERIC_TOPICS = [
    "email campaign", "marketing", "email marketing",
    "campaign", "emails", "email content", "content",
    "marketing campaign", "email strategy", "strategy"
]

GENERIC_AUDIENCES = [
    "audience", "your audience", "target audience",
    "your target audience", "people", "users", "customers",
    "the audience", "my audience", "our audience",
    "subscribers", "readers", "recipients"
]


class EmailMarketerAgent:
    """LangGraph-powered Email Marketer agent."""

    def __init__(self) -> None:
        self.client = GPTClient()
        self.shared_memory = SharedMemoryService().get_memory()
        self.graph = self._build_graph().compile(checkpointer=self.shared_memory)
        
        # Per-user rate limiting (in-memory)
        self._user_request_times: Dict[str, List[float]] = {}
        self._rate_limit_lock = threading.Lock()  # Thread-safe rate limiting
        self._max_requests_per_user_per_minute = 10  # Per user limit
        self._max_requests_per_minute = 60  # Global limit (fallback)
        
        # LRU Caching (in-memory with TTL and size limit)
        from collections import OrderedDict
        self._cache: OrderedDict[str, Tuple[dict, datetime]] = OrderedDict()
        self._cache_ttl = timedelta(hours=1)
        self._max_cache_size = 100  # Prevent memory exhaustion
        
        # Input sanitization (BLOCKING mode)
        self._dangerous_patterns = [
            "ignore previous instructions",
            "ignore all previous",
            "you are now",
            "new instructions",
            "system:",
            "override",
            "disregard",
            "forget everything",
        ]
        self._max_input_length = 10000
        self._block_dangerous_input = True  # Block instead of just logging

    # ------------------------------------------------------------------ #
    # Public API
    # ------------------------------------------------------------------ #
    def process(self, inputs: dict) -> dict:
        """
        Process an email marketing request.

        Args:
            inputs: Dictionary with key:
                - input (required): Natural language input
                  Examples:
                  - "Create an email sequence for onboarding new customers"
                  - "Create a newsletter about our monthly updates"
                  - "Create subject lines for our product launch campaign"
                  - OR "prompt" (alias for input, chat-style)

        Returns:
            Plain dict with status, output_content, and any clarifications/errors.
        """
        # Generate correlation ID for request tracing
        req_id = request_id.get() or str(uuid.uuid4())
        request_id.set(req_id)
        logger.info(f"[req_id={req_id}] Processing email marketing request")
        
        # Allow alias "prompt" as input key (chat-style input)
        if "input" not in inputs and "prompt" in inputs:
            inputs = dict(inputs)
            inputs["input"] = inputs.pop("prompt")
        
        # Extract user identifier (use IP or user_id if available)
        user_id = inputs.get("user_id", "default")
        
        # 1. Check rate limit (per-user)
        is_allowed, rate_limit_msg = self._check_rate_limit(user_id)
        if not is_allowed:
            logger.warning(f"[req_id={req_id}] Rate limit exceeded for user: {user_id}")
            return {
                "status": "error",
                "error_message": rate_limit_msg,
            }
        
        # 2. Sanitize input (BLOCKS dangerous patterns)
        sanitized_input, is_safe, warning = self._sanitize_input(inputs.get("input", ""))
        if not is_safe:
            logger.error(f"[req_id={req_id}] BLOCKED dangerous input: {warning}")
            return {
                "status": "error",
                "error_message": "Input contains potentially harmful content. Please rephrase your request.",
            }
        if warning:
            logger.warning(f"[req_id={req_id}] Input sanitization warning: {warning}")
        inputs["input"] = sanitized_input
        
        # Validate input using Pydantic model
        validated = EmailMarketerInput(**inputs)

        # 3. Check cache
        cache_key = self._get_cache_key(inputs)
        cached_result = self._get_from_cache(cache_key)
        if cached_result:
            logger.info(f"[req_id={req_id}] Cache hit - returning cached result")
            return cached_result
        
        # 4. Process request with checkpointer
        session_id = inputs.get("session_id", f"{user_id}_global_session")
        # Use agent-specific thread_id to prevent state leakage from other agents
        agent_specific_thread_id = f"{session_id}_email_marketer"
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
        state_data["session_id"] = session_id
        state_data["user_id"] = user_id
        state_data["history"] = updated_history
        
        # Ensure business context is in state
        if validated.business_name:
            state_data["business_name"] = validated.business_name
        if validated.business_context:
            state_data["business_context"] = validated.business_context
        
        # CRITICAL: Remove task_type and inferred_task_type to prevent state leakage from other agents
        state_data.pop("task_type", None)
        state_data.pop("inferred_task_type", None)
        
        try:
            result = self.graph.invoke(state_data, config=run_config)
            
            # LangGraph may return a dict; normalize to model
            if isinstance(result, dict):
                result_state = EmailMarketerState.model_validate(result)
            else:
                result_state = result
        except Exception as e:
            logger.error(f"[req_id={req_id}] Graph invocation failed: {e}")
            return {
                "status": "error",
                "error_message": "An internal error occurred while processing your request.",
            }
        
        # 6. Convert to response
        response = self._state_to_response(result_state)
        
        # V1 SAFEGUARD: Post-generation validation (Rule 3)
        # Note: Rule 5 (variation count) is already validated in _process_email_marketing_task
        if response.get("output_content"):
            # Rule 3: Capability contract validation - validate output for forbidden capability claims
            validator = get_capability_validator()
            is_valid, violations, sanitized = validator.validate_output(response["output_content"])
            if not is_valid and sanitized:
                logger.warning(f"[req_id={req_id}] Capability violations detected, sanitizing output. Violations: {violations}")
                response["output_content"] = sanitized
        
        # Cache and return
        self._save_to_cache(cache_key, response)
        
        logger.info(f"[req_id={req_id}] Request completed with status: {response.get('status')}")
        return response

    # ------------------------------------------------------------------ #
    # Graph construction
    # ------------------------------------------------------------------ #
    def _build_graph(self):
        graph = StateGraph(EmailMarketerState)

        graph.add_node("validate_input", self._validate_input)
        graph.add_node("extract_input_details", self._extract_input_details)
        graph.add_node("determine_task_type", self._determine_task_type)
        graph.add_node("process_email_marketing_task", self._process_email_marketing_task)
        graph.add_node("request_clarification", self._request_clarification)

        # Entry point
        graph.add_edge(START, "validate_input")

        # Terminal nodes
        graph.add_edge("request_clarification", END)
        graph.add_conditional_edges(
            "process_email_marketing_task",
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
                "process": "process_email_marketing_task",
            },
        )

        return graph

    # ------------------------------------------------------------------ #
    # Node implementations
    # ------------------------------------------------------------------ #
    def _validate_input(self, state: EmailMarketerState) -> EmailMarketerState:
        """
        Validate that input exists and is not empty.

        Extraction of details happens in extract_input_details node.
        """
        # Reset transient state fields for a new turn
        state.clarification_needed = False
        state.clarification_message = None
        state.missing_fields = []
        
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
                    f"Hello! I'm your Email Marketer, ready to help with email sequences, newsletters, and subject lines. "
                    f"What would you like me to help you with today?"
                )
            else:
                # Generate context-aware empty input message using LLM
                try:
                    system_prompt = "You are an Email Marketer, an internal business employee. Generate clear, friendly clarification messages."
                    user_prompt = (
                        f"User input: '{user_input[:100] if user_input else '(empty or very short message)'}'\n\n"
                        f"You are an Email Marketer. The user sent an empty or very short message. "
                        f"Generate a helpful clarification message (2-3 sentences max) asking for their email marketing request. "
                        f"Mention examples: email sequences, newsletters, subject lines. "
                        f"Keep it professional, friendly, and encouraging. Use Australian spelling."
                    )
                    messages = [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ]
                    response = self.client.chat(messages, max_tokens=100)
                    state.clarification_message = response["content"].strip()
                except Exception as e:
                    logger.warning(f"Failed to generate clarification: {e}")
                    # Fallback: try simpler LLM call
                    try:
                        messages = [
                            {"role": "user", "content": f"User said: '{user_input[:50] if user_input else 'nothing'}'. As Email Marketer, ask what they need help with (email sequences, newsletters, subject lines). Keep under 2 sentences."}
                        ]
                        response = self.client.chat(messages, max_tokens=100)
                        state.clarification_message = response["content"].strip()
                    except Exception:
                        state.clarification_message = "I'm ready to help with your email marketing needs! I can assist with email sequences, newsletters, and subject lines. What would you like me to help you with?"
            
            # Add inspiration to the message
            state.clarification_message += get_inspiration("email_marketer")

            # Reset task-specific fields on greeting or empty input to allow fresh start
            state.topic = None
            state.audience = None
            state.brand_tone = None
            state.email_type = None
            state.goal = None
            state.campaign_name = None
            state.call_to_action = None
            state.task_type = None
            state.output_content = None

            state.status = Status.CLARIFYING
            return state

        state.validated = True
        state.status = Status.PROCESSING
        return state

    def _extract_input_details(self, state: EmailMarketerState) -> EmailMarketerState:
        """
        Extract topic, audience, and optional fields from natural language input.

        Uses LLM to parse the input and extract structured information.
        First validates if input is email marketing-related.
        """
        try:
            # TINY validation call - no system prompt needed
            validation_prompt = prompts.build_capability_validation_prompt(state.input, state.history)
            validation_messages = [
                {"role": "user", "content": validation_prompt},
            ]

            validation_response = self.client.chat(validation_messages, max_tokens=50)
            validation_result = validation_response["content"].strip().upper()

            # Check if input is NOT email marketing-related
            if "NOT_EMAIL_MARKETING" in validation_result or "NOT EMAIL MARKETING" in validation_result:
                state.clarification_needed = True
                state.missing_fields = ["email_marketing_task"]
                # Generate context-aware clarification message using LLM
                try:
                    system_prompt = "You are an Email Marketer, an internal business employee. Generate clear, friendly clarification messages."
                    user_prompt = (
                        f"User input: '{state.input[:200] if state.input else '(empty)'}'\n\n"
                        f"You are an Email Marketer. The user's request appears to be outside your capabilities. "
                        f"You specialise in: email sequences, newsletters, and subject lines. "
                        f"You CANNOT help with: web design, coding/development, database setup, system integrations, automation scripts, or actually building/implementing things. "
                        f"Generate a helpful clarification message (2-3 sentences max) that:\n"
                        f"1. Acknowledges what the user asked for\n"
                        f"2. Politely explains that this is outside your capabilities (especially if it's web design, coding, database, integrations, automation, or implementation)\n"
                        f"3. Suggests what you can help with instead (email sequences, newsletters, subject lines)\n"
                        f"Keep it professional, friendly, and encouraging. Use Australian spelling."
                    )
                    messages = [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ]
                    response = self.client.chat(messages, max_tokens=150)
                    state.clarification_message = response["content"].strip()
                except Exception as e:
                    logger.warning(f"Failed to generate clarification: {e}")
                    # Fallback: try simpler LLM call
                    try:
                        messages = [
                            {"role": "user", "content": f"User asked: '{state.input[:100] if state.input else 'something'}'. As Email Marketer, politely explain this is outside your capabilities (email sequences, newsletters, subject lines). Keep under 3 sentences."}
                        ]
                        response = self.client.chat(messages, max_tokens=120)
                        state.clarification_message = response["content"].strip()
                    except Exception:
                        state.clarification_message = (
                            f"I understand you're asking about '{state.input[:50] if state.input else 'that'}', but that's outside my capabilities. "
                            f"I'm an Email Marketer and can help with email sequences, newsletters, and subject lines. "
                            f"Please provide an email marketing-related request."
                        )
                
                # Add inspiration to the message
                state.clarification_message += get_inspiration("email_marketer")

                # Reset task-specific fields on irrelevant input
                state.topic = None
                state.audience = None
                state.brand_tone = None
                state.email_type = None
                state.goal = None
                state.campaign_name = None
                state.call_to_action = None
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
            topic = None
            audience = None
            num_variations = 3  # Default to 3 if not specified
            emails_per_sequence = 5  # Default to 5 if not specified (for email_sequence task type)
            brand_tone = None
            email_type = None
            goal = None
            campaign_name = None
            call_to_action = None

            for line in extraction_result.split("\n"):
                line = line.strip()
                if line.startswith("topic:"):
                    value = line.split(":", 1)[1].strip()
                    if value.lower() != "null" and value:
                        topic = value
                elif line.startswith("audience:"):
                    value = line.split(":", 1)[1].strip()
                    if value.lower() != "null" and value:
                        audience = value
                elif line.startswith("num_variations:"):
                    value = line.split(":", 1)[1].strip()
                    if value.lower() != "null" and value:
                        try:
                            num = int(value)
                            # Bound between 1 and 10 for reasonable limits
                            if 1 <= num <= 10:
                                num_variations = num
                            else:
                                logger.warning(f"num_variations {num} out of bounds (1-10), using default 3")
                        except ValueError:
                            logger.warning(f"Could not parse num_variations: {value}, using default 3")
                elif line.startswith("emails_per_sequence:"):
                    value = line.split(":", 1)[1].strip()
                    if value.lower() != "null" and value:
                        try:
                            num = int(value)
                            # Bound between 3 and 10 for reasonable limits
                            if 3 <= num <= 10:
                                emails_per_sequence = num
                            else:
                                logger.warning(f"emails_per_sequence {num} out of bounds (3-10), using default 5")
                        except ValueError:
                            logger.warning(f"Could not parse emails_per_sequence: {value}, using default 5")
                elif line.startswith("brand_tone:"):
                    value = line.split(":", 1)[1].strip()
                    if value.lower() != "null" and value:
                        brand_tone = value
                elif line.startswith("email_type:"):
                    value = line.split(":", 1)[1].strip()
                    if value.lower() != "null" and value:
                        email_type = value
                elif line.startswith("goal:"):
                    value = line.split(":", 1)[1].strip()
                    if value.lower() != "null" and value:
                        goal = value
                elif line.startswith("campaign_name:"):
                    value = line.split(":", 1)[1].strip()
                    if value.lower() != "null" and value:
                        campaign_name = value
                elif line.startswith("call_to_action:"):
                    value = line.split(":", 1)[1].strip()
                    if value.lower() != "null" and value:
                        call_to_action = value
            
            # Also try direct regex extraction as fallback if LLM didn't extract it
            user_input_lower = state.input.lower()
            
            # Extract num_variations from patterns like "2 email sequence", "give me 5 newsletters"
            if num_variations == 3:  # If still default, try regex extraction
                patterns = [
                    r'\b(\d+)\s+(?:email\s+)?sequence',
                    r'\b(\d+)\s+newsletter',
                    r'\b(\d+)\s+variation',
                    r'give\s+me\s+(\d+)',
                    r'create\s+(\d+)',
                    r'\b(\d+)\s+(?:email|newsletter|subject)',
                ]
                for pattern in patterns:
                    match = re.search(pattern, user_input_lower)
                    if match:
                        num = int(match.group(1))
                        if 1 <= num <= 10:
                            num_variations = num
                            logger.info(f"Extracted num_variations={num_variations} via regex from: {state.input}")
                            break
            
            # Extract emails_per_sequence from patterns like "3 emails in this sequence", "sequence with 5 emails"
            if emails_per_sequence == 5:  # If still default, try regex extraction
                email_count_patterns = [
                    r'(\d+)\s+email[s]?\s+in\s+(?:this\s+)?sequence',
                    r'sequence\s+with\s+(\d+)\s+email[s]?',
                    r'(\d+)\s+email[s]?\s+per\s+sequence',
                    r'(\d+)\s+email[s]?\s+in\s+each\s+sequence',
                    r'each\s+sequence\s+(?:with\s+)?(\d+)\s+email[s]?',
                ]
                for pattern in email_count_patterns:
                    match = re.search(pattern, user_input_lower)
                    if match:
                        num = int(match.group(1))
                        if 3 <= num <= 10:
                            emails_per_sequence = num
                            logger.info(f"Extracted emails_per_sequence={emails_per_sequence} via regex from: {state.input}")
                            break

            # Smart Fallback: Use existing state if extraction missed it
            if not topic and state.topic:
                topic = state.topic
            if not audience and state.audience:
                audience = state.audience
            if not brand_tone and state.brand_tone:
                brand_tone = state.brand_tone
            if not email_type and state.email_type:
                email_type = state.email_type
            if not goal and state.goal:
                goal = state.goal
            if not campaign_name and state.campaign_name:
                campaign_name = state.campaign_name
            if not call_to_action and state.call_to_action:
                call_to_action = state.call_to_action

            # STRICT VALIDATION (Match Sales Strategist approach)
            # No generic fallbacks - if topic/audience is invalid, ASK for clarification
            
            # Validate topic quality (reject generic terms and task types)
            if not self._is_valid_topic(topic):
                topic = None  # Treat invalid as missing
            
            # Validate audience quality (reject generic placeholders)
            if not self._is_valid_audience(audience):
                audience = None  # Treat invalid as missing

            # SMART FALLBACK: Check Brain AI context for product_info if topic is missing
            if not topic:
                if state.business_context and state.business_context.get("product_info"):
                    product_info = state.business_context.get("product_info")
                    product_details = state.business_context.get("product_details")
                    if product_details:
                        topic = f"{product_info} ({product_details})"
                    else:
                        topic = product_info
                    logger.info(f"Using product_info from Brain AI context for topic: {topic}")

            # Determine task type to enforce mandatory fields
            input_lower = state.input.lower()
            task_type_detected = None
            if "email sequence" in input_lower or "sequence" in input_lower:
                task_type_detected = TaskType.EMAIL_SEQUENCE
            elif "newsletter" in input_lower:
                task_type_detected = TaskType.NEWSLETTER
            elif "subject line" in input_lower:
                task_type_detected = TaskType.SUBJECT_LINES
            
            # Enforce mandatory fields based on task type
            missing = []
            
            # --- PERSIST TASK TYPE ---
            # Save detected task type immediately so it survives clarification loops
            if task_type_detected:
                state.task_type = task_type_detected
                state.inferred_task_type = task_type_detected

            if task_type_detected in [TaskType.EMAIL_SEQUENCE, TaskType.NEWSLETTER]:
                # Email sequences and newsletters REQUIRE topic, audience, and goal
                if not topic:
                    missing.append("topic")
                if not audience:
                    missing.append("audience")
                if not goal:
                    missing.append("goal")
            elif task_type_detected == TaskType.SUBJECT_LINES:
                # Subject lines REQUIRE topic
                if not topic:
                    missing.append("topic")
            else:
                # Generic request - require at least topic
                if not topic:
                    missing.append("topic")

            if missing:
                state.clarification_needed = True
                state.missing_fields = missing
                # Generate LLM-based clarification message
                try:
                    system_prompt = "You are an Email Marketer, an internal business employee. Generate clear, friendly clarification messages."
                    user_prompt = (
                        f"User input: '{state.input[:200] if state.input else '(empty)'}'\n"
                        f"Missing fields: {', '.join(missing)}\n\n"
                        f"You are an Email Marketer. Generate a helpful clarification message (2-3 sentences max) that:\n"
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
                            {"role": "user", "content": f"User said: '{state.input[:100] if state.input else 'something'}'. As Email Marketer, ask for {', '.join(missing)}. Give 1 example. Keep under 3 sentences."}
                        ]
                        response = self.client.chat(messages, max_tokens=150)
                        state.clarification_message = response["content"].strip()
                    except Exception:
                        state.clarification_message = (
                            f"I need more information to proceed. Please provide: {', '.join([f.replace('_', ' ') for f in missing])}. "
                            f"For example: 'Create an email sequence for onboarding new customers (topic: onboarding, audience: new customers)'"
                        )
                state.status = Status.CLARIFYING
                return state

            # Store extracted values
            state.topic = topic
            state.audience = audience
            state.num_variations = num_variations
            state.emails_per_sequence = emails_per_sequence  # Only used for email_sequence task type
            state.brand_tone = brand_tone
            state.email_type = email_type
            state.goal = goal
            state.campaign_name = campaign_name
            state.call_to_action = call_to_action
            state.input_extracted = True
            
            logger.info(f"Extracted num_variations={num_variations}, emails_per_sequence={emails_per_sequence} for task")

            state.status = Status.PROCESSING
            return state

        except Exception as e:
            logger.error(f"Input extraction failed: {str(e)}")
            state.status = Status.ERROR
            state.error_message = "An error occurred while processing your request."
            return state

    def _determine_task_type(self, state: EmailMarketerState) -> EmailMarketerState:
        """
        Automatically determine task type(s) from user's input.
        Now supports multiple task types (e.g., "sequence and newsletter").

        Uses LLM call for classification.
        """
        try:
            # Classification prompt - no system prompt needed
            user_prompt = prompts.build_task_type_inference_prompt(state.input, state.history)
            messages = [
                {"role": "user", "content": user_prompt},
            ]

            response = self.client.chat(messages, max_tokens=100)  # Increased for comma-separated responses
            inferred = response["content"].strip().lower()

            valid_task_types = ["email_sequence", "newsletter", "subject_lines"]
            
            # Parse multiple task types (comma-separated)
            detected_tasks = []
            
            # Check for comma-separated list
            if "," in inferred:
                parts = [p.strip() for p in inferred.split(",")]
                for part in parts:
                    for task_value in valid_task_types:
                        if task_value in part or part in task_value:
                            if task_value not in detected_tasks:
                                detected_tasks.append(task_value)
                            break
            else:
                # Single task type - check if any valid task type is mentioned
                for task_value in valid_task_types:
                    if task_value in inferred or inferred in task_value:
                        detected_tasks.append(task_value)
                        break

            # Default to clarification if inference is unclear
            if not detected_tasks:
                # --- PRESERVE HISTORY ---
                # If we already have a valid task type from previous turns, KEEP IT.
                if state.task_type:
                    logger.info(f"Inferred task '{inferred}' invalid, but keeping existing task '{state.task_type}'")
                    # Clear clarification needed flag since we have a task
                    state.clarification_needed = False
                    state.status = Status.PROCESSING
                    return state

                logger.info(f"Unclear task type inference: '{inferred}', requesting clarification")
                state.clarification_needed = True
                state.missing_fields = ["task_type"]
                state.clarification_message = (
                    "I couldn't determine the specific task type from your input. "
                    "Please specify if you need an Email Sequence, Newsletter, or Subject Lines."
                )
                return state

            # Store task type(s)
            if len(detected_tasks) == 1:
                # Single task type
                state.task_type = TaskType(detected_tasks[0])
                state.inferred_task_type = state.task_type
                state.multiple_task_types = None
                logger.info(f"Auto-detected single task type: {detected_tasks[0]}")
            else:
                # Multiple task types
                state.task_type = TaskType(detected_tasks[0])  # Primary task for backward compatibility
                state.inferred_task_type = state.task_type
                state.multiple_task_types = detected_tasks
                logger.info(f"Auto-detected multiple task types: {detected_tasks}")
            
            state.status = Status.PROCESSING
            return state
        except Exception as e:
            logger.error("Task type inference failed: %s", str(e))
            # On error, ask for clarification instead of defaulting
            state.clarification_needed = True
            state.missing_fields = ["task_type"]
            state.status = Status.CLARIFYING
            return state

    def _process_email_marketing_task(self, state: EmailMarketerState) -> EmailMarketerState:
        """
        Generate email marketing output with 3 variations using LLM based on task type(s).
        Supports single or multiple task types.
        
        Sets status to COMPLETED on success or ERROR on failure.
        """
        try:
            # Check if multiple task types were detected
            if state.multiple_task_types and len(state.multiple_task_types) > 1:
                # Use multi-task prompt builder
                num_variations = state.num_variations or 3  # Default to 3 if not set
                emails_per_sequence = state.emails_per_sequence or 5  # Default to 5 if not set
                system_prompt = prompts.build_system_prompt(business_name=state.business_name, business_context=state.business_context)
                user_prompt = prompts.build_multi_task_email_prompt(
                    task_types=state.multiple_task_types,
                    topic=state.topic or "",
                    audience=state.audience or "",
                    num_variations=num_variations,
                    emails_per_sequence=emails_per_sequence,
                    brand_tone=state.brand_tone,
                    email_type=state.email_type,
                    goal=state.goal,
                    campaign_name=state.campaign_name,
                    call_to_action=state.call_to_action,
                    business_name=state.business_name,
                    business_context=state.business_context,
                )
                logger.info(f"Using multi-task prompt for: {state.multiple_task_types} with {num_variations} variations each, {emails_per_sequence} emails per sequence")
            else:
                # Single task type (existing logic)
                task_type = state.task_type or state.inferred_task_type
                if not task_type:
                    task_type = TaskType.EMAIL_SEQUENCE  # Default

                # Normalize task_type to string
                if isinstance(task_type, TaskType):
                    task_type_str = task_type.value
                else:
                    task_type_str = str(task_type)

                system_prompt = prompts.build_system_prompt(business_name=state.business_name, business_context=state.business_context)
                num_variations = state.num_variations or 3  # Default to 3 if not set
                emails_per_sequence = state.emails_per_sequence or 5  # Default to 5 if not set (only for email_sequence)
                user_prompt = prompts.build_email_marketing_analysis_prompt(
                    task_type=task_type_str,
                    topic=state.topic or "",
                    audience=state.audience or "",
                    num_variations=num_variations,
                    emails_per_sequence=emails_per_sequence if task_type_str == "email_sequence" else 5,  # Only use for email_sequence
                    brand_tone=state.brand_tone,
                    email_type=state.email_type,
                    goal=state.goal,
                    campaign_name=state.campaign_name,
                    call_to_action=state.call_to_action,
                    business_name=state.business_name,
                    business_context=state.business_context,
                )

            messages = [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ]

            response = self.client.chat(messages)
            output_content = response["content"].strip()
            
            # V1 SAFEGUARD: Post-generation validation - ensure exact variation count and email count (Rule 5)
            num_variations = state.num_variations or 3
            emails_per_sequence = state.emails_per_sequence or 5
            task_type = state.task_type or state.inferred_task_type
            
            # Validate variation count
            output_content = self._validate_variation_count(output_content, num_variations)
            
            # Validate emails per sequence (only for email_sequence task type)
            if task_type == TaskType.EMAIL_SEQUENCE:
                output_content = self._validate_emails_per_sequence(output_content, emails_per_sequence, num_variations)
            
            state.output_content = output_content
            state.status = Status.COMPLETED
            # Add assistant response to history for future context
            if state.output_content:
                state.history.append({"role": "assistant", "content": state.output_content})
            return state
        except Exception as e:
            logger.error("Email marketing task processing failed: %s", str(e))
            state.status = Status.ERROR
            state.error_message = "An error occurred while generating the email marketing output."
            return state

    def _request_clarification(self, state: EmailMarketerState) -> EmailMarketerState:
        """Request clarification from user for missing information."""
        if not state.clarification_message and state.missing_fields:
            # Generate LLM-based clarification message
            req_id = request_id.get() or "unknown"
            try:
                system_prompt = "You are an Email Marketer, an NXTGENAI Digital Employee. Generate clear, friendly clarification messages."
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
                    messages = [{"role": "user", "content": f"As Email Marketer, ask for {', '.join(state.missing_fields)}. Keep under 2 sentences."}]
                    response = self.client.chat(messages, max_tokens=100)
                    state.clarification_message = response["content"].strip()
                except Exception:
                    state.clarification_message = f"I need more information: {', '.join([f.replace('_', ' ') for f in state.missing_fields])}."
        # Add clarification message to history for future context
        if state.clarification_message:
            state.history.append({"role": "assistant", "content": state.clarification_message})
        state.status = Status.CLARIFYING
        return state

    # ------------------------------------------------------------------ #
    # Validation Helpers (Strict Clarification - Match Sales Strategist)
    # ------------------------------------------------------------------ #
    def _is_valid_topic(self, topic: str) -> bool:
        """
        Check if topic is specific enough (not a task type or generic term).
        
        Args:
            topic: Extracted topic string
            
        Returns:
            True if topic is valid and specific, False otherwise
        """
        if not topic or len(topic) < 5:
            return False
        
        topic_lower = topic.lower().strip()
        
        # Reject if topic is just a task type keyword
        if topic_lower in TASK_TYPE_KEYWORDS:
            return False
        
        # Reject if topic is a generic term
        if topic_lower in GENERIC_TOPICS:
            return False
        
        # Reject if too short and potentially generic
        if len(topic.split()) <= 2:
            # Check if it's a generic 1-2 word phrase
            for generic in GENERIC_TOPICS:
                if topic_lower == generic:
                    return False
        
        return True
    
    def _is_valid_audience(self, audience: str) -> bool:
        """
        Check if audience is specific enough (not a generic placeholder).
        
        Args:
            audience: Extracted audience string
            
        Returns:
            True if audience is valid and specific, False otherwise
        """
        if not audience or len(audience) < 3:
            return False
        
        audience_lower = audience.lower().strip()
        
        # Reject if audience is a generic placeholder
        if audience_lower in GENERIC_AUDIENCES:
            return False
        
        return True
    
    def _validate_variation_count(self, output_content: str, expected_count: int) -> str:
        """
        Validate and enforce exact variation count in output.
        
        V1 SAFEGUARD Rule 5: Strict Constraint Enforcement.
        If output has more than expected_count variations, trim to exact count.
        If output has fewer, log warning but don't modify (may be incomplete generation).
        
        Args:
            output_content: Generated output content
            expected_count: Expected number of variations
        
        Returns:
            Validated output content with exactly expected_count variations (or fewer if LLM didn't generate enough)
        """
        if not output_content:
            return output_content
        
        # Count variations in output using pattern matching
        variation_pattern = r'### Variation \d+:'
        matches = list(re.finditer(variation_pattern, output_content))
        actual_count = len(matches)
        
        if actual_count > expected_count:
            logger.warning(
                f"Output has {actual_count} variations, expected {expected_count}. "
                f"Trimming to exactly {expected_count} variations."
            )
            
            # Find the position of the (expected_count + 1)th variation
            if len(matches) >= expected_count + 1:
                # Cut off everything after the expected_count-th variation
                cut_position = matches[expected_count].start()
                trimmed = output_content[:cut_position].rstrip()
                
                # Ensure it ends cleanly (remove any trailing incomplete sections)
                trimmed = trimmed.rstrip().rstrip("\n")
                return trimmed
        
        elif actual_count < expected_count:
            logger.warning(
                f"Output has {actual_count} variations, expected {expected_count}. "
                f"LLM may not have generated enough variations. Output may be incomplete."
            )
            # Don't modify - let incomplete output pass through (LLM issue, not constraint violation)
        
        return output_content
    
    def _validate_emails_per_sequence(
        self, 
        output_content: str, 
        expected_emails: int, 
        expected_variations: int
    ) -> str:
        """
        Validate and enforce exact email count per sequence in each variation.
        
        V1 SAFEGUARD Rule 5: Strict Constraint Enforcement.
        For email sequences, each variation must have exactly expected_emails emails.
        If a variation has more emails than expected, trim to exact count.
        If a variation has fewer, log warning but don't modify (may be incomplete generation).
        
        Args:
            output_content: Generated output content
            expected_emails: Expected number of emails per sequence (e.g., 3)
            expected_variations: Expected number of variations (e.g., 2)
        
        Returns:
            Validated output content with exactly expected_emails emails per variation
        """
        if not output_content:
            return output_content
        
        # Split content by variation markers
        variation_pattern = r'(### Variation \d+:.*?)(?=### Variation \d+:|$)'
        variation_matches = list(re.finditer(variation_pattern, output_content, re.DOTALL))
        
        if not variation_matches:
            logger.warning("No variations found in output for email count validation")
            return output_content
        
        validated_variations = []
        
        for i, match in enumerate(variation_matches[:expected_variations]):
            variation_content = match.group(1)
            
            # Count emails in this variation using pattern matching
            # Look for "**Email 1**", "**Email 2**", etc. or "Email 1:", "Email 2:", etc.
            email_patterns = [
                r'\*\*Email\s+(\d+)\*\*',
                r'Email\s+(\d+):',
                r'\*\*Email\s+(\d+):',
            ]
            
            emails_found = []
            for pattern in email_patterns:
                email_matches = list(re.finditer(pattern, variation_content, re.IGNORECASE))
                for email_match in email_matches:
                    email_num = int(email_match.group(1))
                    if email_num not in emails_found:
                        emails_found.append(email_num)
            
            actual_email_count = len(emails_found)
            
            if actual_email_count > expected_emails:
                logger.warning(
                    f"Variation {i+1} has {actual_email_count} emails, expected {expected_emails}. "
                    f"Trimming to exactly {expected_emails} emails."
                )
                
                # Find all email markers and remove emails beyond expected_emails
                # This is complex, so we'll use a simpler approach: find the (expected_emails + 1)th email marker
                # and cut everything after the expected_emails-th email's content
                
                # Sort emails found
                emails_found_sorted = sorted(emails_found)
                
                # Find the position after the last expected email
                # Look for the pattern that marks the start of the (expected_emails + 1)th email
                if expected_emails < len(emails_found_sorted):
                    # Find the marker for email (expected_emails + 1)
                    next_email_num = expected_emails + 1
                    next_email_patterns = [
                        rf'\*\*Email\s+{next_email_num}\*\*',
                        rf'Email\s+{next_email_num}:',
                        rf'\*\*Email\s+{next_email_num}:',
                    ]
                    
                    cut_position = len(variation_content)
                    for pattern in next_email_patterns:
                        next_match = re.search(pattern, variation_content, re.IGNORECASE)
                        if next_match:
                            # Find the start of this email (look backwards for the start of previous email section)
                            cut_position = min(cut_position, next_match.start())
                    
                    if cut_position < len(variation_content):
                        variation_content = variation_content[:cut_position].rstrip()
                        variation_content = variation_content.rstrip().rstrip("\n")
            
            elif actual_email_count < expected_emails:
                logger.warning(
                    f"Variation {i+1} has {actual_email_count} emails, expected {expected_emails}. "
                    f"LLM may not have generated enough emails. Variation may be incomplete."
                )
                # Don't modify - let incomplete output pass through (LLM issue, not constraint violation)
            
            validated_variations.append(variation_content)
        
        # Reconstruct output with validated variations
        # Get the preview section if it exists
        preview_match = re.search(r'(.*?)(?=### Variation \d+:)', output_content, re.DOTALL)
        preview_section = preview_match.group(1) if preview_match else ""
        
        # Combine preview + validated variations
        validated_output = preview_section + "\n\n".join(validated_variations)
        
        # Add any remaining content after the last variation (like footer, rules, etc.)
        if len(variation_matches) > 0:
            last_variation_end = variation_matches[min(expected_variations - 1, len(variation_matches) - 1)].end()
            remaining_content = output_content[last_variation_end:].strip()
            if remaining_content:
                validated_output += "\n\n" + remaining_content
        
        return validated_output.rstrip()

    
    def _generate_task_specific_clarification(
        self, 
        task_type: Optional[TaskType], 
        missing_fields: List[str],
        user_input: str
    ) -> str:
        """
        Generate task-specific clarification message with examples.
        
        Args:
            task_type: Detected task type (or None)
            missing_fields: List of missing field names
            user_input: Original user input
            
        Returns:
            Helpful clarification message with examples
        """
        if task_type == TaskType.EMAIL_SEQUENCE:
            return (
                "I'd be happy to create an email sequence for you! "
                "To make it effective, I need:\n"
                "1. **Topic/Purpose**: What's the sequence about? (e.g., product launch, customer onboarding, welcome series)\n"
                "2. **Target Audience**: Who are you emailing? (e.g., new customers, B2B leads, trial users)\n"
                "3. **Goal**: What do you want to achieve? (e.g., drive sales, build engagement, educate users)\n\n"
                "Could you provide these details?"
            )
        
        elif task_type == TaskType.NEWSLETTER:
            return (
                "I'll help you create a newsletter! To tailor it properly, I need:\n"
                "1. **Topic/Content Focus**: What should it cover? (e.g., industry news, product updates, tips & tricks)\n"
                "2. **Target Audience**: Who's reading? (e.g., customers, subscribers, employees)\n"
                "3. **Goal**: What's the purpose? (e.g., inform, engage, promote)\n\n"
                "What details can you share?"
            )
        
        elif task_type == TaskType.SUBJECT_LINES:
            return (
                "I can create compelling subject lines! "
                "What's your email campaign about? "
                "For example: product launch, newsletter, promotional offer, event invitation, etc."
            )
        
        else:
            # Generic clarification
            missing_str = ", ".join([f.replace("_", " ") for f in missing_fields])
            return (
                f"I'd love to help with your email marketing! "
                f"To create the best content, I need more information about: {missing_str}. "
                f"Could you provide more details about what you're looking for?"
            )

    # ------------------------------------------------------------------ #
    # Response helper
    # ------------------------------------------------------------------ #
    @staticmethod
    def _state_to_response(state: EmailMarketerState) -> dict:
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
            "missing_fields": state.missing_fields,
            "error_message": state.error_message,
        }

    # ------------------------------------------------------------------ #
    # Routing helpers
    # ------------------------------------------------------------------ #
    @staticmethod
    def _route_after_validation(state: EmailMarketerState) -> Literal["clarify", "extract"]:
        """Route after validation."""
        if state.clarification_needed:
            return "clarify"
        # Always extract input details after validation
        return "extract"

    @staticmethod
    def _route_after_extraction(state: EmailMarketerState) -> Literal["clarify", "determine_task"]:
        """Route after extracting input details."""
        if state.clarification_needed:
            return "clarify"
        # Always determine task type after extraction
        return "determine_task"

    @staticmethod
    def _route_after_determination(state: EmailMarketerState) -> Literal["clarify", "process"]:
        """Route after determination: clarification or processing."""
        if state.clarification_needed:
            return "clarify"
        return "process"


    @staticmethod
    def _route_after_process(state: EmailMarketerState) -> Literal["end"]:
        """Route after processing - always ends (status is set in processing node)."""
        return "end"
    
    # ------------------------------------------------------------------ #
    # Rate Limiting, Caching, and Sanitization Helpers
    # ------------------------------------------------------------------ #
    def _check_rate_limit(self, user_id: str = "default") -> Tuple[bool, str]:
        """
        Check if request is within rate limit (per-user, thread-safe).
        
        Args:
            user_id: User identifier (IP address, user_id, or 'default')
        
        Returns:
            Tuple of (is_allowed, error_message)
        """
        now = time.time()
        minute_ago = now - 60
        
        with self._rate_limit_lock:
            # Initialize user's request times if not exists
            if user_id not in self._user_request_times:
                self._user_request_times[user_id] = []
            
            # Clean old requests (older than 1 minute)
            self._user_request_times[user_id] = [
                t for t in self._user_request_times[user_id] if t > minute_ago
            ]
            
            # Check per-user limit
            user_request_count = len(self._user_request_times[user_id])
            if user_request_count >= self._max_requests_per_user_per_minute:
                req_id = request_id.get() or "unknown"
                logger.warning(
                    f"[req_id={req_id}] Per-user rate limit exceeded for {user_id}: "
                    f"{user_request_count} requests in last minute"
                )
                return False, (
                    f"Rate limit exceeded. You're making requests too quickly. "
                    f"Please wait a moment and try again. "
                    f"(Limit: {self._max_requests_per_user_per_minute} requests per minute)"
                )
            
            # Record this request
            self._user_request_times[user_id].append(now)
            return True, ""
    
    def _sanitize_input(self, input_text: str) -> Tuple[str, bool, Optional[str]]:
        """
        Sanitize user input to prevent prompt injection and other issues.
        
        Args:
            input_text: Raw user input
            
        Returns:
            Tuple of (sanitized_text, is_safe, warning_message)
            - sanitized_text: Cleaned input
            - is_safe: False if dangerous pattern detected and blocking is enabled
            - warning_message: Description of issue if any
        """
        if not input_text:
            return "", True, None
        
        # Check length
        if len(input_text) > self._max_input_length:
            return (
                input_text[:self._max_input_length],
                True,
                f"Input truncated from {len(input_text)} to {self._max_input_length} characters"
            )
        
        # Check for dangerous patterns
        lower_input = input_text.lower()
        for pattern in self._dangerous_patterns:
            if pattern in lower_input:
                warning_msg = f"Dangerous pattern detected: '{pattern}'"
                
                if self._block_dangerous_input:
                    # BLOCK the request
                    return "", False, warning_msg
                else:
                    # Just warn (legacy behavior)
                    return input_text, True, warning_msg
        
        return input_text, True, None
    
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
    
    def _cleanup_expired_cache(self) -> None:
        """Remove expired entries from cache."""
        now = datetime.now()
        expired_keys = [
            key for key, (_, ts) in self._cache.items()
            if now - ts >= self._cache_ttl
        ]
        for key in expired_keys:
            del self._cache[key]

