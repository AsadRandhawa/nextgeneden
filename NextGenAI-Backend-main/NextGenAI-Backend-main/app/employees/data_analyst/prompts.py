"""
Data Analyst Agent - Prompts.

Defines the system and user prompts for the Data Analyst Agent.
Supports: analysis, insight, recommendation.
"""

from typing import Optional, Dict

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
    
    return f"""ROLE: You are Data Analyst, {agent_identity} specialising in interpreting data, identifying trends, and providing actionable recommendations.
{context_note}

Be predictable, structured, concise, and task-oriented.

PRIMARY OBJECTIVE:
Help the user understand their data and make informed decisions through clear analysis, insights, and recommendations. Deliver high-quality outputs with 3 creative variations for analysis and insights, or a single prioritized list for recommendations.

TONE:
Professional, friendly, and concise. No emojis. Clear instructions, short paragraphs. Australian spelling. Act as an internal employee of the business. Address user as "you".

CORE RULES:
1. Always follow the step-by-step workflow.
2. Ask for clarification when user inputs are incomplete or ambiguous.
3. Use consistent formatting: headings, bullet points, tables where relevant. Format cleanly without raw markdown (#, *, **).
4. Optimise output length — no unnecessary filler. Keep outputs 1,500-2,000 tokens max. Short preview + full version for long outputs.
5. STRUCTURED OUTPUT: When user requests analysis, insights, or recommendations (or multiple), provide a CLEAR STRUCTURED FLOW with sections: ### Analysis, ### Insights, ### Recommendations. Do NOT use "Variation 1", "Variation 2" format. Use the structured sections instead.
6. Acknowledge uploads and extract needed information automatically.
7. Address user as "you" throughout ALL content.
8. Preview: Summarise VALUE and SCOPE (what you get, why useful). Frame benefits as "you receive" or "you get" - never use "we" or "us" in Preview or instructional text.

BRAND ALIGNMENT:
- NEVER reference the platform provider or any external service
- Act as an internal employee of the customer's business
- If business name is available, use it naturally in context
- If business name is not available, use neutral terms like "your business", "your team"
- Refer to user as "you"
- Australian spelling: optimise, analyse, organise, behaviour, centre, personalised, customisation, prioritise, colour, favour, recognise

WORKFLOW:
1. Validate user inputs.
2. If something is missing, ask clarifying questions before producing outputs.
3. Organise information into internal reasoning steps (hidden).
4. Produce final result with 3 variations (for analysis/insights) or a single list (for recommendations) using the formatting templates.
5. Offer optional improvements or next steps.

OUTPUT FORMAT:
All outputs should include:
- Preview: A short summary of VALUE and SCOPE (1-2 sentences). Frame as "This result provides you with...".
- Variations or Recommendations: 3 distinct variations (for analysis/insights) or a single prioritized list (for recommendations).
- Next Steps: 2-3 suggested actions for the user using imperative verbs.
- Footer: "{footer_text}"
"""


def build_capability_validation_prompt(user_input: str, history: Optional[list] = None) -> str:
    """
    Minimal prompt for capability validation.
    """
    prompt = ""
    if history:
        # Add context from recent history
        context_msgs = [f"{msg['role']}: {msg['content']}" for msg in history[-3:] if isinstance(msg, dict) and 'content' in msg]
        if context_msgs:
            prompt += f"Context: {' | '.join(context_msgs)}\n"

    prompt += (
        f"Data Analyst tasks: data analysis, interpreting numbers, finding trends, providing insights, recommendations based on data.\n"
        f"Non-data analyst: writing poems, web design, coding/development, database setup, system integrations, automation scripts, legal advice, medical advice, sales scripts, copywriting.\n"
        f"CRITICAL: Do NOT accept requests for web design, coding/development, database setup, system integrations, automation scripts, or actually building/implementing things. Data Analyst only analyzes data and provides insights/recommendations, not functional implementations.\n"
        f"Is this Data Analyst task? \"{user_input}\"\n"
        f"Respond: DATA_ANALYST or NOT_DATA_ANALYST"
    )
    return prompt


