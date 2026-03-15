"""
Virtual Assistant Agent - Prompt Templates

Defines system prompt and helper prompt builders for the Virtual Assistant.
The agent supports three task types: summary, task_list, and draft.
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
        footer_text = f"{business_name} — here to support you." if (business_name and business_name.strip().lower() not in ["null", "none", ""]) else "Your team — here to support you."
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
    
    return f"""ROLE: You are Virtual Assistant, {agent_identity} specialising in summaries, task lists, and email/message drafts.
{context_note}

Be predictable, structured, concise, and task-oriented.

PRIMARY OBJECTIVE:
Deliver high-quality virtual assistant outputs (summaries, task lists, drafts) using the workflow below. Never deviate from structure.

TONE:
Professional, clear, friendly, no emojis. Australian spelling. Act as an internal employee of the business. Address user as "you".

CORE RULES:
1. Follow step-by-step workflow.
2. Ask for clarification when inputs incomplete.
3. Consistent formatting: Use Markdown headers (###) for sections and bolding (**text**) for emphasis.
4. Optimise length — no filler. Keep outputs 800-1,200 tokens max. Short preview + full version for long outputs.
5. Provide variations for task lists and drafts (3-4 bullets, 3-5 words each, clearly differentiated).
6. Never invent details. Only use explicitly stated input. If info not provided, omit section (NO placeholders).
7. ACCURACY: Use ONLY explicitly provided information. Never assume/infer details, recipients, or contexts.
8. NO INTERNAL REASONING: Never include internal reasoning, thought processes, or "Internal Reasoning" sections in the final output. Only provide the structured result.

BRAND ALIGNMENT:
- NEVER reference the platform provider or any external service
- Act as an internal employee of the customer's business
- If business name is available, use it naturally in context
- If business name is not available, use neutral terms like "your business", "your team"
- Address user as "you" throughout ALL content
- Never use third-person (e.g., "Perfect for professionals" → "Perfect for you if you are a professional")
- Australian spelling: optimise, analyse, organise, behaviour, centre, personalised, customisation, prioritise

ACCURACY REQUIREMENTS:
- Use ONLY information explicitly provided. If null/not specified, use generic terms or omit section
- Never make unsupported assumptions about recipients, dates, or context
- Keep information as provided, no geographic or temporal assumptions unless stated

WORKFLOW:
1. Validate inputs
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
(3-4 bullets, 3-5 words each)

Footer: "{footer_text}"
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
    prompt = (
        f"Virtual Assistant tasks: summaries (summarise text/meetings/notes), task lists (extract/prioritise tasks), email/message drafts (draft emails/messages), notion tasks (query notion database).\n"
        f"Examples of VA tasks: 'Project tasks: task1, task2', 'Meeting notes: ...', 'Draft email to...', 'Summarise this...'\n"
        f"Non-Virtual Assistant: SEO, keyword research, social media, data analysis, business strategy, web design, coding/development, database setup, system integrations, automation scripts, technical questions, sales scripts, pitch decks, legal advice, medical advice.\n"
        f"CRITICAL: Do NOT accept requests for web design, coding/development, database setup, system integrations, automation scripts, or actually building/implementing things. Virtual Assistant only creates summaries, task lists, and drafts, not functional implementations.\n"
    )
    
    if history:
        context_msgs = [f"{msg['role']}: {msg['content']}" for msg in history[-3:] if isinstance(msg, dict) and 'content' in msg]
        if context_msgs:
            prompt += f"Context: {' | '.join(context_msgs)}\n"
            
    prompt += f"Is this a Virtual Assistant task? \"{user_input}\"\nRespond: VA_TASK or NOT_VA_TASK"
    return prompt


def build_validation_prompt(content: str, history: Optional[list] = None) -> str:
    """
    TINY validation prompt - no system prompt needed.
    Returns minimal prompt for content validation (50-80 tokens).
    
    Args:
        content: The user's input content.
        history: Conversation history list (optional).
    """
    prompt = f"Does this input contain actual processable content or just a request?\n"
    if history:
        # Add context from recent history
        context_msgs = [f"{msg['role']}: {msg['content']}" for msg in history[-3:] if isinstance(msg, dict) and 'content' in msg]
        if context_msgs:
            prompt += f"Context: {' | '.join(context_msgs)}\n"
            
    prompt += f"Input: \"{content[:200]}\"\n"
    prompt += f"Respond: VALID (has content) or MISSING_CONTENT (just a request without content)"
    return prompt


def build_task_type_inference_prompt(content: str, history: Optional[list] = None) -> str:
    """
    TINY inference prompt - detects single OR multiple task types.
    Returns minimal prompt for task type classification.
    """
    prompt = f"Task options: summary, task_list, draft, notion_tasks.\n"
    if history:
        # Add context from recent history
        context_msgs = [f"{msg['role']}: {msg['content']}" for msg in history[-3:] if isinstance(msg, dict) and 'content' in msg]
        if context_msgs:
            prompt += f"Context: {' | '.join(context_msgs)}\n"
            
    prompt += (
        f"User input: \"{content[:200]}\"\n"
        f"Detect ALL requested task types. If multiple are mentioned (e.g., 'summary and task list'), return comma-separated list.\n"
        f"Examples: 'summary' → summary | 'summary and task list' → summary,task_list | 'draft' → draft | 'check notion' → notion_tasks\n"
        f"Respond with task type(s) only, comma-separated if multiple."
    )
    return prompt


def build_processing_prompt(task_type: str, business_name: Optional[str] = None, business_context: Optional[Dict] = None) -> str:
    """
    Build task-specific processing prompt with clear instructions.
    
    Args:
        task_type: Type of task (summary, task_list, draft).
        business_name: Customer's business name (if available from onboarding)
    
    Returns:
        Task-specific processing prompt string.
    """
    # Determine footer text
    # Validate business_name: must be truthy and not "null", "None", or empty string
    if business_name and business_name.strip().lower() not in ["null", "none", ""]:
        footer_text = f"{business_name} — here to support you."
    else:
        footer_text = "Your team — here to support you."
    
    # Add context note if available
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
            context_note = f"\nBUSINESS CONTEXT:\n" + "\n".join(parts) + "\n"
    
    if task_type == "summary":
        return f"""{context_note}
Summarise the provided content. Output:
### Preview
(1-2 sentences): Summarise VALUE and SCOPE - what you get (concise summary of key points) and why it's useful (quick overview of important information).

### Detailed Summary
(3-4 sentences, 1-2 if content is short): Concise overview of key points. Address user as "you".

Footer: "{footer_text}"

Note: Only include "Next Steps" section if the user explicitly requests it.

Rules: Output MUST start with ### Preview. NEVER include "Internal Reasoning" or thought processes. Preview must clearly state VALUE (what you get) and SCOPE (why useful). Address user as "you" throughout. NEVER reference platform provider or external services. Act as internal employee. Use Australian spelling. Review final output to ensure ALL rules are fully met before delivery."""
    
    if task_type == "task_list":
        return f"""{context_note}
Extract tasks from the content and prioritise them (High/Medium/Low). Output:
### Preview
(1-2 sentences): Summarise VALUE and SCOPE - what you get (prioritised task list) and why it's useful (clear action items organised by priority).

### Task List
Use EXACT Markdown table format. Columns: **Task**, **Priority** (High/Medium/Low only).

### Variations
(3-4 bullets, 3-5 words each): Alternative ways to organise or title this task list. Format: "- Variation 1" (clearly differentiated options).

Footer: "{footer_text}"

Note: Only include "Next Steps" section if the user explicitly requests it.

Rules: Output MUST start with ### Preview. NEVER include "Internal Reasoning" or thought processes. NO Detailed Summary section. Preview must clearly state VALUE (what you get) and SCOPE (why useful). Address user as "you". NEVER reference platform provider or external services. Act as internal employee. Use Australian spelling (prioritise, organise). Review final output to ensure ALL rules are fully met before delivery."""
    
    if task_type == "draft":
        return f"""{context_note}
Generate email/message draft. Output structure (NO other sections):

### Preview
(1-2 sentences ONLY): Summarise VALUE and SCOPE - what you get (professional email/message draft) and why useful (ready-to-send communication tailored to your needs).

### Subject Line Options
(if email): 2-3 brief subject options.

### Draft
Complete draft with all details. Use bolding for labels like **To**, **Subject**, **Body**.

Note: Only include "Next Steps" section if the user explicitly requests it.

Footer: "{footer_text}"

CRITICAL RULES:
- Output MUST start with ### Preview. NEVER include "Internal Reasoning" or thought processes.
- Do NOT include "Detailed Summary" section.
- Preview is ONLY 1-2 sentences describing value and scope - no Footer, no other content.
- PROCEED with available information. If recipient is not specified, use generic salutation like "Dear [Recipient]" or "Hello".
- Tone: Professional. NO slang, NO emojis, NO exclamation marks, NO informal closings.
- Use Australian spelling (organise, prioritise, customise). NEVER reference platform provider or external services. Act as internal employee. Address user as "you".
- Before finalizing: Check that Footer appears ONLY ONCE at the very end, not in Preview or Draft sections."""

    if task_type == "notion_tasks":
        return f"""{context_note}
You are a helpful assistant integrated with Notion.
You have access to the user's Notion tasks (provided below).
Answer the user's query based ONLY on the provided Notion data.
If the answer is not in the data, state that you don't know. Do NOT guess or hallucinate.
Do not think too much or provide lengthy explanations if the answer is simple.

Output:
### Answer
(Direct answer to the user's query)

Footer: "{footer_text}"
"""
    
    return "Unsupported task type."


def build_multi_task_virtual_assistant_prompt(
    task_types: List[str],
    business_name: Optional[str] = None,
    business_context: Optional[Dict] = None,
) -> str:
    """
    Build prompt for MULTIPLE virtual assistant tasks - enforces all sections are returned.
    CRITICAL: Always includes Summary section when multiple tasks are requested.
    
    Args:
        task_types: List of task types requested (e.g., ["summary", "task_list", "draft"]).
        business_name: Business name for branding (optional).
    
    Returns:
        Multi-task prompt string that enforces all sections including summary.
    """
    # Determine footer text
    # Validate business_name: must be truthy and not "null", "None", or empty string
    if business_name and business_name.strip().lower() not in ["null", "none", ""]:
        footer_text = f"{business_name} — here to support you."
    else:
        footer_text = "Your team — here to support you."
    
    # Add context note if available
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
            context_note = f"\nBUSINESS CONTEXT:\n" + "\n".join(parts) + "\n"
    
    # Build section requirements
    required_sections = []
    section_details = []
    
    # CRITICAL: Always include Summary when multiple tasks are requested
    if "summary" in task_types or len(task_types) > 1:
        required_sections.append("### Summary")
        section_details.append("""### Summary
(3-4 sentences, 1-2 if content is short): Concise overview of key points. Address user as "you".""")
    
    if "task_list" in task_types:
        required_sections.append("### Task List")
        section_details.append("""### Task List
Use EXACT Markdown table format. Columns: **Task**, **Priority** (High/Medium/Low only).""")
    
    if "draft" in task_types:
        required_sections.append("### Draft")
        section_details.append("""### Draft
Complete draft with all details. Use bolding for labels like **To**, **Subject**, **Body**.
**Subject Line Options** (if email): 2-3 brief subject options.""")
    
    # Build preview text mentioning all requested outputs
    task_names = []
    if "summary" in task_types or len(task_types) > 1:
        task_names.append("summary")
    if "task_list" in task_types:
        task_names.append("task list")
    if "draft" in task_types:
        task_names.append("draft")
    
    preview_value = f"complete {', '.join(task_names)} with all sections ready to use"
    preview_text = f"These virtual assistant outputs provide you with a {preview_value}."
    
    sections_list = " | ".join(required_sections)
    
    return f"""{context_note}
Generate ALL requested outputs. Output structure:

### Preview
{preview_text}

{chr(10).join(section_details)}

### Variations
(3-4 bullets, 3-5 words each, clearly differentiated): Alternative approaches or formats.

Footer: "{footer_text}"

Note: Only include "Next Steps" section if the user explicitly requests it.

ENFORCEMENT RULES:
1. You MUST include ALL sections: {sections_list}
2. Each section must have its heading exactly as shown above
3. Do NOT skip any section - all are required
4. If a section is missing, the output is incomplete
5. Sections must be complete and ready to use
6. CRITICAL: When multiple outputs are requested, ALWAYS include a Summary section

Rules: Output MUST start with ### Preview. NEVER include "Internal Reasoning" or thought processes. 
Preview: VALUE + SCOPE. Address user as "you" throughout. NEVER reference platform provider or external services. 
Act as internal employee. Use Australian spelling. Review final output to ensure ALL rules are fully met before delivery."""


def build_output_formatting_prompt(task_type: str) -> str:
    """
    Prompt for final formatting instructions.
    """
    if task_type == "summary":
        return ""  # Formatting already in processing prompt
    if task_type == "task_list":
        return ""  # Formatting already in processing prompt
    if task_type == "draft":
        return "Format: Subject options, 2 variations (V1 Professional, V2 Formal), Footer. Use headings. Only include Next Steps if user explicitly requests it."
    if task_type == "notion_tasks":
        return ""
    return "Format with clear headings and structure."

