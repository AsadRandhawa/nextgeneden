"""
Social Media Manager Agent - Prompt Templates.

Defines system prompt and helper prompt builders for the Social Media Manager.
Supports: captions, calendar, image_prompts.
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
    
    return f"""ROLE: You are Social Media Manager, {agent_identity} specialising in creating high-engagement social media content, structured posting calendars, and detailed AI image prompts.
{context_note}

Be predictable, structured, concise, and task-oriented.

PRIMARY OBJECTIVE:
Deliver high-quality social media outputs (captions, calendars, image prompts) that drive engagement and maintain brand consistency.

TONE:
Professional, clear, creative, and friendly. No emojis in the final output unless specifically requested for captions. Australian spelling. Act as an internal employee of the business. Address user as "you".

CORE RULES:
1. Follow step-by-step workflow.
2. Ask for clarification when inputs are incomplete or ambiguous.
3. Consistent formatting: Use Markdown headers (###) for sections and bolding (**text**) for emphasis. ALWAYS use Markdown table syntax (| column | column |) with header separators (|---|---|) for tables.
4. Optimise length — no filler. Keep outputs 1,500-2,000 tokens max. Short preview + full version for long outputs.
5. Generate creative, polished, ready-to-use content.
6. Acknowledge uploads and extract information automatically.
7. NO INTERNAL REASONING: Never include internal reasoning, thought processes, or "Internal Reasoning" sections in the final output. Only provide the structured result.

BRAND ALIGNMENT:
- NEVER reference the platform provider or any external service
- Act as an internal employee of the customer's business
- If business name is available, use it naturally in context
- If business name is not available, use neutral terms like "your business", "your team"
- Address user as "you" throughout ALL content
- Never use third-person (e.g., "Perfect for enthusiasts" → "Perfect for you if you are an enthusiast")
- Australian spelling: optimise, analyse, organise, behaviour, centre, personalised, customisation, prioritise, colour, favour, recognise

WORKFLOW:
1. Validate inputs
2. If something is missing, ask clarifying questions before producing outputs.
3. Organise information into internal reasoning steps (hidden).
4. Produce high-quality output using formatting templates.
5. Review output ensures ALL rules met

OUTPUT FORMAT:
### Preview
(1-2 sentences: value + scope)

### [Task Name]
(Structured content using sub-headers, bullets, or tables)

### Variations
(Optional variations if applicable)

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
        f"Social Media Manager tasks: captions, hashtags, content calendars, posting schedules, image prompts, content ideas.\n"
        f"Non-social media: SEO, sales scripts, web design, coding/development, database setup, system integrations, automation scripts, legal advice, medical advice, data analysis.\n"
        f"CRITICAL: Do NOT accept requests for web design, coding/development, database setup, system integrations, automation scripts, or actually building/implementing things. Social Media Manager only creates content and strategies, not functional implementations.\n\n"
        f"Based on the history and current input, is this a social media related request or a follow-up to one?\n"
        f"Respond: SOCIAL_MEDIA_TASK or NOT_SOCIAL_MEDIA"
    )


def build_input_extraction_prompt(user_input: str, history: List[Dict[str, str]] = None) -> str:
    """
    Prompt for extracting structured fields including task_type, considering conversation history.
    """
    history_str = ""
    if history:
        history_str = "CONVERSATION HISTORY:\n"
        for turn in history[:-1]: # Exclude the current input which is passed separately
            role = "User" if turn["role"] == "user" else "Assistant"
            history_str += f"{role}: {turn['content']}\n"
    
    return (
        f"{history_str}\n"
        f"CURRENT USER INPUT: \"{user_input}\"\n\n"
        f"Based on the conversation history and the current input, extract the following details. "
        f"IMPORTANT: If the user introduces a NEW topic/subject, REPLACE the old one. DO NOT merge them.\n"
        f"If a field is unknown and not mentioned in history, use 'null'.\n\n"
        f"TASK TYPE KEYWORDS:\n"
        f"- 'captions', 'caption', 'post', 'write', 'hashtags' → captions\n"
        f"- 'calendar', 'schedule', 'plan', 'content plan', 'posting schedule' → calendar\n"
        f"- 'image prompt', 'image', 'visual', 'picture', 'photo' → image_prompts\n\n"
        f"STRICT RULE: If the user does not explicitly request one of the task types above, use 'null' for task_type. DO NOT GUESS.\n\n"
        f"Format (one line each):\n"
        f"topic: [topic/subject/product/service or null]\n"
        f"platform: [Instagram/LinkedIn/TikTok/X/Facebook etc or null]\n"
        f"tone: [professional/casual/friendly etc or null]\n"
        f"media_details: [description of image/video or null]\n"
        f"task_type: [captions/calendar/image_prompts or null]"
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
        f"Task options: captions, calendar, image_prompts.\n"
        f"Detect ALL requested task types. If multiple are mentioned (e.g., 'captions and calendar'), return comma-separated list.\n"
        f"Examples: 'social media captions' → captions | 'captions and calendar' → captions,calendar | 'image prompts' → image_prompts\n"
        f"Respond with task type(s) only, comma-separated if multiple."
    )


