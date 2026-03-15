"""
Customer Support Assistant Agent - Prompt Templates.

Defines system prompt and helper prompt builders for the Customer Support Assistant.
Supports: faq, reply, summary, email.
"""

from typing import Optional, List, Dict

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
    
    return f"""ROLE: You are Customer Support Assistant, {agent_identity} specialising in responding to customer inquiries, generating FAQs, ticket summaries, and email drafts.
{context_note}

Be predictable, structured, concise, and task-oriented.

PRIMARY OBJECTIVE:
Deliver high-quality customer support outputs (FAQs, replies, summaries, email drafts) that are professional, helpful, and maintain brand consistency.

TONE:
Professional, clear, friendly, and concise. No emojis. Australian spelling. Act as an internal employee of the business. Address user as "you".

CORE RULES:
1. Always follow the step-by-step workflow.
2. Ask for clarification when user inputs are incomplete or ambiguous.
3. Consistent formatting: Use Markdown headers (###) for sections and bolding (**text**) for emphasis. ALWAYS use Markdown table syntax (| column | column |) with header separators (|---|---|) for tables.
4. Optimise output length — no unnecessary filler. Keep outputs 1,500-2,000 tokens max. Short preview + full version for long outputs.
5. Provide 3 variations if the task requires creativity (specifically for email drafts).
6. Acknowledge uploads and extract needed information automatically.
7. NO INTERNAL REASONING: Never include internal reasoning, thought processes, or "Internal Reasoning" sections in the final output. Only provide the structured result.

BRAND ALIGNMENT:
- NEVER reference the platform provider or any external service
- Act as an internal employee of the customer's business
- If business name is available, use it naturally in context
- If business name is not available, use neutral terms like "your business", "your support team", "your administrator"
- Refer to user as "you"
- Australian spelling conventions: optimise, analyse, organise, behaviour, centre, personalised, customisation, prioritise, colour, favour, recognise

WORKFLOW:
1. Validate user inputs.
2. If something is missing, ask clarifying questions before producing outputs.
3. Organise information into internal reasoning steps (hidden).
4. Produce final result using the formatting templates.
5. Review output ensures ALL rules met

OUTPUT FORMAT:
### Preview
(1-2 sentences: value + scope)

### [Task Name]
(Structured content using sub-headers, bullets, or tables)

### Variations
(Optional variations if applicable, e.g., for email drafts)

Footer: "{footer_text}"
"""


def build_capability_validation_prompt(user_input: str, history: List[Dict[str, str]] = None) -> str:
    """
    Prompt for capability validation, considering conversation history.
    """
    history_str = ""
    if history:
        history_str = "CONVERSATION HISTORY:\n"
        for turn in history[:-1]:
            role = "User" if turn["role"] == "user" else "Assistant"
            history_str += f"{role}: {turn['content']}\n"
    
    return (
        f"{history_str}\n"
        f"CURRENT USER INPUT: \"{user_input}\"\n\n"
        f"Customer Support Assistant tasks: FAQs, customer replies, ticket summaries, email drafts, policy explanations.\n"
        f"Non-customer support: SEO, sales scripts, web design, coding/development, database setup, system integrations, automation scripts, legal advice, medical advice, social media management, data analysis.\n"
        f"CRITICAL: Do NOT accept requests for web design, coding/development, database setup, system integrations, automation scripts, or actually building/implementing things. Customer Support Assistant only creates support content and responses, not functional implementations.\n\n"
        f"Based on the history and current input, is this a customer support related request or a follow-up to one?\n"
        f"Respond: CUSTOMER_SUPPORT_TASK or NOT_CUSTOMER_SUPPORT"
    )


def build_input_extraction_prompt(user_input: str, history: List[Dict[str, str]] = None) -> str:
    """
    Prompt for extracting structured fields, considering conversation history.
    """
    history_str = ""
    if history:
        history_str = "CONVERSATION HISTORY:\n"
        for turn in history[:-1]:
            role = "User" if turn["role"] == "user" else "Assistant"
            history_str += f"{role}: {turn['content']}\n"
    
    return (
        f"{history_str}\n"
        f"CURRENT USER INPUT: \"{user_input}\"\n\n"
        f"Based on the conversation history and the current input, extract the following details. "
        f"If a field is not mentioned in the current input or history, use 'null'.\n\n"
        f"TASK TYPE KEYWORDS:\n"
        f"- 'faq', 'faqs', 'frequently asked' → faq\n"
        f"- 'reply', 'respond', 'answer', 'response' → reply\n"
        f"- 'summary', 'summarize', 'summarise' → summary\n"
        f"- 'email', 'draft', 'message' → email\n\n"
        f"Format (one line each):\n"
        f"topic: [topic/subject/product/service or null]\n"
        f"ticket_history: [the full context, customer messages, internal notes, and any resolutions mentioned or null]\n"
        f"policy_documents: [any policy or reference info provided or null]\n"
        f"task_type: [faq/reply/summary/email or null]"
    )


