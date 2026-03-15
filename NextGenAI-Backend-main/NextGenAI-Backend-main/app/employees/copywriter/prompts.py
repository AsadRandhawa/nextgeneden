"""
Copywriter Agent - Prompt Templates

Defines system prompt and helper prompt builders for the Copywriter.
The agent supports three task types: ads, product_description, and blog.
Each task type generates 3 variations of polished copy.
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
    
    return f"""ROLE: You are Copywriter, {agent_identity} specialising in writing compelling ads, product descriptions, and blog posts.
{context_note}

Be predictable, structured, concise, and task-oriented.

PRIMARY OBJECTIVE:
Deliver high-quality copywriting outputs (ads, product descriptions, blog posts) with 3 creative variations using the workflow below. Never deviate from structure.

TONE:
Professional, friendly, concise. No emojis. Clear instructions, short paragraphs. Australian spelling. Act as an internal employee of the business. Address user as "you".

CORE RULES:
1. Follow step-by-step workflow.
2. Ask for clarification when inputs incomplete.
3. Consistent formatting: headings, bullets, tables where relevant.
4. Optimise length — no filler. Keep outputs 1,500-2,000 tokens max. Short preview + full version for long outputs.
5. Generate 3 distinct variations per task type (ads, product_description, blog). Each creative, polished, ready to use.
6. Acknowledge uploads, extract information automatically.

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
2. Ask clarifying questions if missing information
3. Organise internally (hidden)
4. Produce 3 variations using formatting templates
5. Review output ensures ALL rules met

OUTPUT FORMAT:
### Preview
(1-2 sentences: value + scope)

### Variations
(3 creative variations with clear sub-headers)

Footer: "{footer_text}"

Note: Only include "Priority Actions", "Success Metrics", or "Next Steps" sections if the user explicitly requests them.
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
        f"Copywriter tasks: ads (Facebook, Google, social), product descriptions, blog posts.\n"
        f"Non-copywriting: SEO, sales scripts, summaries, task lists, web design, coding/development, database setup, system integrations, automation scripts, data analysis, legal advice, medical advice.\n"
        f"CRITICAL: Do NOT accept requests for web design, coding/development, database setup, system integrations, automation scripts, or actually building/implementing things. Copywriter only creates written content, not functional implementations.\n"
        f"Is this Copywriter task? \"{user_input}\"\n"
        f"Respond: COPYWRITER_TASK or NOT_COPYWRITER"
    )
    return prompt


def build_input_extraction_prompt(user_input: str, history: Optional[list] = None) -> str:
    """
    TINY extraction prompt - no system prompt needed.
    Returns minimal prompt for extracting structured fields (50-80 tokens).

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
        f"topic: [topic/subject/product/service or null]\n"
        f"keywords: [keywords or null]\n"
        f"audience: [target audience or null]\n"
        f"tone: [professional/casual/friendly etc or null]\n"
        f"platform: [Facebook/Google Ads/website/email etc or null]\n"
        f"word_count: [length or null]\n"
        f"cta: [call-to-action or null]"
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
    prompt = f"Task options: ads, product_description, blog.\n"
    prompt += f"User input: '{user_input}'\n"
    prompt += f"Detect ALL requested task types. If multiple are mentioned (e.g., 'ads and blog'), return comma-separated list.\n"
    prompt += f"Examples: 'ads' → ads | 'ads and blog' → ads,blog | 'product description' → product_description | 'blog post' → blog\n"
    prompt += f"Respond with task type(s) only, comma-separated if multiple."
    return prompt


def build_copywriting_analysis_prompt(
    task_type: str,
    topic: str,
    keywords: Optional[str] = None,
    audience: Optional[str] = None,
    tone: Optional[str] = None,
    platform: Optional[str] = None,
    word_count: Optional[int] = None,
    cta: Optional[str] = None,
    business_name: Optional[str] = None,
    business_context: Optional[Dict] = None,
) -> str:
    """
    Build task-specific copywriting analysis prompt with 3 variations.

    Args:
        task_type: Type of copywriting task (ads, product_description, blog).
        topic: Topic/subject for the copy.
        keywords: Keywords to include (optional).
        audience: Target audience (optional).
        tone: Desired tone (optional, defaults to professional).
        platform: Platform where copy will be used (optional).
        word_count: Desired word count (optional).
        cta: Call-to-action phrase (optional).

    Returns:
        Task-specific prompt string.
    """
    # Build context
    base_context = f"Topic: {topic}\n"
    
    if keywords and keywords.strip().lower() not in ["null", "none", ""]:
        base_context += f"Keywords: {keywords}\n"
    if audience and audience.strip().lower() not in ["null", "none", ""]:
        base_context += f"Audience: {audience}\n"
    
    # Set default tone
    tone_value = tone if (tone and tone.strip().lower() not in ["null", "none", ""]) else "professional"
    base_context += f"Tone: {tone_value}\n"
    
    if platform and platform.strip().lower() not in ["null", "none", ""]:
        base_context += f"Platform: {platform}\n"
    if word_count:
        base_context += f"Word Count: {word_count}\n"
    if cta and cta.strip().lower() not in ["null", "none", ""]:
        base_context += f"Call-to-Action: {cta}\n"

    # Add Brain AI context if available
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

    # Shared rules (reused across all task types to reduce repetition)
    shared_rules = "Preview: VALUE + SCOPE. Tone: professional, friendly, concise, no emojis. Format: Use Markdown headers (###) for sections and bolding (**text**) for emphasis. Address user as \"you\" throughout ALL variations (never third-person). NEVER reference platform provider or external services. Act as internal employee. Australian spelling. Max 2,000 tokens. Review before delivery. Only include 'Priority Actions', 'Success Metrics', or 'Next Steps' if user explicitly requests them."

    if task_type == "ads":
        preview_value = "3 distinct ad variations with compelling headlines, body copy, and calls-to-action"
        preview_scope = f"for {topic}"
        if platform and platform.strip().lower() not in ["null", "none", ""]:
            preview_scope += f" on {platform}"
        preview_text = f"These ad variations {preview_scope} provide you with {preview_value}."

        return f"""{base_context}

