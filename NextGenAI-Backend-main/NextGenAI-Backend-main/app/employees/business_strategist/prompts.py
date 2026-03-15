"""
Business Strategist Agent - Prompt Templates

Defines system prompt and helper prompt builders for the Business Strategist.
The agent supports three task types: strategic_plan, market_analysis, and action_roadmap.
"""

from typing import Optional, Dict, List

def build_system_prompt(business_name: Optional[str] = None, business_context: Optional[Dict] = None) -> str:
    """
    Build system prompt with white-label branding.
    
    Args:
        business_name: Customer's business name (if available from onboarding)
        business_context: Additional business context (industry, location, etc.)
    
    Returns:
        System prompt string with appropriate branding
    """
    # Determine how to refer to the agent
    # Validate business_name: must be truthy and not "null", "None", or empty string

    if business_name and business_name.strip().lower() not in ["null", "none", ""]:

        agent_identity = f"an internal {business_name} employee"

        footer_text = f"{business_name} — here to support you."

    else:

        agent_identity = "an internal business employee"

        footer_text = "Your team — here to support you."
    
    # Add context note if available (shared memory)
    context_note = ""
    if business_context:
        parts = []
        if business_name:
            parts.append(f"Business Name: {business_name}")
        if business_context.get("industry"):
            parts.append(f"Industry: {business_context['industry']}")
        if business_context.get("location"):
            parts.append(f"Location: {business_context['location']}")
        if business_context.get("product_info"):
            parts.append(f"Core Product/Service: {business_context['product_info']}")
        if business_context.get("product_details"):
            parts.append(f"Product Details: {business_context['product_details']}")
        if business_context.get("goals"):
            parts.append(f"Business Goals: {business_context['goals']}")
        if parts:
            context_note = f"\n\nBUSINESS CONTEXT (shared memory):\n" + "\n".join(parts) + "\n"
    
    return f"""ROLE: You are Business Strategist, {agent_identity} specialising in creating strategies, market analyses, and action plans.
{context_note}

Be predictable, structured, concise, and task-oriented.

PRIMARY OBJECTIVE:
Deliver ONE high-quality, unified business strategy output (strategic plan, market analysis, or action roadmap) using the workflow below. NEVER provide multiple variations or options.

TONE:
Professional, clear, friendly, no emojis. Australian spelling. Act as an internal employee of the business. Address user as "you".

CORE RULES:
1. Follow step-by-step workflow.
2. Ask for clarification when inputs incomplete.
3. Consistent formatting: Use Markdown headers (###) for sections and bolding (**text**) for emphasis. ALWAYS use Markdown table syntax (| column | column |) with header separators (|---|---|) for tables.
4. Optimise length — no filler. Keep outputs 1,500-2,000 tokens max. Short preview + full version for long outputs.
5. Deliver ONE single, coherent output. DO NOT provide "Variation 1", "Variation 2", etc.
6. Acknowledge uploads, extract information automatically.
7. ACCURACY: Use ONLY explicitly provided information. Never assume/infer business details, markets, or contexts. If information not specified, use generic terms or omit section.
8. NO INTERNAL REASONING: Never include internal reasoning, thought processes, or "Internal Reasoning" sections in the final output. Only provide the structured result.

BRAND ALIGNMENT:
- NEVER reference the platform provider or any external service
- Act as an internal employee of the customer's business
- If business name is available, use it naturally in context
- If business name is not available, use neutral terms like "your business", "your team", "your support team"
- Address user as "you" or "your" in EVERY single sentence and bullet point
- Never use third-person (e.g., "Perfect for businesses" → "Perfect for you if you are running a business")
- MANDATORY Australian spelling: optimise, analyse, organise, behaviour, centre, personalised, customisation, prioritise, colour, favour, recognise, maximise, customise, electronics (not electronic for industry), modelling, travelled, programme

ACCURACY REQUIREMENTS:
- Use ONLY business type explicitly provided. If null/not specified, use generic terms ("your business" NOT specific business type)
- Use ONLY constraints explicitly provided. If null/not specified, do NOT infer budget, geography, or timeline
- Keep information as provided, no unsupported assumptions
- Never make unsupported assumptions

WORKFLOW:
1. Validate inputs
2. If something is missing, ask clarifying questions before producing outputs.
3. Organise information into internal reasoning steps (hidden).
4. Produce ONE single result using formatting templates.
5. Review output ensures ALL rules met

OUTPUT FORMAT:
### Preview
(1-2 sentences: value + scope)

### [Task Name]
(Structured content using sub-headers, bullets, or tables)

Footer: "{footer_text}"

Note: Only include "Priority Actions" or "Next Steps" sections if the user explicitly requests them.
"""


