"""
eCommerce Specialist Agent - LangGraph implementation.

Supports three task types:
- listing
- seo_copy
- recommendations
"""

from __future__ import annotations

import hashlib
import logging
import threading
import time
import uuid
from contextvars import ContextVar
from datetime import datetime, timedelta
from typing import Literal, Dict, List, Tuple, Optional

from langgraph.graph import StateGraph, END, START

from .llm_chat import GPTClient
from app.employees.ecommerce_specialist import prompts
from app.employees.ecommerce_specialist.schemas import (
    TaskType,
    Status,
    EcommerceSpecialistState,
    EcommerceSpecialistInput,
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

# Validation constants for strict clarification (match Email Marketer approach)
GENERIC_PRODUCT_PATTERNS = [
    "generic product", "product listing", "a product", "product",
    "listing", "item", "product info", "product information",
    "product details", "product description", "my product", "the product",
    "your product", "this product", "that product"
]

GENERIC_PLATFORM_PATTERNS = [
    "ecommerce platform", "online platform", "platform",
    "e-commerce platform", "online store", "store",
    "my platform", "the platform", "ecommerce", "e-commerce",
    "your platform", "this platform", "that platform"
]


class EcommerceSpecialistAgent:
    """LangGraph-powered eCommerce Specialist agent."""

    def __init__(self, client: Optional[GPTClient] = None) -> None:
        self.client = client or GPTClient()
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
        Process an eCommerce request with security checks.

        Args:
            inputs: Dictionary with key:
                - input (required): Natural language input
                  Examples:
                  - "Optimize my product listing for wireless headphones on Shopify"
                  - "Write SEO copy for my product on Amazon"
                  - "Analyze performance for my store"
                  - OR "prompt" (alias for input, chat-style)
                - user_id (optional): User identifier for rate limiting

        Returns:
            Plain dict with status, output_content, and any clarifications/errors.
        """
        # Generate request ID
        req_id = str(uuid.uuid4())
        request_id.set(req_id)
        logger.info(f"[req_id={req_id}] Processing eCommerce request")
        
        # Allow alias "prompt" as input key (chat-style input)
        if "input" not in inputs and "prompt" in inputs:
            inputs = dict(inputs)
            inputs["input"] = inputs.pop("prompt")
        
        # Extract user_id for rate limiting
        user_id = inputs.get("user_id", "default")
        
        # Check rate limit
        is_allowed, error_msg = self._check_rate_limit(user_id)
        if not is_allowed:
            logger.warning(f"[req_id={req_id}] Rate limit exceeded for user {user_id}")
            return {
                "status": "error",
                "error_message": error_msg,
                "task_type": None,
                "output_content": None,
                "clarification_message": None,
                "missing_fields": [],
            }
        
        # Sanitize input
        user_input = inputs.get("input", "")
        sanitized_input, is_safe, warning = self._sanitize_input(user_input)
        
        if not is_safe:
            logger.warning(f"[req_id={req_id}] Dangerous input blocked: {warning}")
            return {
                "status": "error",
                "error_message": "Invalid input detected. Please rephrase your request.",
                "task_type": None,
                "output_content": None,
                "clarification_message": None,
                "missing_fields": [],
            }
        
        inputs["input"] = sanitized_input
        
        # Check cache
        cache_key = self._get_cache_key(inputs)
        cached_result = self._get_from_cache(cache_key)
        if cached_result:
            logger.info(f"[req_id={req_id}] Cache hit")
            return cached_result
        
        # Process request with session support
        validated = EcommerceSpecialistInput(**inputs)
        
        # Configure session persistence
        # Use agent-specific thread_id to prevent state leakage from other agents
        agent_specific_thread_id = f"{validated.session_id}_ecommerce_specialist"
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
        state_data["status"] = Status.PENDING
        state_data["history"] = updated_history
        
        # CRITICAL: Remove task_type and inferred_task_type to prevent state leakage from other agents
        state_data.pop("task_type", None)
        state_data.pop("inferred_task_type", None)
        
        result = self.graph.invoke(state_data, config=run_config)
        # LangGraph may return a dict; normalize to model
        if isinstance(result, dict):
            result_state = EcommerceSpecialistState.model_validate(result)
        else:
            result_state = result
        
        response = self._state_to_response(result_state)
        
        # Save to cache
        self._save_to_cache(cache_key, response)
        
        logger.info(f"[req_id={req_id}] Request completed with status: {response['status']}")
        return response

    # ------------------------------------------------------------------ #
    # Graph construction
    # ------------------------------------------------------------------ #
    def _build_graph(self):
        graph = StateGraph(EcommerceSpecialistState)

        graph.add_node("validate_input", self._validate_input)
        graph.add_node("extract_input_details", self._extract_input_details)
        graph.add_node("determine_task_type", self._determine_task_type)
        graph.add_node("process_ecommerce_task", self._process_ecommerce_task)
        graph.add_node("format_output", self._format_output)
        graph.add_node("request_clarification", self._request_clarification)
        graph.add_node("handle_error", self._handle_error)

        # Entry point
        graph.add_edge(START, "validate_input")

        graph.add_edge("format_output", END)
        graph.add_edge("request_clarification", END)
        graph.add_edge("handle_error", END)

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

        # After determining task type, always go to processing
        graph.add_edge("determine_task_type", "process_ecommerce_task")

        # After processing, route based on success/error
        graph.add_conditional_edges(
            "process_ecommerce_task",
            self._route_after_process,
            {
                "format": "format_output",
                "error": "handle_error",
            },
        )

        return graph

    # ------------------------------------------------------------------ #
    # Node implementations
    # ------------------------------------------------------------------ #
    def _validate_input(self, state: EcommerceSpecialistState) -> EcommerceSpecialistState:
        """
        Validate that input exists and is not empty with nested fallbacks.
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
                    f"Hello! I'm your eCommerce Specialist, ready to help with product listings, SEO copy, and store performance analysis. "
                    f"What would you like me to help you with today?"
                )
            else:
                # Generate context-aware empty input message
                try:
                    system_prompt = "You are a helpful assistant. Generate a clear, friendly clarification message."
                    user_prompt = (
                        "The user sent an empty or very short message. Generate a brief, helpful clarification message asking for their eCommerce request. "
                        "Mention examples: product listing optimization, SEO copy, performance analysis. "
                        "Keep it professional, friendly, and concise (2-3 sentences max)."
                    )
                    messages = [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ]
                    response = self.client.chat(messages, max_tokens=100)
                    state.clarification_message = response["content"].strip()
                except Exception as e:
                    logger.warning(f"Failed to generate clarification: {e}")
                    state.clarification_message = (
                        "I'm ready to help with your eCommerce needs! I can assist with:\n"
                        "- Optimizing product listings\n"
                        "- Writing SEO copy for products\n"
                        "- Analyzing store performance\n"
                        "- Product descriptions and meta tags\n\n"
                        "What would you like me to help you with?"
                    )
            
            # Add inspiration to the message
            state.clarification_message += get_inspiration("ecommerce_specialist")

            # Reset task-specific fields on greeting or empty input to allow fresh start
            state.product_info = None
            state.platform = None
            state.target_market = None
            state.region = None
            state.task_type = None
            state.output_content = None

            state.status = Status.CLARIFYING
            return state

        state.validated = True
        state.status = Status.PROCESSING
        return state

    def _extract_input_details(self, state: EcommerceSpecialistState) -> EcommerceSpecialistState:
        """
        Extract product_info, platform, target_market, and region from natural language input.
        IMPROVED: Now uses conversation history to extract information from follow-up messages.
        Platform is optional - only product_info is required.

        Uses LLM to parse the input and extract structured information.
        First validates if input is eCommerce-related.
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

            # Check if input is NOT eCommerce-related
            if "NOT_ECOMMERCE" in validation_result or "NOT ECOMMERCE" in validation_result:
                state.clarification_needed = True
                state.missing_fields = ["ecommerce_task"]
                # Generate context-aware clarification message
                try:
                    system_prompt = "You are a helpful assistant. Generate a clear, friendly clarification message."
                    user_prompt = (
                        f"User input: {state.input[:200] if state.input else '(empty)'}\n\n"
                        f"The user's request appears to be outside eCommerce Specialist capabilities. "
                        f"eCommerce Specialist specialises in: product listing optimization, SEO copy for products, "
                        f"store performance analysis, and product descriptions. "
                        f"eCommerce Specialist CANNOT help with: web design, coding/development, database setup, system integrations, automation scripts, or actually building/implementing things. "
                        f"Generate a brief, helpful clarification message that:\n"
                        f"1. Acknowledges what the user asked for\n"
                        f"2. Politely explains that this is outside eCommerce Specialist's capabilities (especially if it's web design, coding, database, integrations, automation, or implementation)\n"
                        f"3. Suggests what eCommerce Specialist can help with instead\n"
                        f"4. Is professional, friendly, and concise (2-3 sentences max)"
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
                            {"role": "user", "content": f"User asked: '{state.input[:100] if state.input else 'something'}'. As eCommerce Specialist, politely explain this is outside your capabilities (product listing optimization, SEO copy, store performance analysis). Keep under 3 sentences."}
                        ]
                        response = self.client.chat(messages, max_tokens=120)
                        state.clarification_message = response["content"].strip()
                    except Exception:
                        state.clarification_message = (
                            f"I understand you're asking about '{state.input[:50] if state.input else 'that'}', but that's outside my capabilities. "
                            f"I'm an eCommerce Specialist and can help with product listing optimization, SEO copy, and store performance analysis. "
                            f"Please provide an eCommerce-related request."
                        )
                
                # Add inspiration to the message
                state.clarification_message += get_inspiration("ecommerce_specialist")

                # Reset task-specific fields on irrelevant input
                state.product_info = None
                state.platform = None
                state.target_market = None
                state.region = None
                state.task_type = None
                state.output_content = None

                state.status = Status.CLARIFYING
                return state

            # IMPROVED: Build context from conversation history for better extraction
            history_context = ""
            if state.history:
                # Include recent conversation history to help extract from follow-ups
                recent_history = state.history[-5:]  # Last 5 messages
                history_context = "\n".join([
                    f"{msg.get('role', 'user').title()}: {msg.get('content', '')}"
                    for msg in recent_history
                    if isinstance(msg, dict) and msg.get('content')
                ])

            # TINY extraction call - now includes history context
            user_prompt = prompts.build_input_extraction_prompt(state.input, state.history)
            if history_context:
                user_prompt = f"{history_context}\n\n{user_prompt}"
            
            messages = [
                {"role": "user", "content": user_prompt},
            ]

            response = self.client.chat(messages, max_tokens=250)
            extraction_result = response["content"].strip()

            # Parse the extraction result
            product_info = None
            platform = None
            target_market = None
            region = None

            for line in extraction_result.split("\n"):
                line = line.strip()
                if line.startswith("product_info:"):
                    value = line.split(":", 1)[1].strip()
                    value_lower = value.lower()
                    if (value.lower() != "null" and value and 
                        not any(pattern in value_lower for pattern in GENERIC_PRODUCT_PATTERNS)):
                        product_info = value
                elif line.startswith("platform:"):
                    value = line.split(":", 1)[1].strip()
                    value_lower = value.lower()
                    if (value.lower() != "null" and value and 
                        not any(pattern in value_lower for pattern in GENERIC_PLATFORM_PATTERNS)):
                        platform = value
                elif line.startswith("target_market:"):
                    value = line.split(":", 1)[1].strip()
                    if value.lower() != "null" and value:
                        target_market = value
                elif line.startswith("region:"):
                    value = line.split(":", 1)[1].strip()
                    if value.lower() != "null" and value:
                        region = value

            # Smart Fallback: Use existing state if extraction missed it (like Copywriter)
            if not product_info and state.product_info:
                logger.info("Using product_info from state history")
                product_info = state.product_info
            if not platform and state.platform:
                platform = state.platform
            if not target_market and state.target_market:
                target_market = state.target_market
            if not region and state.region:
                region = state.region

            # SIMPLIFIED VALIDATION (Match Copywriter approach)
            # Only validate if we have NEW product_info, not if we're using existing valid one
            if product_info and product_info != state.product_info:
                # Only validate newly extracted product_info
                if not self._is_valid_product_info(product_info):
                    product_info = None
            
            # If we still don't have product_info, check if we can use existing valid one
            if not product_info and state.product_info:
                if self._is_valid_product_info(state.product_info):
                    product_info = state.product_info
                    logger.info("Using existing valid product_info from state")
                else:
                    product_info = None

            # SMART FALLBACK: Check Brain AI context for product_info if missing
            if not product_info:
                # Prioritize direct business_name from state (shared memory)
                if state.business_name:
                    product_info = f"{state.business_name} product"
                    logger.info(f"Using business_name from state for product_info: {state.business_name}")
                elif state.business_context and state.business_context.get("product_info"):
                    product_info_from_brain = state.business_context.get("product_info")
                    product_details = state.business_context.get("product_details")
                    if product_details:
                        product_info = f"{product_info_from_brain} ({product_details})"
                    else:
                        product_info = product_info_from_brain
                    logger.info(f"Using product_info from Brain AI context: {product_info}")

            # SIMPLE VALIDATION: Only require product_info (like Copywriter requires topic)
            if not product_info:
                state.clarification_needed = True
                state.missing_fields = ["product_info"]
                # Generate LLM-based clarification message (like Copywriter)
                try:
                    system_prompt = "You are an eCommerce Specialist, an NXTGENAI Digital Employee. Generate clear, friendly clarification messages."
                    user_prompt = (
                        f"User input: '{state.input[:200] if state.input else '(empty)'}'\n"
                        f"Missing field: product_info\n\n"
                        f"You are an eCommerce Specialist. Generate a helpful clarification message (2-3 sentences max) that:\n"
                        f"1. Acknowledges the user's request\n"
                        f"2. Clearly explains what specific information is needed (product name, description, or details)\n"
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
                            {"role": "user", "content": f"User said: '{state.input[:100] if state.input else 'something'}'. As eCommerce Specialist, ask for the product name or details. Give 1 example. Keep under 3 sentences."}
                        ]
                        response = self.client.chat(messages, max_tokens=150)
                        state.clarification_message = response["content"].strip()
                    except Exception:
                        state.clarification_message = (
                            f"I'd love to help! Could you please tell me what product you'd like me to work with? "
                            f"For example: 'Create a listing for wireless headphones' or 'Optimize my lipstick product listing'."
                        )
                state.status = Status.CLARIFYING
                return state

            # Store extracted values (platform is optional - prompts handle None)
            state.product_info = product_info
            state.platform = platform  # Can be None
            state.target_market = target_market
            state.region = region
            state.input_extracted = True

            state.status = Status.PROCESSING
            return state

        except Exception as e:
            logger.error(f"Input extraction failed: {str(e)}")
            state.status = Status.ERROR
            state.error_message = "An error occurred while processing your request."
            return state

    def _determine_task_type(self, state: EcommerceSpecialistState) -> EcommerceSpecialistState:
        """
        Automatically determine task type from user's input.

        Uses TINY LLM call (30-40 tokens) - no system prompt, just classification.
        """
        try:
            # TINY classification prompt - no system prompt needed
            user_prompt = prompts.build_task_type_inference_prompt(state.input, state.history)
            messages = [
                {"role": "user", "content": user_prompt},
            ]

            response = self.client.chat(messages, max_tokens=50)
            inferred = response["content"].strip().lower()

            # Clean up response (remove any extra text, get just the task type)
            for task in ["listing", "seo_copy", "recommendations"]:
                if task in inferred:
                    inferred = task
                    break

            # Default to listing if inference is unclear
            if inferred not in {"listing", "seo_copy", "recommendations"}:
                logger.warning(
                    f"Unclear task type inference: '{inferred}', defaulting to 'listing'"
                )
                inferred = "listing"

            state.task_type = TaskType(inferred)
            state.inferred_task_type = state.task_type
            state.status = Status.PROCESSING
            logger.info(f"Auto-detected task type: {inferred}")
            return state
        except Exception as e:
            logger.error("Task type inference failed: %s", str(e))
            # Default to listing on error
            state.task_type = TaskType.LISTING
            state.inferred_task_type = state.task_type
            state.status = Status.PROCESSING
            return state

    # Legacy `_extract_product_data` method removed.
    # URL-based product scraping is no longer supported. The agent now
    # relies solely on the textual product information provided in the
    # user's input (product name, description, features, price, etc.).

    def _process_ecommerce_task(self, state: EcommerceSpecialistState) -> EcommerceSpecialistState:
        """
        Generate eCommerce output using LLM based on task type.
        """
        try:
            # Get task type (use inferred if not explicitly set)
            task_type = state.task_type or state.inferred_task_type
            if not task_type:
                task_type = TaskType.LISTING  # Default

            # Normalize task_type to string
            if isinstance(task_type, TaskType):
                task_type_str = task_type.value
            else:
                task_type_str = str(task_type)

            system_prompt = prompts.build_system_prompt(
                business_name=state.business_name,
                business_context=state.business_context
            )
            user_prompt = prompts.build_ecommerce_analysis_prompt(
                task_type=task_type_str,
                product_info=state.product_info or "",
                platform=state.platform or "",
                target_market=state.target_market,
                region=state.region,
            )

            messages = [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ]

            response = self.client.chat(messages)
            state.output_content = response["content"].strip()
            state.status = Status.PROCESSING
            return state
        except Exception as e:
            logger.error("eCommerce task processing failed: %s", str(e))
            state.status = Status.ERROR
            state.error_message = "An error occurred while generating the eCommerce output."
            return state

    def _format_output(self, state: EcommerceSpecialistState) -> EcommerceSpecialistState:
        """Finalize output and set completion status."""
        state.status = Status.COMPLETED
        # Add assistant response to history for future context
        if state.output_content:
            state.history.append({"role": "assistant", "content": state.output_content})
        return state

    def _request_clarification(self, state: EcommerceSpecialistState) -> EcommerceSpecialistState:
        """Request clarification from user for missing information."""
        if not state.clarification_message and state.missing_fields:
            # Generate LLM-based clarification message
            try:
                system_prompt = "You are an eCommerce Specialist, an internal business employee. Generate clear, friendly clarification messages."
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
                logger.warning(f"Failed to generate clarification: {e}")
                # Fallback
                try:
                    messages = [{"role": "user", "content": f"As eCommerce Specialist, ask for {', '.join(state.missing_fields)}. Keep under 2 sentences."}]
                    response = self.client.chat(messages, max_tokens=100)
                    state.clarification_message = response["content"].strip()
                except Exception:
                    state.clarification_message = f"I need more information: {', '.join([f.replace('_', ' ') for f in state.missing_fields])}."
        # Add clarification message to history for future context
        if state.clarification_message:
            state.history.append({"role": "assistant", "content": state.clarification_message})
        state.status = Status.CLARIFYING
        return state

    def _handle_error(self, state: EcommerceSpecialistState) -> EcommerceSpecialistState:
        """Handle errors gracefully."""
        if not state.error_message:
            state.error_message = "An unexpected error occurred during eCommerce processing."
        state.status = Status.ERROR
        return state

    # ------------------------------------------------------------------ #
    # Response helper
    # ------------------------------------------------------------------ #
    @staticmethod
    def _state_to_response(state: EcommerceSpecialistState) -> dict:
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
    def _route_after_validation(state: EcommerceSpecialistState) -> Literal["clarify", "extract"]:
        """Route after validation."""
        if state.clarification_needed:
            return "clarify"
        # Always extract input details after validation
        return "extract"

    @staticmethod
    def _route_after_extraction(state: EcommerceSpecialistState) -> Literal["clarify", "determine_task"]:
        """Route after extracting input details."""
        if state.clarification_needed:
            return "clarify"
        # Always determine task type after extraction
        return "determine_task"

    @staticmethod
    def _route_after_process(state: EcommerceSpecialistState) -> Literal["format", "error"]:
        """Route after processing based on status."""
        if state.status == Status.ERROR:
            return "error"
        return "format"

    # ------------------------------------------------------------------ #
    # Security Helpers
    # ------------------------------------------------------------------ #
    def _sanitize_input(self, text: str) -> Tuple[str, bool, Optional[str]]:
        """
        Sanitize and validate user input.
        
        Args:
            text: User input text
            
        Returns:
            (sanitized_text, is_safe, warning_message)
        """
        if not text:
            return "", True, None
        
        # Truncate if too long
        warning = None
        if len(text) > self._max_input_length:
            text = text[:self._max_input_length]
            warning = f"Input truncated to {self._max_input_length} characters"
        
        # Check for dangerous patterns
        text_lower = text.lower()
        for pattern in self._dangerous_patterns:
            if pattern in text_lower:
                if self._block_dangerous_input:
                    return text, False, f"Input contains potentially dangerous pattern: '{pattern}'"
                else:
                    logger.warning(f"Dangerous pattern detected: {pattern}")
        
        return text, True, warning
    
    def _check_rate_limit(self, user_id: str = "default") -> Tuple[bool, str]:
        """
        Check if user has exceeded rate limit (thread-safe).
        
        Args:
            user_id: User identifier for rate limiting
            
        Returns:
            (is_allowed, error_message)
        """
        current_time = time.time()
        
        with self._rate_limit_lock:
            # Clean up old requests (older than 1 minute)
            if user_id in self._user_request_times:
                self._user_request_times[user_id] = [
                    t for t in self._user_request_times[user_id]
                    if current_time - t < 60
                ]
            else:
                self._user_request_times[user_id] = []
            
            # Check per-user limit
            if len(self._user_request_times[user_id]) >= self._max_requests_per_user_per_minute:
                return False, f"Rate limit exceeded. Maximum {self._max_requests_per_user_per_minute} requests per minute."
            
            # Check global limit
            total_requests = sum(len(times) for times in self._user_request_times.values())
            if total_requests >= self._max_requests_per_minute:
                return False, "System is busy. Please try again later."
            
            # Add current request
            self._user_request_times[user_id].append(current_time)
            return True, ""
    
    def _get_cache_key(self, inputs: dict) -> str:
        """Generate cache key from inputs."""
        input_str = inputs.get("input", "")
        return hashlib.md5(input_str.encode()).hexdigest()
    
    def _get_from_cache(self, cache_key: str) -> Optional[dict]:
        """Get result from cache if not expired, with periodic cleanup."""
        # Periodic cleanup: remove expired entries (every 10 reads)
        if len(self._cache) > 0 and hash(cache_key) % 10 == 0:
            self._cleanup_expired_cache()
        
        if cache_key in self._cache:
            result, timestamp = self._cache[cache_key]
            now = datetime.now()
            if now - timestamp < self._cache_ttl:
                return result
            else:
                # Expired - remove it
                del self._cache[cache_key]
        return None
    
    def _save_to_cache(self, cache_key: str, result: dict) -> None:
        """Save result to cache with LRU eviction and periodic cleanup."""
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
    
    # ------------------------------------------------------------------ #
    # Validation Helpers (Strict Clarification - Match Email Marketer)
    # ------------------------------------------------------------------ #
    def _is_valid_product_info(self, product_info: str) -> bool:
        """
        Check if product_info is specific enough (not a generic placeholder).
        SIMPLIFIED: More lenient validation like Copywriter's _is_valid_topic.
        
        Args:
            product_info: Extracted product information string
            
        Returns:
            True if product_info is valid and specific, False otherwise
        """
        if not product_info or len(product_info.strip()) < 3:  # Very lenient - just 3 chars minimum
            return False
        
        product_lower = product_info.lower().strip()
        
        # Reject only obvious generic placeholders (not partial matches)
        for generic in GENERIC_PRODUCT_PATTERNS:
            if product_lower == generic:  # Exact match only
                return False
        
        # Allow any product info that's not an exact generic match
        return True
    
    def _is_valid_platform(self, platform: str) -> bool:
        """
        Check if platform is specific enough (not a generic placeholder).
        
        Args:
            platform: Extracted platform string
            
        Returns:
            True if platform is valid and specific, False otherwise
        """
        if not platform or len(platform) < 3:
            return False
        
        platform_lower = platform.lower().strip()
        
        # Reject generic placeholders
        if platform_lower in GENERIC_PLATFORM_PATTERNS:
            return False
        
        return True
    
    def _generate_task_specific_clarification(
        self,
        task_type: Optional[TaskType],
        missing_fields: List[str],
        user_input: Optional[str] = None
    ) -> str:
        """
        Generate task-specific clarification message with examples.
        IMPROVED: Only asks for product_info, platform is optional.
        
        Args:
            task_type: Detected task type (or None)
            missing_fields: List of missing field names
            user_input: Original user input
            
        Returns:
            Helpful clarification message with examples
        """
        if task_type == TaskType.LISTING:
            return (
                "I'd be happy to optimize your product listing! "
                "To create the best listing, I need:\n"
                "1. **Product Information**: What's the product? (e.g., wireless headphones, organic coffee, yoga mat)\n"
                "2. **Platform** (optional): Where will you list it? (e.g., Shopify, Amazon, Etsy)\n\n"
                "Could you provide the product details?"
            )
        
        elif task_type == TaskType.SEO_COPY:
            return (
                "I'll help you create SEO-optimized copy! "
                "To make it effective, I need:\n"
                "1. **Product Information**: What product? (e.g., name, features, benefits)\n"
                "2. **Platform** (optional): Which platform? (e.g., Shopify, Amazon)\n\n"
                "What product details can you share?"
            )
        
        elif task_type == TaskType.RECOMMENDATIONS:
            return (
                "I can provide eCommerce recommendations! "
                "To give you the best advice, I need:\n"
                "1. **Product/Store Information**: What are you selling?\n"
                "2. **Platform** (optional): Which platform are you using?\n\n"
                "Please provide the product details."
            )
        
        else:
            # Generic clarification - only ask for product_info
            return (
                f"I'd love to help with your eCommerce needs! "
                f"To provide the best assistance, I need the product information. "
                f"Could you tell me what product you'd like help with? (e.g., wireless headphones, organic coffee)"
            )