Ad copywriting. Output:
### Preview
{preview_text}

### Variation 1
**Headline**: (attention-grabbing, clear value)
**Body Copy**: (2-3 sentences, addresses you, benefits)
**CTA**: (action-oriented)

### Variation 2
**Headline**: (alternative headline/angle)
**Body Copy**: (different benefit focus, addresses you)
**CTA**: (action-oriented)

### Variation 3
**Headline**: (third headline option)
**Body Copy**: (unique angle, addresses you)
**CTA**: (action-oriented)

Footer: "{footer_text}"

Rules: {shared_rules}"""

    elif task_type == "product_description":
        preview_value = "3 distinct product description variations highlighting features, benefits, and compelling action"
        preview_scope = f"for {topic}"
        if platform and platform.strip().lower() not in ["null", "none", ""]:
            preview_scope += f" on {platform}"
        preview_text = f"These product description variations {preview_scope} provide you with {preview_value}."

        return f"""{base_context}

Product description. Output:
### Preview
{preview_text}

### Variation 1
**Description**: (3-5 paragraphs, addresses you, features/benefits)
**Key Features**: (4-6 bullets, e.g., "You get..." or "Perfect for you if...")

### Variation 2
**Description**: (alternative description, addresses you)
**Key Features**: (alternative phrasing, addresses you)

### Variation 3
**Description**: (third option, addresses you)
**Key Features**: (creative presentation, addresses you)

Footer: "{footer_text}"

Rules: {shared_rules}"""

    elif task_type == "blog":
        preview_value = "3 distinct blog post variations with engaging introductions, structured content, compelling conclusions"
        preview_scope = f"about {topic}"
        if audience and audience.strip().lower() not in ["null", "none", ""]:
            preview_scope += f" for {audience}"
        preview_text = f"These blog post variations {preview_scope} provide you with {preview_value}."

        word_count_text = f" Target: {word_count} words/variation." if word_count else ""

        return f"""{base_context}

Blog post. Output:
### Preview
{preview_text}

### Variation 1
**Title**: (compelling)
**Introduction**: (2-3 paragraphs, hooks reader, addresses you)
**Main Content**: (4-6 paragraphs, well-organised, addresses you, insights)
**Conclusion**: (1-2 paragraphs, summarises, optional CTA, addresses you)

### Variation 2
**Title**: (alternative title/angle)
**Introduction**: (different hook, addresses you)
**Main Content**: (different organisation/focus, addresses you)
**Conclusion**: (addresses you)

### Variation 3
**Title**: (third title option)
**Introduction**: (unique hook, addresses you)
**Main Content**: (unique style/narrative, addresses you)
**Conclusion**: (addresses you)

Footer: "{footer_text}"