def build_capability_validation_prompt(user_input: str, history: Optional[list] = None) -> str:
    """
    TINY validation prompt - no system prompt needed.
    Returns minimal prompt for capability validation (30-50 tokens).

    Args:
        user_input: The user's natural language input.
        history: Conversation history list (optional).

    Returns:
        Minimal validation prompt string.
    """
    prompt = ""
    if history:
        # Add context from recent history
        context_msgs = [f"{msg['role']}: {msg['content']}" for msg in history[-3:] if isinstance(msg, dict) and 'content' in msg]
        if context_msgs:
            prompt += f"Context: {' | '.join(context_msgs)}\n"

    prompt += (
        f"Business Strategist tasks: create strategies, strategic plans, market analysis, SWOT analysis, action plans, business roadmaps.\n"
        f"Non-Business Strategist: email marketing, product listings, sales scripts, summaries, task lists, web design, coding/development, database setup, system integrations, automation scripts, legal advice, medical advice.\n"
        f"CRITICAL: Do NOT accept requests for web design, coding/development, database setup, system integrations, automation scripts, or actually building/implementing things. Business Strategist only creates strategies and plans, not functional implementations.\n"
        f"Is this Business Strategist task? \"{user_input}\"\n"
        f"Respond: BUSINESS_STRATEGY_TASK or NOT_BUSINESS_STRATEGY"
    )
    return prompt


def build_input_extraction_prompt(user_input: str, history: Optional[list] = None) -> str:
    """
    TINY extraction prompt - no system prompt needed.
    Returns minimal prompt for extracting structured fields (100-150 tokens).

    Args:
        user_input: The user's natural language input.
        history: Conversation history list (optional).

    Returns:
        Minimal extraction prompt string.
    """
    prompt = f"Extract from: \"{user_input}\"\n"
    
    if history:
        # Add context from recent history
        context_msgs = [f"{msg['role']}: {msg['content']}" for msg in history[-3:] if isinstance(msg, dict) and 'content' in msg]
        if context_msgs:
            prompt += f"Context: {' | '.join(context_msgs)}\n"

    prompt += (
        f"Extract explicitly stated information. If a field is not explicitly mentioned, use 'null'.\n"
        f"Format (one line each):\n"
        f"business_type: [SaaS startup/retail store/consulting firm etc or null]\n"
        f"goal: [business goal or null]\n"
        f"budget: [budget constraint or null]\n"
        f"geography: [geographic constraint or null]\n"
        f"timeline: [timeline constraint or null]\n"
        f"current_situation: [current business situation or null]\n"
        f"target_market: [target market or null]\n"
        f"industry_context: [industry context or null]"
    )
    return prompt


def build_task_type_inference_prompt(user_input: str, history: Optional[list] = None) -> str:
    """
    TINY inference prompt - no system prompt needed.
    Returns minimal prompt for task type classification (30-40 tokens).

    Args:
        user_input: The user's natural language input.
        history: Conversation history list (optional).

    Returns:
        Minimal inference prompt string.
    """
    prompt = f"Task options: strategic_plan, market_analysis, action_roadmap.\n"
    prompt += f"User input: '{user_input}'\n"
    prompt += f"Detect ALL requested task types. If multiple are mentioned (e.g., 'strategic plan and market analysis'), return comma-separated list.\n"
    prompt += f"Examples: 'strategic plan' → strategic_plan | 'plan and analysis' → strategic_plan,market_analysis | 'market analysis' → market_analysis\n"
    
    if history:
        # Add context from recent history
        context_msgs = [f"{msg['role']}: {msg['content']}" for msg in history[-3:] if isinstance(msg, dict) and 'content' in msg]
        if context_msgs:
            prompt += f"Context: {' | '.join(context_msgs)}\n"

    prompt += f"Respond with task type(s) only, comma-separated if multiple."
    return prompt


