"""
Supervisor Agent - Hybrid Router

Implements hybrid routing: keyword pre-filtering + LLM classification.
"""

import logging
import re
import time
from typing import Dict, List, Optional, Tuple

from app.supervisor.llm_chat import GPTClient
from app.supervisor.config import SupervisorConfig, get_config
from app.supervisor.exceptions import LLMCallError, RoutingError
from app.supervisor import prompts
from app.supervisor.utils import (
    retry_with_backoff,
    track_token_usage,
    track_operation_metrics,
)

logger = logging.getLogger(__name__)


def _log_router_error(
    operation: str,
    correlation_id: Optional[str],
    error: Exception,
    duration: float,
    user_input: Optional[str] = None,
    selected_agent: Optional[str] = None,
    is_critical: bool = False,
) -> None:
    """
    Log router errors with consistent formatting and context.

    Args:
        operation: Operation name (e.g., "capability_check", "agent_classification")
        correlation_id: Request correlation ID for tracking
        error: The exception that occurred
        duration: Operation duration in seconds
        user_input: Optional user input for error context
        selected_agent: Optional selected agent name for error context
        is_critical: Whether this is a critical/unexpected error
    """
    corr_id = correlation_id or "unknown"
    error_msg = str(error)
    
    context_parts = []
    if user_input:
        context_parts.append(f"input: {user_input[:50]}...")
    if selected_agent:
        context_parts.append(f"agent: {selected_agent}")
    context_str = f" ({', '.join(context_parts)})" if context_parts else ""
    
    track_operation_metrics(corr_id, operation, duration, False, {"error": error_msg})
    
    log_msg = f"[{corr_id}] {operation} failed: {error_msg}{context_str}"
    if is_critical:
        logger.critical(log_msg, exc_info=True)
    else:
        logger.error(log_msg, exc_info=True)

# Pre-compile keyword patterns for performance optimization
# Convert keywords to lowercase and compile regex patterns once at module level
def _compile_keyword_patterns(keywords_dict: Dict[str, List[str]]) -> Dict[str, List[re.Pattern]]:
    """
    Compile keyword patterns to regex for faster matching.
    
    Args:
        keywords_dict: Dictionary mapping agent names to keyword lists
        
    Returns:
        Dictionary mapping agent names to compiled regex patterns
    """
    compiled = {}
    for agent_name, keywords in keywords_dict.items():
        # Compile each keyword as a word boundary pattern for exact matching
        patterns = []
        for keyword in keywords:
            # Escape special regex characters and use word boundaries
            escaped = re.escape(keyword.lower())
            patterns.append(re.compile(rf'\b{escaped}\b', re.IGNORECASE))
        compiled[agent_name] = patterns
    return compiled


# Keyword patterns for each agent (for fast pre-filtering)
AGENT_KEYWORDS = {
    "copywriter": [
        "write ad",
        "create ad",
        "ad copy",
        "facebook ad",
        "google ad",
        "product description",
        "blog post",
        "write blog",
        "marketing copy",
        "advertisement",
        "copywriting",
    ],
    "seo_specialist": [
        "seo",
        "keyword",
        "keywords",
        "search engine",
        "meta tags",
        "content planning",
        "seo optimization",
        "rank",
        "ranking",
    ],
    "recruiter": [
        "job posting",
        "job post",
        "recruit",
        "hiring",
        "screening",
        "interview questions",
        "job description",
        "candidate",
    ],
    "business_strategist": [
        "strategic plan",
        "strategy",
        "swot",
        "market analysis",
        "business plan",
        "roadmap",
        "business strategy",
    ],
    "sales_strategist": [
        "sales script",
        "pitch deck",
        "sales framework",
        "objection handling",
        "sales funnel",
        "sales strategy",
    ],
    "email_marketer": [
        "email campaign",
        "email sequence",
        "email marketing",
        "newsletter",
        "email template",
        "email automation",
    ],
    "ecommerce_specialist": [
        "ecommerce",
        "e-commerce",
        "product listing",
        "store optimization",
        "online store",
        "shopify",
        "conversion",
    ],
    "personal_growth_coach": [
        "daily plan",
        "checklist",
        "routine",
        "habit",
        "personal growth",
        "productivity",
        "goal",
        "motivation",
    ],
    "virtual_assistant": [
        "summarise",
        "summarize",
        "summary",
        "task list",
        "draft",
        "email draft",
        "message draft",
    ],
}

