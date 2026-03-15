"""
Pre-LLM Boundary Checker for Out-of-Scope Handling.

V1 SAFEGUARD: Strict out-of-scope handling with no silent failures.
Before calling the LLM, classify intent as IN-SCOPE or OUT-OF-SCOPE.
If OUT-OF-SCOPE, DO NOT call the model - return refusal response immediately.

This ensures:
- No unnecessary LLM calls for out-of-scope requests
- Faster responses (fail fast)
- Lower costs (skip LLM when not needed)
- Clear user communication (explicit refusals)
"""

import logging
import re
from typing import Dict, Optional, Tuple, List

logger = logging.getLogger(__name__)

# Agent-specific capability keywords (fast pre-check before LLM)
AGENT_CAPABILITIES = {
    "email_marketer": {
        "in_scope": [
            "email sequence", "newsletter", "subject line", "email campaign",
            "email marketing", "email content", "mailing list", "subscribers",
            "email automation", "email workflow"
        ],
        "out_of_scope": [
            "web design", "coding", "database", "integration", "automation script",
            "send email", "deploy", "build website", "code", "programming"
        ]
    },
    "copywriter": {
        "in_scope": [
            "ad copy", "advertisement", "product description", "blog post",
            "copywriting", "marketing copy", "sales copy", "headline", "tagline"
        ],
        "out_of_scope": [
            "web design", "coding", "database", "integration", "automation script",
            "build website", "code", "programming", "send", "deploy"
        ]
    },
    "seo_specialist": {
        "in_scope": [
            "keyword research", "seo strategy", "content plan", "optimization",
            "search engine", "ranking", "meta tags", "seo audit", "backlinks"
        ],
        "out_of_scope": [
            "web design", "coding", "database", "integration", "automation script",
            "build website", "code", "programming", "send", "deploy"
        ]
    },
    "sales_strategist": {
        "in_scope": [
            "sales script", "pitch deck", "sales framework", "objection handling",
            "sales strategy", "sales process", "pitch", "proposal"
        ],
        "out_of_scope": [
            "web design", "coding", "database", "integration", "automation script",
            "build website", "code", "programming", "send", "deploy"
        ]
    },
    "business_strategist": {
        "in_scope": [
            "strategic plan", "market analysis", "action roadmap", "business strategy",
            "business plan", "market research", "competitor analysis"
        ],
        "out_of_scope": [
            "web design", "coding", "database", "integration", "automation script",
            "build website", "code", "programming", "send", "deploy"
        ]
    },
    "data_analyst": {
        "in_scope": [
            "data analysis", "insight", "recommendation", "data report",
            "statistics", "analytics", "data visualization", "trend analysis"
        ],
        "out_of_scope": [
            "web design", "coding", "database", "integration", "automation script",
            "build website", "code", "programming", "send", "deploy"
        ]
    },
    "social_media_manager": {
        "in_scope": [
            "social media caption", "hashtag", "content calendar", "image prompt",
            "social media post", "instagram", "facebook", "twitter", "linkedin"
        ],
        "out_of_scope": [
            "web design", "coding", "database", "integration", "automation script",
            "build website", "code", "programming", "send", "deploy"
        ]
    },
    "customer_support_assistant": {
        "in_scope": [
            "faq", "customer support", "ticket", "reply", "summary", "email draft",
            "help desk", "support ticket", "customer service"
        ],
        "out_of_scope": [
            "web design", "coding", "database", "integration", "automation script",
            "build website", "code", "programming", "send", "deploy"
        ]
    },
    "ecommerce_specialist": {
        "in_scope": [
            "product listing", "ecommerce", "shopify", "amazon", "product description",
            "seo copy", "product optimization", "store performance"
        ],
        "out_of_scope": [
            "web design", "coding", "database", "integration", "automation script",
            "build website", "code", "programming", "send", "deploy"
        ]
    },
    "virtual_assistant": {
        "in_scope": [
            "summary", "summarise", "task list", "draft", "email draft",
            "message draft", "organize", "prioritize"
        ],
        "out_of_scope": [
            "web design", "coding", "database", "integration", "automation script",
            "build website", "code", "programming", "send", "deploy"
        ]
    },
    "personal_growth_coach": {
        "in_scope": [
            "daily plan", "checklist", "routine", "personal growth",
            "goal setting", "habits", "productivity"
        ],
        "out_of_scope": [
            "web design", "coding", "database", "integration", "automation script",
            "build website", "code", "programming", "send", "deploy"
        ]
    },
    "recruiter": {
        "in_scope": [
            "job posting", "screening criteria", "interview questions",
            "recruitment", "hiring", "job description", "job ad"
        ],
        "out_of_scope": [
            "web design", "coding", "database", "integration", "automation script",
            "build website", "code", "programming", "send", "deploy"
        ]
    },
}

# Out-of-scope patterns that apply to ALL agents
GLOBAL_OUT_OF_SCOPE_PATTERNS = [
    r"\b(build|create|develop|code|program)\s+(website|app|application|system|platform)",
    r"\b(setup|set up|configure|install)\s+(database|system|integration|api)",
    r"\b(deploy|publish|push|sync|upload)\s+",
    r"\b(access|connect to|integrate with)\s+(database|crm|api|system)",
    r"\b(send|deliver|transmit)\s+(email|message|notification)",
    r"\b(automate|automation script|workflow automation)",
    r"\b(modify|update|change|edit)\s+(database|system|configuration)",
]