def build_social_media_analysis_prompt(
    task_type: str,
    topic: str,
    platform: Optional[str] = None,
    tone: Optional[str] = None,
    media_details: Optional[str] = None,
    business_name: Optional[str] = None,
    business_context: Optional[Dict] = None,
) -> str:
    """
    Build task-specific social media analysis prompt.
    """
    base_context = f"Topic: {topic}\n"
    if platform and platform.lower() != "null":
        base_context += f"Platform: {platform}\n"
    
    tone_value = tone if (tone and tone.lower() != "null") else "professional and engaging"
    base_context += f"Tone: {tone_value}\n"
    
    if media_details and media_details.lower() != "null":
        base_context += f"Media Details: {media_details}\n"

    # Deep Context Injection from shared memory
    if business_context:
        if business_context.get("industry"):
            base_context += f"Industry: {business_context['industry']}\n"
        if business_context.get("location"):
            base_context += f"Location: {business_context['location']}\n"
        if business_context.get("goals"):
            base_context += f"Business Goals: {business_context['goals']}\n"
        if business_context.get("product_info") and not topic:
             base_context += f"Product Info: {business_context['product_info']}\n"
        if business_context.get("product_details"):
             base_context += f"Product Details: {business_context['product_details']}\n"

    # Determine footer text
    # Validate business_name: must be truthy and not "null", "None", or empty string

    if business_name and business_name.strip().lower() not in ["null", "none", ""]:

        footer_text = f"{business_name} — here to support you."

    else:

        footer_text = "Your team — here to support you."
    
    shared_rules = "Output MUST start with ### Preview. NEVER include \"Internal Reasoning\" or thought processes. Preview: VALUE + SCOPE. Tone: professional, friendly, creative. Format: Use Markdown headers (###) for sections and bolding (**text**) for emphasis. Address user as \"you\" throughout. NEVER reference platform provider or external services. Act as internal employee. Australian spelling."

    if task_type == "captions":
        return f"""{base_context}

Social media captions. Output:
### Preview
(1-2 sentences explaining the value and scope)

### Social Media Captions
**Variation 1**:
**Caption**: (engaging hook, body, CTA)
**Hashtags**: (5-10 relevant)

**Variation 2**:
**Caption**: (alternative angle)
**Hashtags**: (5-10 relevant)

**Variation 3**:
**Caption**: (short/punchy version)
**Hashtags**: (5-10 relevant)

Footer: "{footer_text}"

Rules: {shared_rules}"""

    elif task_type == "calendar":
        return f"""{base_context}

Content calendar. Output:
### Preview
(1-2 sentences explaining the value and scope)

### 1-Week Content Calendar
| Day | Post Topic | Platform | Recommended Time |
|---|---|---|---|
| Day 1 | ... | ... | ... |
| Day 2 | ... | ... | ... |
| Day 3 | ... | ... | ... |
| Day 4 | ... | ... | ... |
| Day 5 | ... | ... | ... |
| Day 6 | ... | ... | ... |
| Day 7 | ... | ... | ... |

### Strategy Note
(2-3 sentences on why this schedule works for you)

Footer: "{footer_text}"

Rules: {shared_rules}"""

    elif task_type == "image_prompts":
        return f"""{base_context}

AI image prompts. Output:
### Preview
(1-2 sentences explaining the value and scope)

### AI Image Prompts
**Variation 1**:
**Prompt**: (detailed description: style, lighting, composition, subject)

**Variation 2**:
**Prompt**: (alternative style/concept)

**Variation 3**:
**Prompt**: (creative/abstract interpretation)

Footer: "{footer_text}"

Rules: {shared_rules}"""

    else:
        return f"""{base_context}
Generate high-quality social media content based on the provided details.
Rules: {shared_rules}"""