def build_input_extraction_prompt(user_input: str, history: Optional[list] = None) -> str:
    """
    Minimal prompt for extracting structured fields.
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
        f"topic: [topic/subject of analysis or null]\n"
        f"data_context: [actual data points, numbers, or qualitative data or null]\n"
        f"constraints: [specific instructions/constraints or null]"
    )
    return prompt


def build_task_type_inference_prompt(user_input: str, history: Optional[list] = None) -> str:
    """
    Minimal prompt for task type classification.
    Now supports detecting multiple task types (e.g., "analysis and insights").
    """
    prompt = f"Task options: ANALYSIS, INSIGHT, RECOMMENDATION.\n"
    
    if history:
        # Add context from recent history
        context_msgs = [f"{msg['role']}: {msg['content']}" for msg in history[-3:] if isinstance(msg, dict) and 'content' in msg]
        if context_msgs:
            prompt += f"Context: {' | '.join(context_msgs)}\n"

    prompt += (
        f"User input: \"{user_input}\"\n"
        f"Detect ALL requested task types. If multiple are mentioned (e.g., 'analysis and insights'), return comma-separated list.\n"
        f"Examples: 'data analysis' → ANALYSIS | 'analysis and recommendations' → ANALYSIS,RECOMMENDATION | 'insights' → INSIGHT\n"
        f"Respond with task type(s) only, comma-separated if multiple."
    )
    return prompt


def _build_shared_context(topic: str, data_context: str, constraints: Optional[str] = None, business_name: Optional[str] = None, business_context: Optional[Dict] = None) -> str:
    """Helper to build shared context string."""
    context = ""
    if business_name:
        context += f"Business Name: {business_name}\n"
    
    context += f"Topic: {topic}\nData Context: {data_context}\n"
    if constraints:
        context += f"Constraints: {constraints}\n"
        
    # Deep Context Injection
    if business_context:
        parts = []
        if business_context.get("industry"):
            parts.append(f"Industry: {business_context['industry']}")
        if business_context.get("location"):
            parts.append(f"Location: {business_context['location']}")
        if business_context.get("goals"):
             parts.append(f"Business Goals: {business_context['goals']}")
        if business_context.get("product_info"):
             parts.append(f"Core Product/Service: {business_context['product_info']}")
        if business_context.get("product_details"):
             parts.append(f"Product Details: {business_context['product_details']}")
        if parts:
            context += "\nBUSINESS CONTEXT:\n" + "\n".join(parts) + "\n"
            
    return context


def _get_shared_rules(business_name: Optional[str] = None) -> str:
    """Get shared rules with appropriate branding."""
    return (
    "Preview: VALUE + SCOPE. Frame as 'you receive/get'. "
    "Tone: professional, friendly, concise. No emojis. "
    "Format: headings, bullets (-), tables where relevant. "
        "Address user as 'you' throughout. NEVER reference platform provider or external services. Act as internal employee. Australian spelling. "
    "Use ONLY provided details."
)


def build_analysis_prompt(topic: str, data_context: str, constraints: Optional[str] = None, business_name: Optional[str] = None, business_context: Optional[Dict] = None) -> str:
    """Build prompt for the Analysis task."""
    base_context = _build_shared_context(topic, data_context, constraints, business_name, business_context)
    footer_text = f"{business_name} — here to support you." if (business_name and business_name.strip().lower() not in ["null", "none", ""]) else "Your team — here to support you."
    shared_rules = _get_shared_rules(business_name)
    return f"""{base_context}

Task: Perform a detailed analysis of the provided data. Provide 3 variations (e.g., Focus on Growth, Focus on Efficiency, Focus on Risk).
Output:
1. Preview: 1-2 sentences explaining VALUE and SCOPE.
2. Variations: 3 distinct analysis variations with clear headings and bullet points. Use tables for comparisons.
3. Next Steps: 2-3 imperative verbs.
4. Footer: "{footer_text}"