# Compile keyword patterns at module level for performance
# This happens after AGENT_KEYWORDS is defined
_COMPILED_KEYWORD_PATTERNS: Dict[str, List[re.Pattern]] = _compile_keyword_patterns(AGENT_KEYWORDS)


def keyword_match(
    user_input: str, config: Optional[SupervisorConfig] = None
) -> Optional[Tuple[str, float]]:
    """
    Fast keyword-based matching for obvious agent selection.

    Performs fast pre-filtering using keyword patterns before LLM classification.
    Uses configurable confidence weights and thresholds.

    Args:
        user_input: The user's natural language input
        config: Optional SupervisorConfig instance (uses default if not provided)

    Returns:
        Tuple of (agent_name, confidence) if high-confidence match found, None otherwise.
        Confidence is between 0.0 and 1.0, calculated using dominance and coverage ratios.
    """
    user_input_lower = user_input.lower()

    # Count matches per agent using pre-compiled patterns
    agent_scores: dict[str, int] = {}
    for agent_name, patterns in _COMPILED_KEYWORD_PATTERNS.items():
        score = 0
        for pattern in patterns:
            # Count matches using compiled regex (faster than string search)
            matches = pattern.findall(user_input_lower)
            score += len(matches)
        if score > 0:
            agent_scores[agent_name] = score

    if not agent_scores:
        return None

    # Find agent with highest score
    best_agent = max(agent_scores, key=agent_scores.get)
    best_score = agent_scores[best_agent]

    # Calculate confidence (normalized to 0.0-1.0)
    # Normalize by total keywords found across all agents for better accuracy
    total_keywords_found = sum(agent_scores.values())
    if total_keywords_found == 0:
        return None
    
    # Confidence based on: (best_score / total_found) * (best_score / max_possible)
    # This gives higher confidence when one agent dominates
    max_possible_keywords = max(len(keywords) for keywords in AGENT_KEYWORDS.values())
    dominance_ratio = best_score / total_keywords_found
    coverage_ratio = min(best_score / max(3, max_possible_keywords // 2), 1.0)
    # Use configurable weights for confidence calculation
    dominance_weight = config.keyword_dominance_weight if config else 0.6
    coverage_weight = config.keyword_coverage_weight if config else 0.4
    confidence = (dominance_ratio * dominance_weight + coverage_ratio * coverage_weight)
    confidence = min(confidence, 1.0)

    # Use configurable threshold
    if config is None:
        config = get_config()
    
    # Only return if confidence is high enough
    if confidence >= config.keyword_min_confidence:
        logger.info(
            f"[router] Keyword match found: {best_agent} (confidence: {confidence:.2f})"
        )
        return (best_agent, confidence)

    return None


@retry_with_backoff(max_retries=3, backoff_factor=2.0, initial_delay=1.0)
def check_capability(
    user_input: str,
    client: GPTClient,
    config: Optional[SupervisorConfig] = None,
    correlation_id: Optional[str] = None,
) -> bool:
    """
    Check if task is within scope of 12 NXTGENAI Employees using LLM.

    Uses TINY prompt (30-50 tokens) for efficiency. This is a fast pre-check
    before attempting agent classification.

    Args:
        user_input: The user's natural language input
        client: GPTClient instance for LLM calls
        config: Optional SupervisorConfig instance (uses default if not provided)
        correlation_id: Optional correlation ID for request tracking

    Returns:
        True if task is in scope, False if out of scope.
        Returns True on error (fallback strategy to allow classification to proceed).

    Raises:
        LLMCallError: If LLM call fails after retries (handled by retry decorator)
    """
    if config is None:
        config = get_config()

    start_time = time.time()
    try:
        prompt = prompts.build_capability_check_prompt(user_input)

        messages = [{"role": "user", "content": prompt}]
        response = client.chat(messages, max_tokens=config.capability_check_max_tokens)

        result = response["content"].strip().upper()
        # Check for explicit IN_SCOPE, or if result contains SCOPE but not OUT_OF
        is_in_scope = "IN_SCOPE" in result or ("SCOPE" in result and "OUT_OF_SCOPE" not in result)

        duration = time.time() - start_time
        track_operation_metrics(
            correlation_id or "unknown",
            "capability_check",
            duration,
            True,
            {"in_scope": is_in_scope},
        )

        if config.enable_token_tracking and response.get("usage"):
            track_token_usage(correlation_id or "unknown", "capability_check", response["usage"])

        logger.info(
            f"[{correlation_id or 'unknown'}] Capability check: {is_in_scope} "
            f"for input: {user_input[:50]}..."
        )
        return is_in_scope

    except (ValueError, RuntimeError, LLMCallError) as e:
        duration = time.time() - start_time
        _log_router_error("capability_check", correlation_id, e, duration, user_input=user_input)
        # Default to in-scope on error to allow classification to proceed
        # This is a fallback strategy - log the error but don't block routing
        return True
    except Exception as e:
        duration = time.time() - start_time
        _log_router_error("capability_check", correlation_id, e, duration, user_input=user_input, is_critical=True)
        # Default to in-scope on error to allow classification to proceed
        return True


@retry_with_backoff(max_retries=3, backoff_factor=2.0, initial_delay=1.0)
def validate_keyword_agent(
    user_input: str,
    selected_agent: str,
    client: GPTClient,
    config: Optional[SupervisorConfig] = None,
    correlation_id: Optional[str] = None,
) -> bool:
    """
    Validate if keyword-matched agent is appropriate for the task.

    Uses TINY LLM call (20-30 tokens) for quick validation. This catches ambiguous
    keywords (e.g., "email" could be email_marketer or virtual_assistant).

    Args:
        user_input: The user's natural language input
        selected_agent: The agent selected by keyword matching
        client: GPTClient instance for LLM calls
        config: Optional SupervisorConfig instance (uses default if not provided)
        correlation_id: Optional correlation ID for request tracking

    Returns:
        True if the selected agent is appropriate, False otherwise.
        Returns True on error (fallback strategy to allow processing to continue).

    Raises:
        LLMCallError: If LLM call fails after retries (handled by retry decorator)
    """
    if config is None:
        config = get_config()

    start_time = time.time()
    try:
        # Import here to avoid circular dependency
        from app.supervisor.registry import get_agent_capabilities

        capabilities = get_agent_capabilities()
        agent_capability = capabilities.get(selected_agent, "")

        prompt = prompts.build_keyword_validation_prompt(selected_agent, agent_capability, user_input)

        messages = [{"role": "user", "content": prompt}]
        response = client.chat(messages, max_tokens=config.validation_max_tokens)

        result = response["content"].strip().upper()
        # Check for explicit APPROPRIATE, but not NOT_APPROPRIATE
        is_appropriate = "APPROPRIATE" in result and "NOT_APPROPRIATE" not in result

        duration = time.time() - start_time
        track_operation_metrics(
            correlation_id or "unknown",
            "keyword_validation",
            duration,
            True,
            {"agent": selected_agent, "appropriate": is_appropriate},
        )

        if config.enable_token_tracking and response.get("usage"):
            track_token_usage(
                correlation_id or "unknown", "keyword_validation", response["usage"]
            )

        logger.info(
            f"[{correlation_id or 'unknown'}] Keyword agent validation: {is_appropriate} "
            f"for {selected_agent} (input: {user_input[:50]}...)"
        )
        return is_appropriate

    except (ValueError, RuntimeError, LLMCallError) as e:
        duration = time.time() - start_time
        _log_router_error("keyword_validation", correlation_id, e, duration, user_input=user_input, selected_agent=selected_agent)
        # Default to appropriate on error to allow processing to continue
        return True
    except Exception as e:
        duration = time.time() - start_time
        _log_router_error("keyword_validation", correlation_id, e, duration, user_input=user_input, selected_agent=selected_agent, is_critical=True)
        return True


@retry_with_backoff(
    max_retries=3,
    backoff_factor=2.0,
    initial_delay=1.0,
    exceptions=(ValueError, RuntimeError, LLMCallError),  # Don't retry on RoutingError
)
def classify_agent(
    user_input: str,
    client: GPTClient,
    config: Optional[SupervisorConfig] = None,
    correlation_id: Optional[str] = None,
) -> Tuple[str, float]:
    """
    Classify user input to specific agent using LLM.

    Uses compact prompt (50-100 tokens) for efficiency. Performs fuzzy matching
    if LLM returns an invalid agent name.

    Args:
        user_input: The user's natural language input
        client: GPTClient instance for LLM calls
        config: Optional SupervisorConfig instance (uses default if not provided)
        correlation_id: Optional correlation ID for request tracking

    Returns:
        Tuple of (agent_name, confidence) where:
        - agent_name: Name of the selected agent
        - confidence: Confidence score between 0.0 and 1.0
          (higher for direct matches, lower for fuzzy matches)

    Raises:
        RoutingError: If classification fails or returns invalid agent name.
            This triggers clarification request in the supervisor.

    Raises:
        LLMCallError: If LLM call fails after retries (handled by retry decorator)
    """
    if config is None:
        config = get_config()

    start_time = time.time()
    try:
        prompt = prompts.build_agent_classification_prompt(user_input)

        messages = [{"role": "user", "content": prompt}]
        response = client.chat(messages, max_tokens=config.classification_max_tokens)

        agent_name = response["content"].strip().lower()

        # Clean up response (remove any extra text, get just the agent name)
        # Handle variations like "copywriter", "the copywriter", "copywriter agent"
        agent_name = re.sub(r"^(the|a|an)\s+", "", agent_name)
        agent_name = re.sub(r"\s+(agent|employee|specialist)$", "", agent_name)
        agent_name = agent_name.strip()

        # Validate agent name
        # Import here to avoid circular dependency
        from app.supervisor.registry import is_agent_available, get_available_agents

        if not is_agent_available(agent_name):
            # Try to find closest match
            available = get_available_agents()
            # Simple fuzzy matching: check if agent_name is contained in any available agent
            for avail_agent in available:
                if agent_name in avail_agent or avail_agent in agent_name:
                    agent_name = avail_agent
                    break
            else:
                # Invalid agent name - request clarification instead of guessing
                logger.info(
                    f"[{correlation_id or 'unknown'}] LLM returned invalid agent name "
                    f"'{agent_name}', available agents: {available}. Requesting clarification."
                )
                # Don't default - raise error to request clarification
                raise RoutingError(
                    f"Could not determine the appropriate agent for your request. "
                    f"Available agents: {', '.join(available)}. "
                    f"Please provide more specific details about what you need.",
                    user_input=user_input,
                )

        # Confidence: calculate based on response quality
        # If agent name was found in available agents directly, higher confidence
        # If fuzzy matching was needed, lower confidence
        if is_agent_available(agent_name):
            confidence = config.classification_confidence_direct_match
        else:
            confidence = config.classification_confidence_fuzzy_match

        duration = time.time() - start_time
        track_operation_metrics(
            correlation_id or "unknown",
            "agent_classification",
            duration,
            True,
            {"agent": agent_name, "confidence": confidence},
        )

        if config.enable_token_tracking and response.get("usage"):
            track_token_usage(
                correlation_id or "unknown", "agent_classification", response["usage"]
            )

        logger.info(
            f"[{correlation_id or 'unknown'}] LLM classified to: {agent_name} "
            f"(confidence: {confidence:.2f})"
        )
        return (agent_name, confidence)

    except RoutingError:
        # Re-raise RoutingError immediately without wrapping
        raise
    except (ValueError, RuntimeError, LLMCallError) as e:
        duration = time.time() - start_time
        _log_router_error("agent_classification", correlation_id, e, duration, user_input=user_input)
        # Don't provide fallback - let supervisor request clarification
        raise RoutingError(
            "Unable to determine which agent should handle your request. Please provide more details.",
            user_input=user_input,
        ) from e
    except Exception as e:
        duration = time.time() - start_time
        _log_router_error("agent_classification", correlation_id, e, duration, user_input=user_input, is_critical=True)
        # Don't provide fallback - let supervisor request clarification
        raise RoutingError(
            "An unexpected error occurred while routing your request. Please try rephrasing.",
            user_input=user_input,
        ) from e