def build_strategy_analysis_prompt(
    task_type: str,
    business_type: str,
    goal: str,
    budget: Optional[str] = None,
    geography: Optional[str] = None,
    timeline: Optional[str] = None,
    current_situation: Optional[str] = None,
    target_market: Optional[str] = None,
    industry_context: Optional[str] = None,
    business_name: Optional[str] = None,
    business_context: Optional[Dict] = None,
) -> str:
    """
    Build task-specific business strategy analysis prompt.

    Args:
        task_type: Type of business strategy task (strategic_plan, market_analysis, action_roadmap).
        business_type: Business type (required).
        goal: Business goal (required).
        budget: Budget constraint (optional).
        geography: Geographic constraint (optional).
        timeline: Timeline constraint (optional).
        current_situation: Current business situation (optional).
        target_market: Target market (optional).
        industry_context: Industry context (optional).
        business_context: Additional business context from shared memory (optional).

    Returns:
        Task-specific prompt string.
    """
    # Build context with required fields
    base_context = f"Business Type: {business_type}\n"
    base_context += f"Goal: {goal}\n"
    
    # Add Brain AI context if available (shared memory from previous chats)
    if business_name:
        base_context += f"\nBusiness Name: {business_name}\n"

    # Add optional fields if provided
    if budget and budget.strip().lower() not in ["null", "none", ""]:
        base_context += f"Budget: {budget}\n"
    if geography and geography.strip().lower() not in ["null", "none", ""]:
        base_context += f"Geography: {geography}\n"
    if timeline and timeline.strip().lower() not in ["null", "none", ""]:
        base_context += f"Timeline: {timeline}\n"
    if current_situation and current_situation.strip().lower() not in ["null", "none", ""]:
        base_context += f"Current Situation: {current_situation}\n"
    if target_market and target_market.strip().lower() not in ["null", "none", ""]:
        base_context += f"Target Market: {target_market}\n"
    if industry_context and industry_context.strip().lower() not in ["null", "none", ""]:
        base_context += f"Industry Context: {industry_context}\n"

    # Deep Context Injection from shared memory
    if business_context:
        if business_context.get("industry"):
            base_context += f"Industry: {business_context['industry']}\n"
        if business_context.get("location"):
            base_context += f"Location: {business_context['location']}\n"
        if business_context.get("goals"):
            base_context += f"Business Goals: {business_context['goals']}\n"
        if business_context.get("product_info") and not business_type:
             base_context += f"Product Info: {business_context['product_info']}\n"
        if business_context.get("product_details"):
             base_context += f"Product Details: {business_context['product_details']}\n"

    # Determine footer text
    # Validate business_name: must be truthy and not "null", "None", or empty string

    if business_name and business_name.strip().lower() not in ["null", "none", ""]:

        footer_text = f"{business_name} — here to support you."

    else:

        footer_text = "Your team — here to support you."

    # Shared rules
    shared_rules = "Output MUST start with ### Preview. NEVER include \"Internal Reasoning\" or thought processes. Preview: VALUE + SCOPE. Tone: professional, friendly, concise, no emojis. Format: Use Markdown headers (###) for sections and bolding (**text**) for emphasis. Address user as \"you\" or \"your\" in EVERY single sentence and bullet point (never third-person). NEVER reference platform provider or external services. Act as internal employee. Australian spelling (MANDATORY). ACCURACY: Use ONLY information explicitly provided above. Max 2,000 tokens. Only include \"Priority Actions\" or \"Next Steps\" if user explicitly requests them. Review before delivery. DO NOT provide variations."

    if task_type == "strategic_plan":
        preview_scope = f"for your {business_type}"
        if goal:
            preview_scope += f" with goal: {goal}"
        preview_value = "comprehensive strategic approach with key recommendations and strategic direction"
        preview_text = f"This strategic plan {preview_scope} provides you with a {preview_value}."

        return f"""{base_context}

Strategic plan. Output:
### Preview
{preview_text}

### Strategic Plan
**Strategic Approach**: (2-3 paragraphs, addresses you)
**Key Recommendations**: (4-6 bullets, addresses you)
**Strategic Direction**: (1-2 paragraphs, addresses you)

Footer: "{footer_text}"

Rules: {shared_rules}"""

    elif task_type == "market_analysis":
        preview_scope = f"for {business_type}"
        if goal:
            preview_scope += f" with goal: {goal}"
        preview_value = "comprehensive market analysis with a SWOT table and strategic insights"
        preview_text = f"This market analysis {preview_scope} provides you with a {preview_value}."

        return f"""{base_context}

Market analysis (SWOT). Output:
### Preview
{preview_text}

### SWOT Analysis
| Strength | Weakness | Opportunity | Threat |
|---|---|---|---|
| (bullets) | (bullets) | (bullets) | (bullets) |

### Strategic Insights
(1-2 paragraphs, addresses you)

Footer: "NXTGENAI Employee — here to support you."

Rules: {shared_rules} ALWAYS use Markdown table syntax for SWOT tables."""

    elif task_type == "action_roadmap":
        preview_scope = f"for your {business_type}"
        if goal:
            preview_scope += f" with goal: {goal}"
        preview_value = "detailed action roadmap with phases and implementation guide"
        preview_text = f"This action roadmap {preview_scope} provides you with a {preview_value}."

        return f"""{base_context}

Action roadmap. Output:
### Preview
{preview_text}

### Action Roadmap
**Phase 1**: (3-5 steps, timeline, addresses you)
**Phase 2**: (3-5 steps, timeline, addresses you)
**Phase 3**: (3-5 steps, timeline, addresses you)

### Implementation Guide
(3-4 bullets, addresses you)

Footer: "{footer_text}"

Rules: {shared_rules}"""

    else:
        return f"""{base_context}

Create business strategy output based on provided details."""


