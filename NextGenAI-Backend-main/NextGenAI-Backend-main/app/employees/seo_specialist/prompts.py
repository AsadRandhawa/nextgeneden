"""
SEO Specialist Agent - Prompt Templates

Defines system prompt and helper prompt builders for the SEO Specialist.
The agent supports topic-based SEO research and strategy generation.
"""

from typing import Optional, Dict, List

def build_system_prompt(business_name: Optional[str] = None, business_context: Optional[Dict] = None) -> str:
    """
    Build system prompt with white-label branding and Brain AI context.
    Context is shared across all agents.
    
    Args:
        business_name: Business name from Brain AI (optional)
        business_context: Business context from Brain AI (optional)
    
    Returns:
        System prompt string with appropriate branding and context
    """
    # Determine how to refer to the agent
    # Validate business_name: must be truthy and not "null", "None", or empty string
    if business_name and business_name.strip().lower() not in ["null", "none", ""]:
        agent_identity = f"an internal {business_name} employee"
        footer_text = f"{business_name} — here to support you."
    else:
        agent_identity = "an internal business employee"
        footer_text = "Your team — here to support you."
    
    # Add context note if available
    context_note = ""
    if business_context:
        parts = []
        if business_context.get("industry"):
            parts.append(f"Industry: {business_context['industry']}")
        if business_context.get("location"):
            parts.append(f"Location: {business_context['location']}")
        if business_context.get("goals"):
            parts.append(f"Business Goals: {business_context['goals']}")
        if business_context.get("product_info"):
            parts.append(f"Product Info: {business_context['product_info']}")
        if business_context.get("product_details"):
            parts.append(f"Product Details: {business_context['product_details']}")
        if parts:
            context_note = f"\n\nBUSINESS CONTEXT (shared memory from previous chats):\n" + "\n".join(parts) + "\n"
    
    return f"""ROLE: You are SEO Specialist, {agent_identity} specialising in keyword research, content planning, SEO optimization, and comprehensive SEO strategies.
{context_note}

Be predictable, structured, concise, and task-oriented.

PRIMARY OBJECTIVE:
Deliver high-quality SEO strategies and recommendations using the workflow defined below. Never deviate from your structure.

TONE:
Professional, clear, friendly, no emojis. Australian spelling. Act as an internal employee of the business. Address user as "you".

CORE RULES:
1. Always follow the step-by-step workflow.
2. Ask for clarification when user inputs are incomplete.
3. Use consistent formatting: headings, bullets, and proper Markdown tables where needed. ALWAYS use Markdown table syntax (| column | column |) with header separators (|---|---|) for tables.
4. Optimise output length — no unnecessary filler. Keep outputs to 1,200-1,500 tokens max.
5. Provide 3 variations for strategies and recommendations (clearly differentiated, 3-4 bullets, 3-5 words each).
6. Never invent details. Only use explicitly stated input. Keywords 10-12 per intent (not 30+). Titles 5-8 words. Suggestions 5-6 bullets (1 sentence each). Address user as "you" throughout. Preview: Summarise VALUE and SCOPE (what user gets, why useful), NOT just introduce.
7. NO INTERNAL REASONING: Never include internal reasoning, thought processes, or "Internal Reasoning" sections in the final output. Only provide the structured result.

WORKFLOW:
1. Validate user inputs.
2. If something is missing, ask clarifying questions before producing outputs.
3. Organise information into internal reasoning steps (hidden).
4. Produce final result using the formatting templates.
5. Offer optional improvements or next steps.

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


def build_task_type_inference_prompt(user_input: str, history: Optional[list] = None) -> str:
    """
    TINY classification prompt - no system prompt needed.
    Returns minimal prompt for task type classification (20-40 tokens).

    Args:
        user_input: The user's natural language input.
        history: Conversation history list (optional).

    Returns:
        Minimal task type inference prompt string.
    """
    prompt = f"Task options: keyword_research, content_plan, optimization, full_strategy.\n"
    
    if history:
        context_msgs = [f"{msg['role']}: {msg['content']}" for msg in history[-3:] if isinstance(msg, dict) and 'content' in msg]
        if context_msgs:
            prompt += f"Context: {' | '.join(context_msgs)}\n"
            
    prompt += (
        f"User input: \"{user_input}\"\n"
        f"Detect ALL requested task types. If multiple are mentioned (e.g., 'keywords and content plan'), return comma-separated list.\n"
        f"Examples: 'keyword research' → keyword_research | 'keywords and content plan' → keyword_research,content_plan | 'full strategy' → full_strategy\n"
        f"IMPORTANT: Only return task types that are explicitly mentioned. If task type is unclear, return 'unclear'.\n"
        f"Respond with task type(s) only, comma-separated if multiple, or 'unclear' if not determinable."
    )
    return prompt


def build_capability_validation_prompt(user_input: str, history: Optional[list] = None) -> str:
    """
    TINY validation prompt - no system prompt needed.
    Returns minimal prompt for SEO validation (30-50 tokens).

    Args:
        user_input: The user's natural language input.
        history: Conversation history list (optional).

    Returns:
        Minimal validation prompt string.
    """
    prompt = ""
    if history:
        context_msgs = [f"{msg['role']}: {msg['content']}" for msg in history[-3:] if isinstance(msg, dict) and 'content' in msg]
        if context_msgs:
            prompt += f"Context: {' | '.join(context_msgs)}\n"
            
    prompt += (
        f"SEO Specialist tasks: keyword research, SEO content planning, website optimization, technical SEO, complete SEO strategies.\n"
        f"Non-SEO: sales scripts, summaries, task lists, web design, coding/development, database setup, system integrations, automation scripts, social media management, data analysis, legal advice, medical advice.\n"
        f"CRITICAL: Do NOT accept requests for web design, coding/development, database setup, system integrations, automation scripts, or actually building/implementing things. SEO Specialist only provides SEO strategies and recommendations, not functional implementations.\n"
        f"Is this SEO-related? \"{user_input}\"\nRespond: SEO_RELATED or NOT_SEO"
    )
    return prompt


def build_seo_validation_prompt(user_input: str, history: Optional[list] = None) -> str:
    """
    Alias for build_capability_validation_prompt for backward compatibility.
    
    Args:
        user_input: The user's natural language input.
        history: Conversation history list (optional).
    
    Returns:
        Minimal validation prompt string.
    """
    return build_capability_validation_prompt(user_input, history)


def build_input_extraction_prompt(user_input: str, history: Optional[list] = None) -> str:
    """
    TINY extraction prompt - no system prompt needed.
    Returns minimal prompt for input extraction (40-60 tokens).

    Args:
        user_input: The user's natural language input.
        history: Conversation history list (optional).

    Returns:
        Minimal extraction prompt string.
    """
    prompt = f"Extract ONLY explicitly stated information from: \"{user_input}\"\n"
    
    if history:
        # Add context from recent history
        context_msgs = [f"{msg['role']}: {msg['content']}" for msg in history[-3:] if isinstance(msg, dict) and 'content' in msg]
        if context_msgs:
            prompt += f"Context: {' | '.join(context_msgs)}\n"

    prompt += (
        f"IMPORTANT: Return null if topic/website is not explicitly stated (not generic terms like 'this platform', 'the website', 'my site', 'the site').\n"
        f"Format (one line each):\n"
        f"website_or_topic: [explicit topic/website/SEO request description or null if only generic terms mentioned]\n"
        f"target_market: [market or null]\n"
        f"region: [location or null]"
    )
    return prompt


def build_seo_analysis_prompt(
    website_or_topic: str,
    target_market: Optional[str],
    region: Optional[str],
    task_type: str,
    business_name: Optional[str] = None,
    business_context: Optional[Dict] = None,
) -> str:
    """
    Build the main SEO analysis prompt based on task type.

    Args:
        website_or_topic: The topic or SEO request provided by user.
        target_market: Target market/audience (optional).
        region: Target region (optional).
        task_type: Type of task (keyword_research, content_plan, optimization, full_strategy).

    Returns:
        Complete user prompt for SEO analysis.
    """
    market = target_market or "your target market"
    loc = region or "your region"
    context = f"Market: {market}\nRegion: {loc}"
    base_context = f"Topic: {website_or_topic}\n{context}"
    
    # Add Brain AI context if available
    if business_context:
        if business_context.get("industry"):
            base_context += f"\nIndustry: {business_context['industry']}"
        if business_context.get("location"):
            base_context += f"\nLocation: {business_context['location']}"
        if business_context.get("goals"):
            base_context += f"\nBusiness Goals: {business_context['goals']}"
    
    # Determine footer text
    # Validate business_name: must be truthy and not "null", "None", or empty string
    if business_name and business_name.strip().lower() not in ["null", "none", ""]:
        footer_text = f"{business_name} — here to support you."
    else:
        footer_text = "Your team — here to support you."
    
    if task_type == "keyword_research":
        preview_scope = f"for {website_or_topic}" + (f" targeting {market}" if target_market else "") + (f" in {loc}" if region else "")
        preview_value = "targeted keyword research with 10-12 keywords per intent (informational, transactional, navigational) to improve search visibility and drive qualified traffic"
        preview_text = f"This keyword research {preview_scope} provides you with {preview_value}."
        
        prompt = f"""{base_context}