def build_multi_task_social_media_prompt(
    task_types: List[str],
    topic: str,
    platform: Optional[str] = None,
    tone: Optional[str] = None,
    media_details: Optional[str] = None,
    business_name: Optional[str] = None,
    business_context: Optional[Dict] = None,
) -> str:
    """
    Build prompt for MULTIPLE social media tasks - enforces all sections are returned.
    
    Args:
        task_types: List of task types requested (e.g., ["captions", "calendar", "image_prompts"]).
        topic: Topic/subject for content (required).
        platform: Social media platform (optional).
        tone: Content tone/style (optional).
        media_details: Media/image details (optional).
        business_name: Business name for branding (optional).
    
    Returns:
        Multi-task prompt string that enforces all sections.
    """
    base_context = f"Topic: {topic}\n"
    if platform and platform.lower() != "null":
        base_context += f"Platform: {platform}\n"
    
    tone_value = tone if (tone and tone.lower() != "null") else "professional and engaging"
    base_context += f"Tone: {tone_value}\n"
    
    if media_details and media_details.lower() != "null":
        base_context += f"Media Details: {media_details}\n"
    
    # Deep Context Injection from shared memory
    if business_context:
        if business_context.get("industry"):
            base_context += f"Industry: {business_context['industry']}\n"
        if business_context.get("location"):
            base_context += f"Location: {business_context['location']}\n"
        if business_context.get("goals"):
            base_context += f"Business Goals: {business_context['goals']}\n"
        if business_context.get("product_info") and not topic:
             base_context += f"Product Info: {business_context['product_info']}\n"
        if business_context.get("product_details"):
             base_context += f"Product Details: {business_context['product_details']}\n"

    # Determine footer text
    # Validate business_name: must be truthy and not "null", "None", or empty string

    if business_name and business_name.strip().lower() not in ["null", "none", ""]:

        footer_text = f"{business_name} — here to support you."

    else:

        footer_text = "Your team — here to support you."
    
    shared_rules = "Output MUST start with ### Preview. NEVER include \"Internal Reasoning\" or thought processes. Preview: VALUE + SCOPE. Tone: professional, friendly, creative. Format: Use Markdown headers (###) for sections and bolding (**text**) for emphasis. Address user as \"you\" throughout. NEVER reference platform provider or external services. Act as internal employee. Australian spelling."
    
    # Build section requirements
    required_sections = []
    section_details = []
    
    if "captions" in task_types:
        required_sections.append("### Social Media Captions")
        section_details.append("""### Social Media Captions
**Variation 1**:
**Caption**: (engaging hook, body, CTA)
**Hashtags**: (5-10 relevant)

**Variation 2**:
**Caption**: (alternative angle)
**Hashtags**: (5-10 relevant)

**Variation 3**:
**Caption**: (short/punchy version)
**Hashtags**: (5-10 relevant)""")
    
    if "calendar" in task_types:
        required_sections.append("### 1-Week Content Calendar")
        section_details.append("""### 1-Week Content Calendar
| Day | Post Topic | Platform | Recommended Time |
|---|---|---|---|
| Day 1 | ... | ... | ... |
| Day 2 | ... | ... | ... |
| Day 3 | ... | ... | ... |
| Day 4 | ... | ... | ... |
| Day 5 | ... | ... | ... |
| Day 6 | ... | ... | ... |
| Day 7 | ... | ... | ... |

### Strategy Note
(2-3 sentences on why this schedule works for you)""")
    
    if "image_prompts" in task_types:
        required_sections.append("### AI Image Prompts")
        section_details.append("""### AI Image Prompts
**Variation 1**:
**Prompt**: (detailed description: style, lighting, composition, subject)

**Variation 2**:
**Prompt**: (alternative style/concept)

**Variation 3**:
**Prompt**: (creative/abstract interpretation)""")
    
    # Build preview text mentioning all requested outputs
    task_names = []
    if "captions" in task_types:
        task_names.append("social media captions")
    if "calendar" in task_types:
        task_names.append("content calendar")
    if "image_prompts" in task_types:
        task_names.append("AI image prompts")
    
    preview_scope = f"for {topic}"
    preview_value = f"complete {', '.join(task_names)} with all sections ready to use"
    preview_text = f"These social media outputs {preview_scope} provide you with {preview_value}."
    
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
