"""
Supervisor Agent - LangGraph implementation.

Routes user requests to appropriate NXTGENAI Employee agents using
hybrid routing (keyword matching + LLM classification).
"""

from __future__ import annotations

import logging
from typing import Literal, Optional

from langgraph.graph import StateGraph

from app.supervisor.llm_chat import GPTClient
from app.supervisor.config import SupervisorConfig, get_config
from app.supervisor.exceptions import (
    AgentNotFoundError,
    ConfigurationError,
    LLMCallError,
    RoutingError,
    SupervisorError,
    ValidationError,
)
from app.supervisor.schemas import (
    Status,
    SupervisorState,
    SupervisorInput,
)
from app.supervisor.registry import get_agent, is_agent_available
from app.supervisor.mapper import map_to_agent_input
from app.supervisor.router import (
    keyword_match,
    check_capability,
    classify_agent,
    validate_keyword_agent,
)
from app.supervisor.utils import (
    generate_correlation_id,
    sanitize_input,
)

logger = logging.getLogger(__name__)


class SupervisorAgent:
    """LangGraph-powered Supervisor agent for routing tasks to NXTGENAI Employees."""

    def __init__(
        self,
        client: Optional[GPTClient] = None,
        config: Optional[SupervisorConfig] = None,
    ) -> None:
        """
        Initialize Supervisor Agent.

        Args:
            client: Optional GPTClient instance (for dependency injection)
            config: Optional SupervisorConfig instance (for dependency injection)
        """
        self.client = client or GPTClient()
        self.config = config or get_config()
        self.graph = self._build_graph()

    # ------------------------------------------------------------------ #
    # Public API
    # ------------------------------------------------------------------ #
    def process(self, inputs: dict) -> dict:
        """
        Process a user request and route to appropriate agent.

        Args:
            inputs: Dictionary with key:
                - user_input (required): Natural language request
                  Examples:
                  - "Write a Facebook ad for my coffee shop"
                  - "Create a job posting for Senior Python Developer"
                  - "Summarise this document"

        Returns:
            Plain dict with status, selected_agent, agent_result, and any errors.
        """
        # Generate correlation ID for tracking
        correlation_id = generate_correlation_id()
        logger.info(f"[{correlation_id}] Processing request: {inputs.get('user_input', '')[:100]}")

        try:
            # Early input validation and sanitization (DoS protection)
            if "user_input" not in inputs:
                raise ValidationError("Missing required field: user_input", field="user_input")
            
            user_input = inputs["user_input"]
            if not isinstance(user_input, str):
                raise ValidationError("user_input must be a string", field="user_input")
            
            # Early size check before processing
            if len(user_input) > self.config.max_input_length:
                raise ValidationError(
                    f"Input too long (max {self.config.max_input_length} characters)",
                    field="user_input"
                )
            
            # Sanitize input (removes injection patterns, normalizes)
            inputs["user_input"] = sanitize_input(
                user_input, self.config.max_input_length
            )

            validated = SupervisorInput(**inputs)
            state = SupervisorState(**validated.model_dump())
            state.correlation_id = correlation_id

            result = self.graph.invoke(state)
            # LangGraph may return a dict; normalize to model
            if isinstance(result, dict):
                result_state = SupervisorState.model_validate(result)
            else:
                result_state = result

            response = self._state_to_response(result_state)
            response["correlation_id"] = correlation_id
            return response

        except ValidationError as e:
            logger.error(f"[{correlation_id}] Validation error: {str(e)}")
            return self._error_response(
                f"Invalid input: {str(e)}", correlation_id, field=e.field
            )
        except AgentNotFoundError as e:
            logger.error(f"[{correlation_id}] Agent not found: {e.agent_name}")
            return self._error_response(
                "The selected agent is not available. Please try a different request.",
                correlation_id,
            )
        except (LLMCallError, RoutingError) as e:
            logger.error(f"[{correlation_id}] Routing error: {str(e)}", exc_info=True)
            return self._error_response(
                "Unable to route your request. Please try rephrasing.",
                correlation_id,
            )
        except SupervisorError as e:
            logger.error(f"[{correlation_id}] Supervisor error: {str(e)}", exc_info=True)
            return self._error_response(
                "An error occurred processing your request.",
                correlation_id,
            )
        except Exception as e:
            logger.critical(
                f"[{correlation_id}] Unexpected error: {str(e)}", exc_info=True
            )
            return self._error_response(
                "An unexpected error occurred. Please try again.",
                correlation_id,
            )

    # ------------------------------------------------------------------ #
    # Graph construction
    # ------------------------------------------------------------------ #
    def _build_graph(self):
        graph = StateGraph(SupervisorState)

        graph.add_node("validate_input", self._validate_input)
        graph.add_node("keyword_route", self._keyword_route)
        graph.add_node("validate_keyword_agent", self._validate_keyword_agent)
        graph.add_node("check_capability", self._check_capability)
        graph.add_node("classify_agent", self._classify_agent)
        graph.add_node("map_agent_input", self._map_agent_input)
        graph.add_node("invoke_agent", self._invoke_agent)
        graph.add_node("format_response", self._format_response)
        graph.add_node("request_clarification", self._request_clarification)
        graph.add_node("handle_error", self._handle_error)

        # Entry point
        graph.add_edge("__start__", "validate_input")

        # Terminal nodes
        graph.add_edge("format_response", "__end__")
        graph.add_edge("request_clarification", "__end__")
        graph.add_edge("handle_error", "__end__")

        # Conditional routing after validation
        graph.add_conditional_edges(
            "validate_input",
            self._route_after_validation,
            {
                "clarify": "request_clarification",
                "route": "keyword_route",
            },
        )

        # Conditional routing after keyword matching
        graph.add_conditional_edges(
            "keyword_route",
            self._route_after_keyword,
            {
                "validate_keyword": "validate_keyword_agent",  # High confidence, validate first
                "check_capability": "check_capability",  # Low confidence or no match, use LLM
            },
        )

        # Conditional routing after keyword validation
        graph.add_conditional_edges(
            "validate_keyword_agent",
            self._route_after_validation_keyword,
            {
                "map_input": "map_agent_input",  # Validation passed, use keyword agent
                "check_capability": "check_capability",  # Validation failed, use LLM
            },
        )

        # Conditional routing after capability check
        graph.add_conditional_edges(
            "check_capability",
            self._route_after_capability,
            {
                "classify": "classify_agent",  # In scope, proceed to classification
                "clarify": "request_clarification",  # Out of scope
            },
        )

        # After classification, route based on result
        graph.add_conditional_edges(
            "classify_agent",
            self._route_after_classification,
            {
                "map_input": "map_agent_input",  # Classification successful
                "clarify": "request_clarification",  # Classification failed
            },
        )
        graph.add_edge("map_agent_input", "invoke_agent")

        # After agent invocation, format response
        graph.add_conditional_edges(
            "invoke_agent",
            self._route_after_invoke,
            {
                "format": "format_response",
                "error": "handle_error",
            },
        )

        return graph.compile()

    # ------------------------------------------------------------------ #
    # Node implementations
    # ------------------------------------------------------------------ #
    def _validate_input(self, state: SupervisorState) -> SupervisorState:
        """Validate that user input exists and is not empty."""
        if not state.user_input or not state.user_input.strip():
            state.status = Status.CLARIFYING
            state.clarification_needed = True
            state.clarification_message = (
                "I need a task description to help you. "
                "Please provide your request (e.g., 'Write a Facebook ad' or "
                "'Create a job posting')."
            )
            return state

        # Check input length
        if len(state.user_input) < self.config.min_input_length:
            state.status = Status.CLARIFYING
            state.clarification_needed = True
            state.clarification_message = "Please provide a more detailed request."
            return state

        if len(state.user_input) > self.config.max_input_length:
            raise ValidationError(
                f"Input too long (max {self.config.max_input_length} characters)",
                field="user_input",
            )

        state.status = Status.ROUTING
        return state

    def _keyword_route(self, state: SupervisorState) -> SupervisorState:
        """Try keyword matching first for fast routing."""
        match_result = keyword_match(state.user_input, self.config)

        if match_result:
            agent_name, confidence = match_result
            state.selected_agent = agent_name
            state.routing_confidence = confidence
            state.keyword_match_found = True
            state.routing_reason = "Keyword matching"
            logger.info(
                f"Keyword match: {agent_name} (confidence: {confidence:.2f})"
            )
        else:
            state.keyword_match_found = False
            logger.info("No keyword match found, proceeding to LLM classification")

        return state

    def _validate_keyword_agent(self, state: SupervisorState) -> SupervisorState:
        """Validate if keyword-matched agent is appropriate for the task."""
        if not state.selected_agent:
            # No agent selected, proceed to LLM classification
            state.status = Status.CLASSIFYING
            return state

        is_appropriate = validate_keyword_agent(
            state.user_input,
            state.selected_agent,
            self.client,
            self.config,
            state.correlation_id,
        )

        if is_appropriate:
            # Agent is correct, proceed to mapping
            state.status = Status.ROUTING
            logger.info(
                f"Keyword-matched agent validated: {state.selected_agent}"
            )
        else:
            # Agent is wrong, clear selection and proceed to LLM classification
            logger.info(
                f"Keyword-matched agent invalidated: {state.selected_agent}, "
                "proceeding to LLM classification"
            )
            state.selected_agent = None
            state.keyword_match_found = False
            state.routing_confidence = None
            state.routing_reason = None
            state.status = Status.CLASSIFYING

        return state

    def _check_capability(self, state: SupervisorState) -> SupervisorState:
        """Check if task is within scope of 12 NXTGENAI Employees."""
        state.capability_validated = True

        is_in_scope = check_capability(
            state.user_input, self.client, self.config, state.correlation_id
        )
        state.is_in_scope = is_in_scope

        if not is_in_scope:
            state.status = Status.CLARIFYING
            state.clarification_needed = True
            state.clarification_message = (
                "This task is outside the scope of our current NXTGENAI Employees. "
                "Our employees specialise in: copywriting, SEO, recruitment, "
                "business strategy, sales, email marketing, ecommerce, personal growth, "
                "virtual assistance, social media, customer support, and data analysis. "
                "Please rephrase your request to align with one of these areas."
            )
        else:
            state.status = Status.CLASSIFYING

        return state

    def _classify_agent(self, state: SupervisorState) -> SupervisorState:
        """Classify user input to specific agent using LLM."""
        try:
            agent_name, confidence = classify_agent(
                state.user_input, self.client, self.config, state.correlation_id
            )
            state.selected_agent = agent_name
            state.routing_confidence = confidence
            state.routing_reason = "LLM classification"
            state.status = Status.ROUTING
        except RoutingError as e:
            # Classification failed - request clarification
            logger.warning(
                f"[{state.correlation_id}] Classification failed, requesting clarification: {str(e)}"
            )
            state.status = Status.CLARIFYING
            state.clarification_needed = True
            state.clarification_message = (
                "I couldn't determine which NXTGENAI Employee should handle your request. "
                "Please provide more specific details. For example:\n"
                "- What type of content do you need? (ad copy, blog post, job posting, etc.)\n"
                "- What is the main goal? (marketing, recruitment, strategy, etc.)\n"
                "- Who is the target audience?\n\n"
                "Available services: copywriting, SEO, recruitment, business strategy, "
                "sales, email marketing, ecommerce, personal growth, virtual assistance."
            )

        return state

    def _map_agent_input(self, state: SupervisorState) -> SupervisorState:
        """Map supervisor input to agent-specific format."""
        if not state.selected_agent:
            state.status = Status.ERROR
            state.error_message = "No agent selected for mapping."
            return state

        state.agent_input = map_to_agent_input(
            state.selected_agent, 
            state.user_input,
            user_id=state.user_id,
            business_name=state.business_name,
            business_context=state.business_context,
        )
        state.status = Status.EXECUTING
        return state

    def _invoke_agent(self, state: SupervisorState) -> SupervisorState:
        """Invoke the selected agent with mapped input."""
        if not state.selected_agent or not state.agent_input:
            state.status = Status.ERROR
            state.error_message = "Missing agent or input for invocation."
            return state

        # Check if agent is available
        if not is_agent_available(state.selected_agent):
            raise AgentNotFoundError(state.selected_agent)

        try:
            # Get agent instance
            agent = get_agent(state.selected_agent)
            if not agent:
                raise AgentNotFoundError(state.selected_agent)

            # Invoke agent
            logger.info(
                f"[{state.correlation_id}] Invoking agent: {state.selected_agent}"
            )
            result = agent.process(state.agent_input)
            state.agent_result = result
            state.status = Status.COMPLETED

            return state

        except AgentNotFoundError:
            raise
        except Exception as e:
            logger.error(
                f"[{state.correlation_id}] Agent invocation failed: {str(e)}", exc_info=True
            )
            raise RoutingError(
                f"An error occurred while processing your request: {str(e)}",
                user_input=state.user_input,
            ) from e

    def _format_response(self, state: SupervisorState) -> SupervisorState:
        """Format final response with supervisor metadata."""
        # Response is already formatted in _state_to_response
        # This node just ensures status is set correctly
        state.status = Status.COMPLETED
        return state

    def _request_clarification(self, state: SupervisorState) -> SupervisorState:
        """Request clarification from user."""
        state.status = Status.CLARIFYING
        state.clarification_needed = True

        if not state.clarification_message:
            state.clarification_message = (
                "I need more information to route your request. "
                "Please provide more details about what you'd like me to help with."
            )

        return state

    def _handle_error(self, state: SupervisorState) -> SupervisorState:
        """Handle errors gracefully."""
        state.status = Status.ERROR

        if not state.error_message:
            state.error_message = (
                "An unexpected error occurred. Please try again or rephrase your request."
            )

        return state

    # ------------------------------------------------------------------ #
    # Routing helpers
    # ------------------------------------------------------------------ #
    def _route_after_validation(
        self, state: SupervisorState
    ) -> Literal["clarify", "route"]:
        """Route after input validation."""
        if state.clarification_needed:
            return "clarify"
        return "route"

    def _route_after_keyword(
        self, state: SupervisorState
    ) -> Literal["validate_keyword", "check_capability"]:
        """Route after keyword matching."""
        # If high confidence keyword match, validate it first
        if (
            state.keyword_match_found
            and state.routing_confidence
            and state.routing_confidence >= self.config.keyword_confidence_threshold
        ):
            return "validate_keyword"
        # Otherwise, use LLM classification
        return "check_capability"

    def _route_after_validation_keyword(
        self, state: SupervisorState
    ) -> Literal["map_input", "check_capability"]:
        """Route after keyword agent validation."""
        # If validation passed and agent is still selected, use it
        if state.selected_agent and state.keyword_match_found:
            return "map_input"
        # Otherwise, proceed to LLM classification
        return "check_capability"

    def _route_after_capability(
        self, state: SupervisorState
    ) -> Literal["classify", "clarify"]:
        """Route after capability check."""
        if state.is_in_scope:
            return "classify"
        return "clarify"

    def _route_after_classification(
        self, state: SupervisorState
    ) -> Literal["map_input", "clarify"]:
        """Route after agent classification."""
        # If agent was successfully classified, proceed to mapping
        if state.selected_agent and not state.clarification_needed:
            return "map_input"
        # Otherwise, request clarification
        return "clarify"

    def _route_after_invoke(
        self, state: SupervisorState
    ) -> Literal["format", "error"]:
        """Route after agent invocation."""
        if state.status == Status.COMPLETED:
            return "format"
        return "error"

    # ------------------------------------------------------------------ #
    # Response helper
    # ------------------------------------------------------------------ #
    @staticmethod
    def _state_to_response(state: SupervisorState) -> dict:
        """
        Convert state to a plain dict response.

        Returns keys:
        - status
        - selected_agent
        - routing_confidence
        - agent_result (original agent response)
        - clarification_message
        - error_message
        """
        response = {
            "status": state.status.value if isinstance(state.status, Status) else state.status,
            "selected_agent": state.selected_agent,
            "routing_confidence": state.routing_confidence,
        }

        # Include agent result if available
        if state.agent_result:
            response["agent_result"] = state.agent_result
            # Also include supervisor note
            response["supervisor_note"] = (
                f"Handled by NXTGENAI {state.selected_agent.replace('_', ' ').title()} Employee"
                if state.selected_agent
                else "Handled by NXTGENAI Employee"
            )

        # Include clarification or error messages if present
        if state.clarification_message:
            response["clarification_message"] = state.clarification_message

        if state.error_message:
            response["error_message"] = state.error_message

        return response

    def _error_response(
        self, message: str, correlation_id: str, field: Optional[str] = None
    ) -> dict:
        """
        Create standardized error response.

        Args:
            message: Error message (user-friendly)
            correlation_id: Request correlation ID
            field: Optional field name if validation error

        Returns:
            Standardized error response dictionary
        """
        response = {
            "status": "error",
            "error_message": message,
            "correlation_id": correlation_id,
        }
        if field:
            response["field"] = field
        return response