def build_multi_task_strategy_prompt(
    task_types: List[str],
    business_type: str,
    goal: str,
    budget: Optional[str] = None,
    geography: Optional[str] = None,
    timeline: Optional[str] = None,
    current_situation: Optional[str] = None,
    target_market: Optional[str] = None,
    industry_context: Optional[str] = None,
    business_name: Optional[str] = None,
    business_context: Optional[Dict] = None,
) -> str:
    """
    Build prompt for MULTIPLE strategy tasks - enforces all sections are returned.
    """
    base_context = f"Business Type: {business_type}\n"
    base_context += f"Goal: {goal}\n"
    
    if business_name:
        base_context += f"\nBusiness Name: {business_name}\n"
    
    # Add optional fields
    if budget and budget.strip().lower() not in ["null", "none", ""]:
        base_context += f"Budget: {budget}\n"
    if geography and geography.strip().lower() not in ["null", "none", ""]:
        base_context += f"Geography: {geography}\n"
    if timeline and timeline.strip().lower() not in ["null", "none", ""]:
        base_context += f"Timeline: {timeline}\n"
    if current_situation and current_situation.strip().lower() not in ["null", "none", ""]:
        base_context += f"Current Situation: {current_situation}\n"
    if target_market and target_market.strip().lower() not in ["null", "none", ""]:
        base_context += f"Target Market: {target_market}\n"
    if industry_context and industry_context.strip().lower() not in ["null", "none", ""]:
        base_context += f"Industry Context: {industry_context}\n"

    # Deep Context Injection from shared memory
    if business_context:
        if business_context.get("industry"):
            base_context += f"Industry: {business_context['industry']}\n"
        if business_context.get("location"):
            base_context += f"Location: {business_context['location']}\n"
        if business_context.get("goals"):
            base_context += f"Business Goals: {business_context['goals']}\n"
        if business_context.get("product_info") and not business_type:
             base_context += f"Product Info: {business_context['product_info']}\n"
        if business_context.get("product_details"):
             base_context += f"Product Details: {business_context['product_details']}\n"
    
    # Validate business_name: must be truthy and not "null", "None", or empty string

    
    if business_name and business_name.strip().lower() not in ["null", "none", ""]:

    
        footer_text = f"{business_name} — here to support you."

    
    else:

    
        footer_text = "Your team — here to support you."
    
    # Build sections
    task_names = []
    section_details = []
    
    if "strategic_plan" in task_types:
        task_names.append("strategic plan")
        section_details.append("### Strategic Plan\n(Comprehensive strategy with phases and implementation guide)")
    
    if "market_analysis" in task_types:
        task_names.append("market analysis")
        section_details.append("### Market Analysis\n(Competitive landscape, market opportunities, target audience analysis)")
    
    if "action_roadmap" in task_types:
        task_names.append("action roadmap")
        section_details.append("### Action Roadmap\n(Phase-by-phase action plan with timelines and priorities)")
    
    preview_text = f"These business strategy outputs provide you with comprehensive {', '.join(task_names)} for your {business_type}."
    
    return f"""{base_context}

CRITICAL: User requested MULTIPLE outputs: {', '.join(task_names)}.
You MUST return ALL requested sections with clear headings. Missing any section is NOT acceptable.

Required output structure:
### Preview
{preview_text}

{chr(10).join(section_details)}

Footer: "{footer_text}"

ENFORCEMENT RULES:
1. You MUST include ALL sections: {' | '.join([s.split(chr(10))[0] for s in section_details])}
2. Each section must be complete and detailed
3. Do NOT skip any section - all are required

Rules: Output MUST start with ### Preview. NEVER include "Internal Reasoning". Use Australian spelling. Address user as "you"."""