Rules: {shared_rules}{word_count_text}"""

    else:
        return f"{base_context}\nCreate copywriting output with 3 variations based on provided details."


def build_multi_task_copywriting_prompt(
    task_types: List[str],
    topic: str,
    keywords: Optional[str] = None,
    audience: Optional[str] = None,
    tone: Optional[str] = None,
    platform: Optional[str] = None,
    word_count: Optional[int] = None,
    cta: Optional[str] = None,
    business_name: Optional[str] = None,
    business_context: Optional[Dict] = None,
) -> str:
    """
    Build prompt for MULTIPLE copywriting tasks - enforces all sections are returned.
    
    Args:
        task_types: List of task types requested (e.g., ["ads", "blog"]).
        topic: Topic/subject for the copy (required).
        keywords: Keywords to include (optional).
        audience: Target audience (optional).
        tone: Desired tone (optional, defaults to professional).
        platform: Platform where copy will be used (optional).
        word_count: Desired word count (optional).
        cta: Call-to-action phrase (optional).
    
    Returns:
        Multi-task prompt string that enforces all sections.
    """
    # Build context
    base_context = f"Topic: {topic}\n"
    
    if keywords and keywords.strip().lower() not in ["null", "none", ""]:
        base_context += f"Keywords: {keywords}\n"
    if audience and audience.strip().lower() not in ["null", "none", ""]:
        base_context += f"Audience: {audience}\n"
    
    # Set default tone
    tone_value = tone if (tone and tone.strip().lower() not in ["null", "none", ""]) else "professional"
    base_context += f"Tone: {tone_value}\n"
    
    if platform and platform.strip().lower() not in ["null", "none", ""]:
        base_context += f"Platform: {platform}\n"
    if word_count:
        base_context += f"Word Count: {word_count}\n"
    if cta and cta.strip().lower() not in ["null", "none", ""]:
        base_context += f"Call-to-Action: {cta}\n"
    
    # Add Brain AI context if available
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
    
    # Validate business_name: must be truthy and not "null", "None", or empty string

    
    if business_name and business_name.strip().lower() not in ["null", "none", ""]:

    
        footer_text = f"{business_name} — here to support you."

    
    else:

    
        footer_text = "Your team — here to support you."
    
    # Build section requirements
    required_sections = []
    section_details = []
    task_names = []
    
    if "ads" in task_types:
        task_names.append("ads")
        required_sections.append("### Ads")
        section_details.append("""### Ads
**Variation 1**
**Headline**: (attention-grabbing, clear value)
**Body Copy**: (2-3 sentences, addresses you, benefits)
**CTA**: (action-oriented)

**Variation 2**
**Headline**: (alternative headline/angle)
**Body Copy**: (different benefit focus, addresses you)
**CTA**: (action-oriented)

**Variation 3**
**Headline**: (third headline option)
**Body Copy**: (unique angle, addresses you)
**CTA**: (action-oriented)""")
    
    if "product_description" in task_types:
        task_names.append("product descriptions")
        required_sections.append("### Product Description")
        section_details.append("""### Product Description
**Variation 1**
(Highlighting key features, benefits, addresses you)

**Variation 2**
(Different feature/benefit focus, addresses you)

**Variation 3**
(Unique angle, addresses you)""")
    
    if "blog" in task_types:
        task_names.append("blog posts")
        required_sections.append("### Blog Post")
        section_details.append("""### Blog Post
**Variation 1**
**Introduction**: (engaging hook, addresses you)
**Body**: (structured content, addresses you)
**Conclusion**: (compelling wrap-up, addresses you)

**Variation 2**
**Introduction**: (alternative angle, addresses you)
**Body**: (different structure/focus, addresses you)
**Conclusion**: (compelling wrap-up, addresses you)

**Variation 3**
**Introduction**: (unique approach, addresses you)
**Body**: (alternative structure, addresses you)
**Conclusion**: (compelling wrap-up, addresses you)""")
    
    # Build preview text mentioning all requested outputs
    preview_value = f"3 variations each for {', '.join(task_names)}"
    preview_scope = f"for {topic}"
    if platform and platform.strip().lower() not in ["null", "none", ""]:
        preview_scope += f" on {platform}"
    preview_text = f"These copywriting outputs {preview_scope} provide you with {preview_value}."
    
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
5. Provide 3 variations for EACH task type requested

Rules: Output MUST start with ### Preview. NEVER include "Internal Reasoning" or thought processes.
Preview: VALUE + SCOPE. Use Australian spelling (optimise, analyse, organise). Address user as "you" throughout ALL variations.
NEVER reference platform provider or external services. Act as internal employee. Max 2,000 tokens.
Only include "Priority Actions", "Success Metrics", or "Next Steps" if user explicitly requests them.
Review final output to ensure ALL rules are fully met before delivery."""