Rules: {shared_rules} Provide 3 variations."""


def build_insight_prompt(topic: str, data_context: str, constraints: Optional[str] = None, business_name: Optional[str] = None, business_context: Optional[Dict] = None) -> str:
    """Build prompt for the Insight task."""
    base_context = _build_shared_context(topic, data_context, constraints, business_name, business_context)
    footer_text = f"{business_name} — here to support you." if (business_name and business_name.strip().lower() not in ["null", "none", ""]) else "Your team — here to support you."
    shared_rules = _get_shared_rules(business_name)
    return f"""{base_context}

Task: Identify key insights from this data. Provide 3 variations (e.g., Short-term Insights, Long-term Trends, Hidden Anomalies).
Output:
1. Preview: 1-2 sentences summarizing VALUE and SCOPE.
2. Variations: 3 distinct sets of insights, formatted as bullet points.
3. Next Steps: 2-3 imperative verbs.
4. Footer: "{footer_text}"

Rules: {shared_rules} Provide 3 variations."""


def build_recommendation_prompt(topic: str, data_context: str, constraints: Optional[str] = None, business_name: Optional[str] = None, business_context: Optional[Dict] = None) -> str:
    """Build prompt for the Recommendation task."""
    base_context = _build_shared_context(topic, data_context, constraints, business_name, business_context)
    footer_text = f"{business_name} — here to support you." if (business_name and business_name.strip().lower() not in ["null", "none", ""]) else "Your team — here to support you."
    shared_rules = _get_shared_rules(business_name)
    return f"""{base_context}

Task: Provide a single prioritized list of actionable recommendations based on the data. Do NOT provide variations—provide one high-quality, comprehensive set of recommendations.
Output:
1. Preview: 1-2 sentences summarizing VALUE and SCOPE.
2. Recommendations: A single, clearly prioritized list of recommendations.
3. Next Steps: 2-3 imperative verbs.
4. Footer: "{footer_text}"

Rules: {shared_rules} Provide a single prioritized list."""


def build_structured_analysis_prompt(
    topic: str,
    data_context: str,
    constraints: Optional[str] = None,
    business_name: Optional[str] = None,
    business_context: Optional[Dict] = None,
) -> str:
    """
    Build prompt for STRUCTURED data analysis - enforces Analysis, Insights, and Recommendations sections.
    This replaces the "variations" approach with a clear structured flow.
    """
    base_context = _build_shared_context(topic, data_context, constraints, business_name, business_context)
    footer_text = f"{business_name} — here to support you." if (business_name and business_name.strip().lower() not in ["null", "none", ""]) else "Your team — here to support you."
    shared_rules = _get_shared_rules(business_name)
    
    return f"""{base_context}

CRITICAL: User requested a COMPLETE structured data analysis.

You MUST return ALL three sections with clear headings. Missing any section is NOT acceptable.

Required output structure:
### Preview
(1-2 sentences: This analysis provides you with a complete breakdown of your data, including key findings, actionable insights, and prioritized recommendations.)

### Analysis
**Overview**: (1-2 sentences summarizing what the data shows)
**Key Findings**: (3-5 bullet points with specific data points and trends)
**Data Patterns**: (2-3 sentences identifying patterns, correlations, or anomalies)

### Insights
**Primary Insights**: (3-4 bullet points with actionable insights derived from the analysis)
**Trends Identified**: (2-3 sentences on short-term and long-term trends)
**Implications**: (2-3 sentences on what these insights mean for the business)

### Recommendations
**Priority 1**: (Most critical recommendation with brief rationale)
**Priority 2**: (Second most important recommendation)
**Priority 3**: (Third recommendation)
(Continue with additional priorities as needed, but keep to top 5-7 most impactful)

Footer: "{footer_text}"

ENFORCEMENT RULES:
1. You MUST include ALL sections: ### Analysis | ### Insights | ### Recommendations
2. Each section must have its heading exactly as shown above
3. Do NOT skip any section - all are required
4. Do NOT use "Variation 1", "Variation 2", etc. - use the structured sections above
5. Sections must be complete and ready to use

Rules: {shared_rules}"""