Keyword research task. Output:
### Preview
{preview_text}

### Keywords
10-12 keywords per intent (informational, transactional, navigational), no redundancy. Group by intent with clear sub-headings.

### Variations
(3-4 bullets, 3-5 words each): Alternative keyword strategies or focus areas.

Footer: "{footer_text}"

Rules: Output MUST start with ### Preview. NEVER include "Internal Reasoning" or thought processes. Preview must clearly state VALUE (what you get) and SCOPE (why useful). Use Australian spelling (optimise, analyse, organise). Address user as "you". NEVER reference platform provider or external services. Act as internal employee. Max 1,500 tokens. Review final output to ensure ALL rules are fully met before delivery. No content plan or optimization sections."""
    
    elif task_type == "content_plan":
        preview_scope = f"for {website_or_topic}" + (f" targeting {market}" if target_market else "") + (f" in {loc}" if region else "")
        preview_value = "strategic content plan with 5-8 content pieces (topics, intents, page types) to address user search needs and improve organic rankings"
        preview_text = f"This content plan {preview_scope} provides you with a {preview_value}."
        
        prompt = f"""{base_context}

Content plan task. Output:
### Preview
{preview_text}

### Content Plan
Use EXACT Markdown table format. CRITICAL: Each row must be on a separate line. Use single pipe (|) not double pipes (||). Format exactly like this:
| Topic | Intent | PageType |
|-------|--------|----------|
| Best Business Books for Ahmedabad Entrepreneurs | Informational | Blog Article |
| How to Start a Small Business Book Club | Educational | Guide/Blog |
| Bulk Book Ordering Solutions for Small Businesses | Transactional | Landing Page |
Include 5-8 rows total. Each cell content should be on the same line as its pipes.

### Variations
(3-4 bullets, 3-5 words each): Alternative content strategies or themes.

Footer: "{footer_text}"

Rules: Output MUST start with ### Preview. NEVER include "Internal Reasoning" or thought processes. Preview must clearly state VALUE (what you get) and SCOPE (why useful). Use Australian spelling (optimise, analyse, organise). Address user as "you". NEVER reference platform provider or external services. Act as internal employee. Max 1,500 tokens. CRITICAL TABLE FORMATTING: Use single pipes (|) only, one row per line, no double pipes (||), no line breaks within cells. Review final output to ensure table is properly formatted before delivery. No keywords or optimization sections."""
    
    elif task_type == "optimization":
        preview_scope = f"for {website_or_topic}" + (f" targeting {market}" if target_market else "") + (f" in {loc}" if region else "")
        preview_value = "comprehensive SEO optimization recommendations covering on-page elements and technical SEO (performance, mobile, URLs, crawlability, indexing, schema, linking) to improve search engine visibility and user experience"
        preview_text = f"This SEO optimization {preview_scope} provides you with {preview_value}."
        
        prompt = f"""{base_context}

SEO optimization task. Output:
### Preview
{preview_text}

### On-Page SEO
5-6 bullets (1 sentence each), actionable recommendations.

### Technical SEO
5-6 bullets covering performance, mobile, URLs, crawlability, indexing, schema, linking.

### Variations
(3-4 bullets, 3-5 words each): Alternative optimization approaches or priorities.

Footer: "{footer_text}"

Rules: Output MUST start with ### Preview. NEVER include "Internal Reasoning" or thought processes. Preview must clearly state VALUE (what you get) and SCOPE (why useful). Use Australian spelling (optimise, analyse, organise). Address user as "you". NEVER reference platform provider or external services. Act as internal employee. Max 1,500 tokens. Review final output to ensure ALL rules are fully met before delivery. No keywords or content plan sections."""
    
    else:  # full_strategy
        preview_scope = f"for {website_or_topic}" + (f" targeting {market}" if target_market else "") + (f" in {loc}" if region else "")
        preview_value = "comprehensive SEO strategy covering keyword research (10-12 per intent), content planning (5-8 pieces), on-page optimization, and technical SEO to maximise organic search performance"
        preview_text = f"This complete SEO strategy {preview_scope} provides you with a {preview_value}."
        
        prompt = f"""{base_context}

Complete SEO strategy task. Output:
### Preview
{preview_text}

### Keywords
10-12 keywords per intent (informational, transactional, navigational), no redundancy. Group by intent with clear sub-headings.

### Content Plan
Use EXACT Markdown table format. CRITICAL: Each row must be on a separate line. Use single pipe (|) not double pipes (||). Format exactly like this:
| Topic | Intent | PageType |
|-------|--------|----------|
| Best Business Books for Ahmedabad Entrepreneurs | Informational | Blog Article |
| How to Start a Small Business Book Club | Educational | Guide/Blog |
Include 5-8 rows total. Each cell content should be on the same line as its pipes.

### On-Page SEO
5-6 bullets (1 sentence each), actionable recommendations.

### Technical SEO
5-6 bullets covering performance, mobile, URLs, crawlability, indexing, schema, linking.

### Variations
(3-4 bullets, 3-5 words each): Alternative strategic approaches or focus areas.

Footer: "{footer_text}"

Rules: Output MUST start with ### Preview. NEVER include "Internal Reasoning" or thought processes. Preview must clearly state VALUE (what you get) and SCOPE (why useful). Use Australian spelling (optimise, analyse, organise). Address user as "you". NEVER reference platform provider or external services. Act as internal employee. Max 1,200-1,500 tokens total. CRITICAL TABLE FORMATTING: Use single pipes (|) only, one row per line, no double pipes (||), no line breaks within cells. No repetition or verbose explanations. Only include "Next Steps" if user explicitly requests it. Review final output to ensure table is properly formatted before delivery."""

    return prompt