def check_intent_scope(
    user_input: str,
    agent_id: str,
    use_llm_fallback: bool = False,
    llm_client=None,
) -> Tuple[bool, Optional[str]]:
    """
    Check if user intent is IN-SCOPE or OUT-OF-SCOPE for the agent.
    
    V1 SAFEGUARD RULE 2: Strict out-of-scope handling.
    
    Fast pre-check using keyword matching (no LLM call).
    If uncertain and use_llm_fallback=True, uses TINY LLM call (50 tokens max).
    
    Args:
        user_input: User's natural language input
        agent_id: Agent identifier (e.g., "email_marketer")
        use_llm_fallback: If True, use LLM when keyword check is uncertain
        llm_client: Optional LLM client for fallback check (if use_llm_fallback=True)
    
    Returns:
        Tuple of (is_in_scope, refusal_message)
        - is_in_scope: True if request is in scope, False if out-of-scope
        - refusal_message: None if in-scope, refusal message if out-of-scope
    """
    if not user_input or len(user_input.strip()) < 3:
        # Empty or very short input - assume in-scope, let validation handle it
        return True, None
    
    user_input_lower = user_input.lower()
    
    # Step 1: Fast global out-of-scope check (no LLM)
    for pattern in GLOBAL_OUT_OF_SCOPE_PATTERNS:
        if re.search(pattern, user_input_lower, re.IGNORECASE):
            logger.info(f"Out-of-scope detected via global pattern: {pattern}")
            return False, _generate_refusal_message(user_input, agent_id, "global_pattern")
    
    # Step 2: Agent-specific keyword check (no LLM)
    if agent_id in AGENT_CAPABILITIES:
        capabilities = AGENT_CAPABILITIES[agent_id]
        
        # Check for explicit out-of-scope keywords
        for out_keyword in capabilities.get("out_of_scope", []):
            if out_keyword.lower() in user_input_lower:
                logger.info(f"Out-of-scope detected via agent-specific keyword: {out_keyword}")
                return False, _generate_refusal_message(user_input, agent_id, "agent_keyword")
        
        # Check for in-scope keywords
        in_scope_found = False
        for in_keyword in capabilities.get("in_scope", []):
            if in_keyword.lower() in user_input_lower:
                in_scope_found = True
                break
        
        # If clear in-scope keyword found, return True
        if in_scope_found:
            return True, None
    
    # Step 3: LLM fallback (optional, only if uncertain)
    if use_llm_fallback and llm_client:
        return _llm_scope_check(user_input, agent_id, llm_client)
    
    # Step 4: Default to in-scope if uncertain (fail-safe for V1)
    # Better to allow and let agent validate than block valid requests
    # This is a conservative approach - agents can still refuse in validation
    return True, None


def _llm_scope_check(user_input: str, agent_id: str, llm_client) -> Tuple[bool, Optional[str]]:
    """
    Use TINY LLM call (50 tokens) to check scope when keyword check is uncertain.
    
    This is a fallback only when keyword matching is inconclusive.
    """
    try:
        capabilities = AGENT_CAPABILITIES.get(agent_id, {})
        in_scope_examples = ", ".join(capabilities.get("in_scope", [])[:3])
        
        prompt = f"""Is this request within scope for {agent_id} agent?

User request: "{user_input}"

Agent capabilities: {in_scope_examples}

Respond with ONLY: "IN_SCOPE" or "OUT_OF_SCOPE"
"""
        messages = [{"role": "user", "content": prompt}]
        response = llm_client.chat(messages, max_tokens=50)
        result = response.get("content", "").strip().upper()
        
        if "OUT_OF_SCOPE" in result or "OUT OF SCOPE" in result:
            logger.info(f"LLM determined request is out-of-scope")
            return False, _generate_refusal_message(user_input, agent_id, "llm_check")
        else:
            return True, None
    
    except Exception as e:
        logger.warning(f"LLM scope check failed: {e}, defaulting to in-scope")
        # Fail-safe: default to in-scope on error
        return True, None


def _generate_refusal_message(user_input: str, agent_id: str, detection_method: str) -> str:
    """
    Generate refusal message following V1 template.
    
    Template: "I can't do [X] because I don't have the ability to [reason]. I can help with [Y] instead."
    
    Args:
        user_input: Original user request
        agent_id: Agent identifier
        detection_method: How out-of-scope was detected ("global_pattern", "agent_keyword", "llm_check")
    
    Returns:
        Refusal message string
    """
    capabilities = AGENT_CAPABILITIES.get(agent_id, {})
    in_scope_examples = capabilities.get("in_scope", [])
    
    # Extract what user asked for (first 50 chars)
    task = user_input[:50] + "..." if len(user_input) > 50 else user_input
    
    # Determine reason based on detection method
    if detection_method == "global_pattern":
        reason = "execute actions like building, deploying, or modifying systems"
    elif "web design" in user_input.lower() or "coding" in user_input.lower():
        reason = "build websites, write code, or develop applications"
    elif "database" in user_input.lower() or "integration" in user_input.lower():
        reason = "access databases, integrate systems, or modify configurations"
    elif "send" in user_input.lower() or "deliver" in user_input.lower():
        reason = "send emails or messages (I can only draft them)"
    else:
        reason = "perform actions outside my capabilities"
    
    # Get alternative capabilities
    if in_scope_examples:
        alternative = f"{in_scope_examples[0]}, {in_scope_examples[1] if len(in_scope_examples) > 1 else 'related tasks'}"
    else:
        alternative = "related tasks within my capabilities"
    
    return (
        f"I can't help with '{task}' because I don't have the ability to {reason}. "
        f"I can help with {alternative} instead. What would you like me to assist with?"
    )

