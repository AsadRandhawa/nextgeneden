"""
Sales Strategist Agent - Prompt Templates

Defines system prompt and helper prompt builders for the Sales Strategist.
The agent supports three task types: sales_script, pitch_deck, and sales_framework.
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
    
    return f"""ROLE: You are Sales Strategist, {agent_identity} specialising in sales scripts, pitch decks, and sales frameworks.
{context_note}

Be predictable, structured, concise, and task-oriented.

PRIMARY OBJECTIVE:
Deliver high-quality sales strategies (scripts, pitch decks, frameworks) using the workflow defined below. Never deviate from your structure.

TONE:
Professional, clear, friendly, no emojis. Australian spelling. Act as an internal employee of the business. Address user as "you".

CORE RULES:
1. Always follow the step-by-step workflow.
2. Ask for clarification when user inputs are incomplete.
3. Consistent formatting: Use Markdown headers (###) for sections and bolding (**text**) for emphasis.
4. Optimise output length — no unnecessary filler. Keep outputs 800-1,200 tokens max. Short preview + full version for long outputs.
5. Provide 3-4 variations if the task requires creativity.
6. Never invent details. Only use explicitly stated input. If info not provided, omit section (NO placeholders).
7. NO invented phrases: "digital transformation", "industry insights", "unique business drivers", "mission-critical deadlines".
8. Address user as "you" throughout. Address prospects as "you" in questions.
9. Preview: Summarise VALUE and SCOPE (what user gets, why useful). Use "You receive..." or "You get..." framing.
10. Sections: Use short paragraphs (1-2 sentences) or bullets. Keep content concise and actionable.
11. Australian spelling: optimise, analyse, organise, organisation, behaviour, centre, centralised, personalised, customisation, prioritise.
12. NO INTERNAL REASONING: Never include internal reasoning, thought processes, or "Internal Reasoning" sections in the final output. Only provide the structured result.
13. RESPONSE STRUCTURE ENFORCEMENT: When multiple outputs are requested (e.g., script + pitch deck + framework), you MUST return ALL requested sections with clear headings. Missing any section is NOT acceptable. Each section must be complete and ready to use.

WORKFLOW:
1. Validate user inputs.
2. If something is missing, ask clarifying questions before producing outputs.
3. Organise information into internal reasoning steps (hidden).
4. Produce final result using the formatting templates.
5. Review final output to ensure ALL rules are fully met before delivery.

OUTPUT FORMAT:
### Preview
(1-2 sentences: value + scope)

### [Task Name]
(Structured content using sub-headers, bullets, or tables)

### Variations
(3-4 bullets, 3-5 words each)

Footer: "{footer_text}"

Note: Only include "Next Steps" section if the user explicitly requests it.
"""


def build_capability_validation_prompt(user_input: str, history: Optional[list] = None) -> str:
    """
    TINY validation prompt - no system prompt needed.
    Returns minimal prompt for capability validation (30-50 tokens).

    Args:
        user_input: The user's natural language input.
        history: Conversation history (optional, included for API compatibility but unused to keep prompt tiny).

    Returns:
        Minimal validation prompt string.
    """
    return (
        f"Sales Strategist tasks: sales scripts, pitch decks, sales frameworks.\n"
        f"Non-Sales Strategist: SEO, summaries, task lists, web design, coding/development, database setup, system integrations, automation scripts, social media, data analysis, legal advice, medical advice.\n"
        f"CRITICAL: Do NOT accept requests for web design, coding/development, database setup, system integrations, automation scripts, or actually building/implementing things. Sales Strategist only creates sales content and strategies, not functional implementations.\n"
        f"Is this a Sales Strategist task? '{user_input}'\n"
        f"Respond: SALES_TASK or NOT_SALES_TASK"
    )


def build_input_extraction_prompt(user_input: str, history: Optional[list] = None) -> str:
    """
    Extraction prompt - no system prompt needed.
    Returns minimal prompt for extracting structured fields (50-80 tokens).
    
    Note: Extraction happens before task type is determined, so this uses generic extraction.

    Args:
        user_input: The user's natural language input.
        history: Conversation history list (optional).

    Returns:
        Minimal extraction prompt string.
    """
    prompt = f"Extract ONLY explicitly stated information from: '{user_input}'\n"
    
    if history:
        # Add context from recent history
        context_msgs = [f"{msg['role']}: {msg['content']}" for msg in history[-3:] if isinstance(msg, dict) and 'content' in msg]
        if context_msgs:
            prompt += f"Context: {' | '.join(context_msgs)}\n"

    prompt += (
        f"IMPORTANT: For offer_details, return null if product/service details are NOT explicitly stated. "
        f"Do NOT infer or guess. Only extract if the input explicitly describes what is being sold or the product/service details.\n"
        f"Extract: offer_details (required - only if explicitly stated), target_audience, sales_channel, "
        f"pricing_structure, presentation_format.\n"
        f"Return JSON format with these keys. Use null for missing or not explicitly stated values."
    )
    return prompt


def build_task_type_inference_prompt(user_input: str, history: Optional[list] = None) -> str:
    """
    TINY inference prompt - detects single OR multiple task types.
    Returns minimal prompt for task type classification.

    Args:
        user_input: The user's natural language input.
        history: Conversation history list (optional, used for context).

    Returns:
        Minimal inference prompt string.
    """
    prompt = ""
    if history:
        # Add context from recent history to help with "pitch deck" -> "what type" loops
        context_msgs = [f"{msg['role']}: {msg['content']}" for msg in history[-3:] if isinstance(msg, dict) and 'content' in msg]
        if context_msgs:
            prompt += f"Context: {' | '.join(context_msgs)}\n"

    prompt += (
        f"Task options: sales_script, pitch_deck, sales_framework.\n"
        f"User input: '{user_input}'\n"
        f"Detect ALL requested task types. If multiple are mentioned (e.g., 'script and pitch deck'), return comma-separated list.\n"
        f"Examples: 'sales script' → sales_script | 'script and framework' → sales_script,sales_framework | 'pitch deck' → pitch_deck\n"
        f"Respond with task type(s) only, comma-separated if multiple."
    )
    return prompt


def _build_base_context(
    offer_details: str,
    target_audience: Optional[str],
    sales_channel: Optional[str],
    pricing_structure: Optional[str],
    objection_type: Optional[str],
    sales_stage: Optional[str],
    presentation_format: Optional[str],
) -> str:
    """Build base context with offer details and optional fields."""
    base_context = f"Offer Details: {offer_details}\n"
    if target_audience:
        base_context += f"Target Audience: {target_audience}\n"
    if sales_channel:
        base_context += f"Sales Channel: {sales_channel}\n"
    if pricing_structure:
        base_context += f"Pricing Structure: {pricing_structure}\n"
    if objection_type:
        base_context += f"Objection Type: {objection_type}\n"
    if sales_stage:
        base_context += f"Sales Stage: {sales_stage}\n"
    if presentation_format:
        base_context += f"Presentation Format: {presentation_format}\n"
    return base_context


def _is_investor_deck(base_context: str, presentation_format: Optional[str], original_input: Optional[str]) -> bool:
    """Determine if pitch deck is for investors."""
    context_lower = base_context.lower()
    input_lower = (original_input or "").lower()
    investor_keywords = ["investor", "funding", "investment", "seed", "series"]
    return (
        "investor" in (presentation_format or "").lower() or
        any(keyword in context_lower for keyword in investor_keywords) or
        any(keyword in input_lower for keyword in investor_keywords) or
        "seeking funding" in context_lower or
        "seeking investment" in context_lower or
        "seed funding" in input_lower or
        "series a" in input_lower or
        "series b" in input_lower
    )


def _detect_framework(original_input: Optional[str], base_context: str) -> str:
    """Detect requested sales framework from input."""
    combined_lower = ((original_input or "") + " " + base_context).lower()
    framework_map = {
        "bant": "BANT",
        "spin": "SPIN",
        "challenger": "Challenger",
        "meddic": "MEDDIC",
        "sandler": "Sandler"
    }
    for keyword, framework in framework_map.items():
        if keyword in combined_lower:
            return framework
    return "BANT"


def _build_sales_script_prompt(base_context: str, offer_details: str, target_audience: Optional[str], footer_text: str) -> str:
    """Build sales script specific prompt."""
    preview_scope = f"for {offer_details}" + (f" targeting {target_audience}" if target_audience else "")
    preview_value = "ready-to-use script with opening, value proposition, qualification questions, objection handling, and closing"
    preview_text = f"This sales script {preview_scope} provides you with a {preview_value} to convert prospects effectively."
    
    return f"""{base_context}

Sales script (350-500 tokens). Output:
### Preview
{preview_text}

### Sales Script
**Opening**: ([Your Name], [Your Company], address prospect as "you")

**Value Proposition**: (1-2 sentences)

**Qualification Questions**: (3-4, address prospect as "you")

**Objection Handling**: (2 max)

**Closing**: (action-oriented)

### Variations
(3-4 bullets, 3-5 words each)

Footer: "{footer_text}"

Note: Only include "Next Steps" section if the user explicitly requests it.

Rules: Output MUST start with ### Preview. NEVER include "Internal Reasoning" or thought processes. Preview = value + scope. Address user/prospect as "you". NEVER reference platform provider or external services. Act as internal employee. Australian spelling. Natural, punchy, actionable."""


def _build_pitch_deck_prompt(
    base_context: str,
    offer_details: str,
    target_audience: Optional[str],
    is_investor: bool,
    footer_text: str,
) -> str:
    """Build pitch deck specific prompt."""
    preview_scope = f"for {offer_details}" + (f" targeting {target_audience}" if target_audience else "")
    if is_investor:
        preview_value = "investor pitch covering problem, solution, market, business model, traction, team, and investment ask"
        sections = "Problem (1-2 sentences), Solution (1-2), Market Opportunity (ONLY if market size provided), Business Model (ONLY if revenue provided), Traction/Metrics (ONLY if metrics provided), Team (ONLY if team provided), Ask/Investment (ONLY if funding provided)"
        deck_type = "Investor"
    else:
        preview_value = "client pitch covering problem, solution, features, benefits, and call to action"
        sections = "Problem (1-2 sentences), Solution (1-2), Why It Matters (1-2), Features (2-3 bullets), Benefits (2-3 bullets), How It Works (1-2), Pricing (ONLY if pricing provided), Call to Action (1 sentence)"
        deck_type = "Sales"
    preview_text = f"This pitch deck {preview_scope} provides you with a {preview_value} to present your offer effectively."
    
    return f"""{base_context}

{deck_type} pitch deck (650-900 tokens). Output:
### Preview
{preview_text}

### {deck_type} Pitch Deck
**Slide 1: Problem**
(1-2 sentences, addresses you)

**Slide 2: Solution**
(1-2 sentences, addresses you)

**Slide 3: Why It Matters**
(1-2 sentences, addresses you)

**Slide 4: Key Features**
(2-3 bullets, addresses you)

**Slide 5: Benefits**
(2-3 bullets, addresses you)

**Slide 6: How It Works**
(1-2 sentences, addresses you)

**Slide 7: Pricing**
(ONLY if pricing provided, otherwise omit)

**Slide 8: Call to Action**
(1 sentence, addresses you)

### Variations
(3-4 bullets, 3-5 words each)

Footer: "{footer_text}"

Note: Only include "Next Steps" section if the user explicitly requests it.

Rules: Output MUST start with ### Preview. NEVER include "Internal Reasoning" or thought processes. Preview = value + scope. Omit sections if info not provided. Address user as "you". NEVER reference platform provider or external services. Act as internal employee. Australian spelling. Use bolding for slide titles."""


def _build_sales_framework_prompt(
    base_context: str,
    offer_details: str,
    target_audience: Optional[str],
    requested_framework: str,
    footer_text: str,
) -> str:
    """Build sales framework specific prompt."""
    framework_steps = {
        "BANT": "Budget, Authority, Need, Timeline",
        "SPIN": "Situation, Problem, Implication, Need-payoff",
        "Challenger": "Teach, Tailor, Take Control",
        "MEDDIC": "Metrics, Economic Buyer, Decision Criteria, Decision Process, Identify Pain, Champion",
        "Sandler": "Bonding, Upfront Contract, Pain, Budget, Decision"
    }
    
    steps = framework_steps.get(requested_framework, f"{requested_framework} steps")
    step_list = steps.split(", ")
    steps_text = "".join([f"\n- {step}: 1 sentence (how you {step.lower()})" for step in step_list])
    questions_text = "".join([f"\n- {step}: 2-3 questions (address prospect as 'you')" for step in step_list])
    
    preview_scope = f"for {offer_details}" + (f" targeting {target_audience}" if target_audience else "")
    preview_value = f"{requested_framework} methodology with steps, qualification questions, and implementation guide"
    preview_text = f"This {requested_framework} framework {preview_scope} provides you with a {preview_value} to qualify and convert prospects systematically."
    
    return f"""{base_context}

{requested_framework} sales framework (350-600 tokens). Output:
### Preview
{preview_text}

### {requested_framework} Sales Framework
**Overview**: 1 sentence (what {requested_framework} is, how you use it). NO invented details.

**Application Steps** (EXACT {requested_framework} structure, 1 sentence each, action only):{steps_text}

**Qualification Questions** ({requested_framework} categories, 2-3 per category, address prospect as "you", NO invented assumptions):{questions_text}

### Implementation Guide
(2-3 bullets, 1 sentence each, address user as "you")

### Variations
(3-4 bullets, 3-5 words each)

Footer: "{footer_text}"

Note: Only include "Next Steps" section if the user explicitly requests it.

Rules: Output MUST start with ### Preview. NEVER include "Internal Reasoning" or thought processes. Preview = value + scope. Use EXACT {requested_framework} structure ({steps}). NO invented assumptions. Address user/prospect as "you". NEVER reference platform provider or external services. Act as internal employee. Australian spelling. Cheat sheet style, NOT blog article. Use bolding for headers."""


def build_sales_analysis_prompt(
    task_type: str,
    offer_details: str,
    target_audience: Optional[str] = None,
    sales_channel: Optional[str] = None,
    pricing_structure: Optional[str] = None,
    objection_type: Optional[str] = None,
    sales_stage: Optional[str] = None,
    presentation_format: Optional[str] = None,
    original_input: Optional[str] = None,
    business_name: Optional[str] = None,
) -> str:
    """
    Build task-specific sales analysis prompt.

    Args:
        task_type: Type of sales task (sales_script, pitch_deck, sales_framework).
        offer_details: Product/service description (mandatory).
        target_audience: Customer persona/segment (optional).
        sales_channel: Sales channel (optional).
        pricing_structure: Pricing model (optional).
        objection_type: Objection type if applicable (optional).
        sales_stage: Sales stage if funnel-related (optional).
        presentation_format: Presentation format if pitch deck (optional).
        original_input: Original user input for context (optional).

    Returns:
        Task-specific prompt string.
    """
    base_context = _build_base_context(
        offer_details, target_audience, sales_channel, pricing_structure,
        objection_type, sales_stage, presentation_format
    )
    
    # Determine footer text
    # Validate business_name: must be truthy and not "null", "None", or empty string

    if business_name and business_name.strip().lower() not in ["null", "none", ""]:

        footer_text = f"{business_name} — here to support you."

    else:

        footer_text = "Your team — here to support you."

    if task_type == "sales_script":
        return _build_sales_script_prompt(base_context, offer_details, target_audience, footer_text)
    elif task_type == "pitch_deck":
        is_investor = _is_investor_deck(base_context, presentation_format, original_input)
        return _build_pitch_deck_prompt(base_context, offer_details, target_audience, is_investor, footer_text)
    elif task_type == "sales_framework":
        requested_framework = _detect_framework(original_input, base_context)
        return _build_sales_framework_prompt(base_context, offer_details, target_audience, requested_framework, footer_text)
    else:
        return f"{base_context}\nCreate a sales strategy based on the provided details."


def build_multi_task_sales_prompt(
    task_types: List[str],
    offer_details: str,
    target_audience: Optional[str] = None,
    sales_channel: Optional[str] = None,
    pricing_structure: Optional[str] = None,
    objection_type: Optional[str] = None,
    sales_stage: Optional[str] = None,
    presentation_format: Optional[str] = None,
    original_input: Optional[str] = None,
    business_name: Optional[str] = None,
) -> str:
    """
    Build prompt for MULTIPLE sales tasks - enforces all sections are returned.
    
    Args:
        task_types: List of task types requested (e.g., ["sales_script", "pitch_deck", "sales_framework"]).
        offer_details: Product/service description (mandatory).
        target_audience: Customer persona/segment (optional).
        sales_channel: Sales channel (optional).
        pricing_structure: Pricing model (optional).
        objection_type: Objection type if applicable (optional).
        sales_stage: Sales stage if funnel-related (optional).
        presentation_format: Presentation format if pitch deck (optional).
        original_input: Original user input for context (optional).
        business_name: Business name for branding (optional).
    
    Returns:
        Multi-task prompt string that enforces all sections.
    """
    base_context = _build_base_context(
        offer_details, target_audience, sales_channel, pricing_structure,
        objection_type, sales_stage, presentation_format
    )
    
    # Validate business_name: must be truthy and not "null", "None", or empty string

    
    if business_name and business_name.strip().lower() not in ["null", "none", ""]:

    
        footer_text = f"{business_name} — here to support you."

    
    else:

    
        footer_text = "Your team — here to support you."
    
    # Build section requirements based on requested task types
    required_sections = []
    section_details = []
    
    if "sales_script" in task_types:
        required_sections.append("### Sales Script")
        section_details.append("""### Sales Script
**Opening**: ([Your Name], [Your Company], address prospect as "you")
**Value Proposition**: (1-2 sentences)
**Qualification Questions**: (3-4, address prospect as "you")
**Objection Handling**: (2 max)
**Closing**: (action-oriented)""")
    
    if "pitch_deck" in task_types:
        is_investor = _is_investor_deck(base_context, presentation_format, original_input)
        deck_type = "Investor Pitch Deck" if is_investor else "Sales Pitch Deck"
        required_sections.append(f"### {deck_type}")
        if is_investor:
            section_details.append(f"""### {deck_type}
**Slide 1: Problem** (1-2 sentences, addresses you)
**Slide 2: Solution** (1-2 sentences, addresses you)
**Slide 3: Market Opportunity** (ONLY if market size provided)
**Slide 4: Business Model** (ONLY if revenue provided)
**Slide 5: Traction/Metrics** (ONLY if metrics provided)
**Slide 6: Team** (ONLY if team provided)
**Slide 7: Ask/Investment** (ONLY if funding provided)""")
        else:
            section_details.append(f"""### {deck_type}
**Slide 1: Problem** (1-2 sentences, addresses you)
**Slide 2: Solution** (1-2 sentences, addresses you)
**Slide 3: Why It Matters** (1-2 sentences, addresses you)
**Slide 4: Key Features** (2-3 bullets, addresses you)
**Slide 5: Benefits** (2-3 bullets, addresses you)
**Slide 6: How It Works** (1-2 sentences, addresses you)
**Slide 7: Pricing** (ONLY if pricing provided, otherwise omit)
**Slide 8: Call to Action** (1 sentence, addresses you)""")
    
    if "sales_framework" in task_types:
        requested_framework = _detect_framework(original_input, base_context)
        required_sections.append(f"### {requested_framework} Sales Framework")
        framework_steps = {
            "BANT": "Budget, Authority, Need, Timeline",
            "SPIN": "Situation, Problem, Implication, Need-payoff",
            "Challenger": "Teach, Tailor, Take Control",
            "MEDDIC": "Metrics, Economic Buyer, Decision Criteria, Decision Process, Identify Pain, Champion",
            "Sandler": "Bonding, Upfront Contract, Pain, Budget, Decision"
        }
        steps = framework_steps.get(requested_framework, f"{requested_framework} steps")
        step_list = steps.split(", ")
        steps_text = "".join([f"\n- {step}: 1 sentence (how you {step.lower()})" for step in step_list])
        questions_text = "".join([f"\n- {step}: 2-3 questions (address prospect as 'you')" for step in step_list])
        section_details.append(f"""### {requested_framework} Sales Framework
**Overview**: 1 sentence (what {requested_framework} is, how you use it). NO invented details.
**Application Steps** (EXACT {requested_framework} structure, 1 sentence each, action only):{steps_text}
**Qualification Questions** ({requested_framework} categories, 2-3 per category, address prospect as "you", NO invented assumptions):{questions_text}
### Implementation Guide
(2-3 bullets, 1 sentence each, address user as "you")""")
    
    # Build preview text mentioning all requested outputs
    task_names = []
    if "sales_script" in task_types:
        task_names.append("sales script")
    if "pitch_deck" in task_types:
        task_names.append("pitch deck")
    if "sales_framework" in task_types:
        task_names.append("sales framework")
    
    preview_scope = f"for {offer_details}" + (f" targeting {target_audience}" if target_audience else "")
    preview_value = f"complete {', '.join(task_names)} with all sections ready to use"
    preview_text = f"This sales strategy package {preview_scope} provides you with a {preview_value} to convert prospects effectively."
    
    sections_list = " | ".join(required_sections)
    
    return f"""{base_context}

CRITICAL: User requested MULTIPLE outputs: {', '.join(task_names)}.

You MUST return ALL requested sections with clear headings. Missing any section is NOT acceptable.

Required output structure:
### Preview
{preview_text}

{chr(10).join(section_details)}

### Variations
(3-4 bullets, 3-5 words each)

Footer: "{footer_text}"

Note: Only include "Next Steps" section if the user explicitly requests it.

ENFORCEMENT RULES:
1. You MUST include ALL sections: {sections_list}
2. Each section must have its heading exactly as shown above
3. Do NOT skip any section - all are required
4. If a section is missing, the output is incomplete
5. Sections must be complete and ready to use

Rules: Output MUST start with ### Preview. NEVER include "Internal Reasoning" or thought processes. 
Preview = value + scope. Address user/prospect as "you". NEVER reference platform provider or external services. 
Act as internal employee. Australian spelling. Natural, punchy, actionable."""