def build_multi_task_seo_prompt(
    task_types: List[str],
    website_or_topic: str,
    target_market: Optional[str] = None,
    region: Optional[str] = None,
    business_name: Optional[str] = None,
    business_context: Optional[Dict] = None,
) -> str:
    """
    Build prompt for MULTIPLE SEO tasks - enforces all sections are returned.
    
    Args:
        task_types: List of task types requested (e.g., ["keyword_research", "content_plan", "optimization"]).
        website_or_topic: The topic or SEO request (required).
        target_market: Target market/audience (optional).
        region: Target region (optional).
    
    Returns:
        Multi-task prompt string that enforces all sections.
    """
    market = target_market or "your target market"
    loc = region or "your region"
    context = f"Market: {market}\nRegion: {loc}"
    base_context = f"Topic: {website_or_topic}\n{context}"
    
    # Add Brain AI context if available
    if business_context:
        if business_context.get("industry"):
            base_context += f"\nIndustry: {business_context['industry']}"
        if business_context.get("location"):
            base_context += f"\nLocation: {business_context['location']}"
        if business_context.get("goals"):
            base_context += f"\nBusiness Goals: {business_context['goals']}"
    
    # Determine footer text
    # Validate business_name: must be truthy and not "null", "None", or empty string
    if business_name and business_name.strip().lower() not in ["null", "none", ""]:
        footer_text = f"{business_name} — here to support you."
    else:
        footer_text = "Your team — here to support you."
    
    # Build section requirements
    required_sections = []
    section_details = []
    
    if "keyword_research" in task_types:
        required_sections.append("### Keywords")
        section_details.append("""### Keywords
10-12 keywords per intent (informational, transactional, navigational), no redundancy. Group by intent with clear sub-headings.""")
    
    if "content_plan" in task_types:
        required_sections.append("### Content Plan")
        section_details.append("""### Content Plan
Use EXACT Markdown table format. CRITICAL: Each row must be on a separate line. Use single pipe (|) not double pipes (||). Format exactly like this:
| Topic | Intent | PageType |
|-------|--------|----------|
| Best Business Books for Entrepreneurs | Informational | Blog Article |
| How to Start a Small Business Book Club | Educational | Guide/Blog |
Include 5-8 rows total. Each cell content should be on the same line as its pipes.""")
    
    if "optimization" in task_types:
        required_sections.append("### On-Page SEO")
        required_sections.append("### Technical SEO")
        section_details.append("""### On-Page SEO
5-6 bullets (1 sentence each), actionable recommendations.

### Technical SEO
5-6 bullets covering performance, mobile, URLs, crawlability, indexing, schema, linking.""")
    
    # Build preview text mentioning all requested outputs
    task_names = []
    if "keyword_research" in task_types:
        task_names.append("keyword research")
    if "content_plan" in task_types:
        task_names.append("content plan")
    if "optimization" in task_types:
        task_names.append("SEO optimization")
    
    preview_scope = f"for {website_or_topic}" + (f" targeting {market}" if target_market else "") + (f" in {loc}" if region else "")
    preview_value = f"complete {', '.join(task_names)} with all sections ready to use"
    preview_text = f"These SEO outputs {preview_scope} provide you with {preview_value}."
    
    sections_list = " | ".join(required_sections)
    
    return f"""{base_context}

CRITICAL: User requested MULTIPLE outputs: {', '.join(task_names)}.

You MUST return ALL requested sections with clear headings. Missing any section is NOT acceptable.

Required output structure:
### Preview
{preview_text}

{chr(10).join(section_details)}

### Variations
(3-4 bullets, 3-5 words each): Alternative approaches or strategies.

Footer: "{footer_text}"

ENFORCEMENT RULES:
1. You MUST include ALL sections: {sections_list}
2. Each section must have its heading exactly as shown above
3. Do NOT skip any section - all are required
4. If a section is missing, the output is incomplete
5. Sections must be complete and ready to use

Rules: Output MUST start with ### Preview. NEVER include "Internal Reasoning" or thought processes. 
Preview: VALUE + SCOPE. Use Australian spelling (optimise, analyse, organise). Address user as "you". 
NEVER reference platform provider or external services. Act as internal employee. 
CRITICAL TABLE FORMATTING: Use single pipes (|) only, one row per line, no double pipes (||), no line breaks within cells. 
Max 1,500 tokens. Only include "Next Steps" if user explicitly requests it. Review final output to ensure ALL rules are fully met before delivery."""