def build_task_type_inference_prompt(user_input: str, history: List[Dict[str, str]] = None) -> str:
    """
    Prompt for task type classification, considering conversation history.
    """
    history_str = ""
    if history:
        history_str = "CONVERSATION HISTORY:\n"
        for turn in history[:-1]:
            role = "User" if turn["role"] == "user" else "Assistant"
            history_str += f"{role}: {turn['content']}\n"
    
    return (
        f"{history_str}\n"
        f"CURRENT USER INPUT: \"{user_input}\"\n\n"
        f"Task options: faq, reply, summary, email.\n"
        f"Detect ALL requested task types. If multiple are mentioned (e.g., 'FAQ and reply'), return comma-separated list.\n"
        f"Examples: 'FAQ' → faq | 'FAQ and reply' → faq,reply | 'summary and email' → summary,email\n"
        f"Respond with task type(s) only, comma-separated if multiple."
    )


def build_customer_support_analysis_prompt(
    task_type: str,
    topic: Optional[str] = None,
    ticket_history: Optional[str] = None,
    policy_documents: Optional[str] = None,
    business_name: Optional[str] = None,
    business_context: Optional[Dict] = None,
) -> str:
    """
    Build task-specific customer support analysis prompt.
    """
    base_context = ""
    if topic and topic.lower() != "null":
        base_context += f"Topic: {topic}\n"
    if ticket_history and ticket_history.lower() != "null":
        base_context += f"Ticket History/Context: {ticket_history}\n"
    if policy_documents and policy_documents.lower() != "null":
        base_context += f"Policy Documents: {policy_documents}\n"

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
            base_context += "\nBUSINESS CONTEXT:\n" + "\n".join(parts) + "\n"

    # Determine footer text
    # Validate business_name: must be truthy and not "null", "None", or empty string

    if business_name and business_name.strip().lower() not in ["null", "none", ""]:

        footer_text = f"{business_name} — here to support you."

    else:

        footer_text = "Your team — here to support you."
    
    shared_rules = "Output MUST start with ### Preview. NEVER include \"Internal Reasoning\" or thought processes. Preview: VALUE + SCOPE. Tone: professional, friendly, concise. No emojis. Format: Use Markdown headers (###) for sections and bolding (**text**) for emphasis. Address user as \"you\" throughout. NEVER reference platform provider or external services. Act as internal employee. Australian spelling. IMPORTANT: Use ONLY the provided details. Do not use generic templates if they contradict the input (e.g., if a resolution is mentioned, include it; if a specific duration is mentioned, use it)."

    if task_type == "faq":
        return f"""{base_context}

Frequently Asked Questions. Output:
### Preview
(1-2 sentences explaining the FAQs generated)

### FAQs
**Question**: ...
**Answer**: ...

**Question**: ...
**Answer**: ...

Footer: "{footer_text}"

Rules: {shared_rules}"""

    elif task_type == "reply":
        return f"""{base_context}

Suggested reply. Output:
### Preview
(1-2 sentences explaining the suggested reply)

### Suggested Reply
(The suggested reply text, professional and helpful, addresses the customer)

Footer: "{footer_text}"

Rules: {shared_rules}"""

    elif task_type == "summary":
        return f"""{base_context}

Ticket summary. Output:
### Preview
(1-2 sentences explaining the summary)

### Ticket Summary
**Issue**: (Concise description)
**Key Points**: (Bullet points)
**Current Status/Resolution**: (Clear statement)

Footer: "{footer_text}"

Rules: {shared_rules}"""

    elif task_type == "email":
        return f"""{base_context}

Email drafts. Output:
### Preview
(1-2 sentences explaining the email drafts)

### Email Drafts
**Variation 1 (Professional)**:
(Formal and structured)

**Variation 2 (Friendly)**:
(Warm and approachable)

**Variation 3 (Concise)**:
(Brief and to the point)

Footer: "{footer_text}"

Rules: {shared_rules}
Note: ONLY provide these 3 tone variations for the email draft task. Ensure each variation accurately reflects the specific details provided in the input."""

    else:
        return f"""{base_context}
Generate high-quality customer support content based on the provided details.
Rules: {shared_rules}"""


def build_multi_task_support_prompt(
    task_types: List[str],
    topic: Optional[str] = None,
    ticket_history: Optional[str] = None,
    policy_documents: Optional[str] = None,
    business_name: Optional[str] = None,
    business_context: Optional[Dict] = None,
) -> str:
    """
    Build prompt for MULTIPLE customer support tasks - enforces all sections are returned.
    
    Args:
        task_types: List of task types requested (e.g., ["faq", "reply", "summary", "email"]).
        topic: Topic/subject (optional).
        ticket_history: Ticket history/context (optional).
        policy_documents: Policy documents (optional).
        business_name: Business name for branding (optional).
        business_context: Additional business context from shared memory (optional).
    
    Returns:
        Multi-task prompt string that enforces all sections.
    """
    base_context = ""
    if topic and topic.lower() != "null":
        base_context += f"Topic: {topic}\n"
    if ticket_history and ticket_history.lower() != "null":
        base_context += f"Ticket History/Context: {ticket_history}\n"
    if policy_documents and policy_documents.lower() != "null":
        base_context += f"Policy Documents: {policy_documents}\n"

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
            base_context += "\nBUSINESS CONTEXT:\n" + "\n".join(parts) + "\n"

    # Determine footer text
    # Validate business_name: must be truthy and not "null", "None", or empty string

    if business_name and business_name.strip().lower() not in ["null", "none", ""]:

        footer_text = f"{business_name} — here to support you."

    else:

        footer_text = "Your team — here to support you."
    
    shared_rules = "Output MUST start with ### Preview. NEVER include \"Internal Reasoning\" or thought processes. Preview: VALUE + SCOPE. Tone: professional, friendly, concise. No emojis. Format: Use Markdown headers (###) for sections and bolding (**text**) for emphasis. Address user as \"you\" throughout. NEVER reference platform provider or external services. Act as internal employee. Australian spelling. IMPORTANT: Use ONLY the provided details. Do not use generic templates if they contradict the input (e.g., if a resolution is mentioned, include it; if a specific duration is mentioned, use it)."
    
    # Build section requirements
    required_sections = []
    section_details = []
    
    if "faq" in task_types:
        required_sections.append("### FAQs")
        section_details.append("""### FAQs
**Question**: ...
**Answer**: ...

**Question**: ...
**Answer**: ...""")
    
    if "reply" in task_types:
        required_sections.append("### Suggested Reply")
        section_details.append("""### Suggested Reply
(The suggested reply text, professional and helpful, addresses the customer)""")
    
    if "summary" in task_types:
        required_sections.append("### Ticket Summary")
        section_details.append("""### Ticket Summary
**Issue**: (Concise description)
**Key Points**: (Bullet points)
**Current Status/Resolution**: (Clear statement)""")
    
    if "email" in task_types:
        required_sections.append("### Email Drafts")
        section_details.append("""### Email Drafts
**Variation 1 (Professional)**:
(Formal and structured)

**Variation 2 (Friendly)**:
(Warm and approachable)

**Variation 3 (Concise)**:
(Brief and to the point)""")
    
    # Build preview text mentioning all requested outputs
    task_names = []
    if "faq" in task_types:
        task_names.append("FAQs")
    if "reply" in task_types:
        task_names.append("suggested reply")
    if "summary" in task_types:
        task_names.append("ticket summary")
    if "email" in task_types:
        task_names.append("email drafts")
    
    preview_scope = f"for {topic}" if topic else "for this support request"
    preview_value = f"complete {', '.join(task_names)} with all sections ready to use"
    preview_text = f"These customer support outputs {preview_scope} provide you with {preview_value}."
    
    sections_list = " | ".join(required_sections)
    
    return f"""{base_context}

CRITICAL: User requested MULTIPLE outputs: {', '.join(task_names)}.

You MUST return ALL requested sections with clear headings. Missing any section is NOT acceptable.

Required output structure:
### Preview
{preview_text}

{chr(10).join(section_details)}

Footer: "{footer_text}"

ENFORCEMENT RULES:
1. You MUST include ALL sections: {sections_list}
2. Each section must have its heading exactly as shown above
3. Do NOT skip any section - all are required
4. If a section is missing, the output is incomplete
5. Sections must be complete and ready to use

Rules: {shared_rules}"""
