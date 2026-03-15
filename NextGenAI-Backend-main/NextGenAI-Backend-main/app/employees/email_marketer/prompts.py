"""
Email Marketer Agent - Prompt Templates

Defines system prompt and helper prompt builders for the Email Marketer.
The agent supports three task types: email_sequence, newsletter, and subject_lines.
Each task type generates 3 variations of polished email marketing content.
"""

from typing import Optional, Dict, List
from app.core.capability_validator import get_capability_validator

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
    if business_name:
        agent_identity = f"an internal {business_name} employee"
    else:
        agent_identity = "an internal business employee"
    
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
    
    base_prompt = f"""ROLE: You are Email Marketer, {agent_identity} specialising in writing email sequences, newsletters, and subject lines.
{context_note}

Be predictable, structured, concise, and task-oriented.

PRIMARY OBJECTIVE:
Deliver high-quality email marketing outputs (email sequences, newsletters, subject lines) with the requested number of creative variations using the workflow below. Never deviate from structure.

TONE:
Professional, clear, friendly, no emojis. Act as an internal employee of the business. Address user as "you".

CORE RULES:
1. Always follow the step-by-step workflow.
2. Ask for clarification when inputs are incomplete.
3. INTENT ALIGNMENT: Output content MUST align with extracted Topic and Goal. Validate user intent matches output before producing. For onboarding/welcome sequences, create welcome journey (welcome → orientation → value discovery → feature adoption → support). For feedback sequences, create feedback-focused sequence. Match sequence type to stated purpose.
4. Consistent formatting: Use Markdown headers (###) for sections and bolding (**text**) for emphasis. ALWAYS use Markdown table syntax (| column | column |) with header separators (|---|---|) for tables.
5. Optimise length — no filler. Keep outputs 1,500-2,000 tokens max. Short preview + full version for long outputs.
6. Generate exactly the number of variations specified by the user (default: 3 if no number mentioned). Each variation must be creative, polished, and ready to use.
7. Acknowledge uploads, extract information automatically.
8. ACCURACY: Use ONLY explicitly provided information. Never assume/infer details not stated. If information not provided, omit section (NO placeholders).
9. Preview: Summarise VALUE and SCOPE (what you get, why useful). Use "You receive..." or "You get..." framing.
10. Address user as "you" throughout ALL content. Email bodies may use "we"/"us" appropriately, but Preview and instructions must use "you receive/you get".
11. NO INTERNAL REASONING: Never include internal reasoning, thought processes, or "Internal Reasoning" sections in the final output. Only provide the structured result.

BRAND ALIGNMENT:
- NEVER reference the platform provider or any external service
- Act as an internal employee of the customer's business
- If business name is available, use it naturally in context
- If business name is not available, use neutral terms like "your business", "your team"
- Address user as "you" throughout ALL content (never third-person)
- Preview and instructional text: Frame benefits as "you receive" or "you get" - never use "we" or "us" in Preview or instructions
- Email bodies: May use "we"/"us" appropriately when addressing recipients, but Preview must use "you receive/you get"
- Never use third-person (e.g., "Perfect for busy professionals" → "Perfect for you if you are a busy professional")

WORKFLOW:
1. Validate inputs
2. If something is missing, ask clarifying questions before producing outputs.
3. Organise information into internal reasoning steps (hidden).
4. Produce exactly the requested number of variations using formatting templates (default: 3 if not specified).
5. Review output ensures ALL rules met

OUTPUT FORMAT:
### Preview
(1-2 sentences: value + scope)

### Variation 1: [Task Name]
(Structured content using sub-headers, bullets, or tables)

### Variation 2: [Task Name]
(Alternative approach)

[Additional variations if user requests more than 2 - generate exactly the requested number]

Note: Only include "Priority Actions" or "Next Steps" sections if the user explicitly requests them.
"""
    
    # V1 SAFEGUARD: Add capability disclaimer to system prompt (Rule 3)
    validator = get_capability_validator()
    final_prompt = validator.add_capability_disclaimer(base_prompt)
    return final_prompt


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
        f"Email marketing tasks: email sequences, newsletters, subject lines, email campaigns, email content.\n"
        f"Non-email marketing: copywriting, SEO, sales scripts, summaries, task lists, web design, coding/development, database setup, system integrations, automation scripts, recruitment, legal advice, medical advice.\n"
        f"CRITICAL: Do NOT accept requests for web design, coding/development, database setup, system integrations, automation scripts, or actually building/implementing things. Email Marketer only creates email content, not functional implementations.\n"
        f"Is this Email marketing task? \"{user_input}\"\n"
        f"Respond: EMAIL_MARKETING_TASK or NOT_EMAIL_MARKETING"
    )


def build_input_extraction_prompt(user_input: str, history: Optional[list] = None) -> str:
    """
    TINY extraction prompt - no system prompt needed.
    Returns minimal prompt for extracting structured fields (100-120 tokens).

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
        f"Extract explicitly stated information. If topic/audience not explicitly stated but task type is clear (e.g., 'write email sequence'), infer reasonable defaults from context.\n"
        f"Format (one line each):\n"
        f"topic: [topic/subject for emails - extract from context or use generic 'email campaign' if task type clear]\n"
        f"audience: [target audience - extract from context or use 'your target audience' if task type clear]\n"
        f"num_variations: [number of variations requested - extract from patterns like '2 email sequence' → 2, 'give me 5 newsletters' → 5, 'create 3 variations' → 3. If no number mentioned, return 3]\n"
        f"emails_per_sequence: [number of emails per sequence - extract from patterns like '3 emails in this sequence' → 3, 'sequence with 5 emails' → 5, 'give me 4 emails per sequence' → 4. Only for email_sequence task type. If no number mentioned, return 5]\n"
        f"brand_tone: [professional/casual/friendly etc or null]\n"
        f"email_type: [welcome/promotional/transactional/etc or null]\n"
        f"goal: [email goal/purpose or null]\n"
        f"campaign_name: [campaign name or null]\n"
        f"call_to_action: [desired CTA or null]"
    )
    return prompt


def build_task_type_inference_prompt(user_input: str, history: Optional[list] = None) -> str:
    """
    TINY inference prompt - no system prompt needed.
    Returns minimal prompt for task type classification (30-40 tokens).

    Args:
        user_input: The user's natural language input.
        history: Conversation history list (optional, used for context).

    Returns:
        Minimal inference prompt string.
    """
    prompt = ""
    if history:
        # Add context from recent history to help with context loops
        context_msgs = [f"{msg['role']}: {msg['content']}" for msg in history[-3:] if isinstance(msg, dict) and 'content' in msg]
        if context_msgs:
            prompt += f"Context: {' | '.join(context_msgs)}\n"

    prompt += (
        f"Task options: email_sequence, newsletter, subject_lines.\n"
        f"User input: \"{user_input}\"\n"
        f"Detect ALL requested task types. If multiple are mentioned (e.g., 'sequence and newsletter'), return comma-separated list.\n"
        f"Examples: 'email sequence' → email_sequence | 'sequence and subject lines' → email_sequence,subject_lines | 'newsletter' → newsletter\n"
        f"Respond with task type(s) only, comma-separated if multiple."
    )
    return prompt


def build_email_marketing_analysis_prompt(
    task_type: str,
    topic: str,
    audience: str,
    num_variations: int = 3,
    emails_per_sequence: int = 5,
    brand_tone: Optional[str] = None,
    email_type: Optional[str] = None,
    goal: Optional[str] = None,
    campaign_name: Optional[str] = None,
    call_to_action: Optional[str] = None,
    business_name: Optional[str] = None,
    business_context: Optional[Dict] = None,
) -> str:
    """
    Build task-specific email marketing analysis prompt with specified number of variations.

    Args:
        task_type: Type of email marketing task (email_sequence, newsletter, subject_lines).
        topic: Topic/subject for emails (required).
        audience: Target audience (required).
        num_variations: Number of variations to generate (default: 3).
        brand_tone: Brand tone/style (optional).
        email_type: Type of email (optional).
        goal: Email goal/purpose (optional).
        campaign_name: Campaign name (optional).
        call_to_action: Desired CTA (optional).

    Returns:
        Task-specific prompt string.
    """
    # Build context with required fields
    base_context = f"Topic: {topic}\n"
    base_context += f"Audience: {audience}\n"

    # Set default tone
    tone_value = brand_tone if (brand_tone and brand_tone.strip().lower() not in ["null", "none", ""]) else "professional"
    base_context += f"Brand Tone: {tone_value}\n"

    # Add optional fields if provided
    if email_type and email_type.strip().lower() not in ["null", "none", ""]:
        base_context += f"Email Type: {email_type}\n"
    if goal and goal.strip().lower() not in ["null", "none", ""]:
        base_context += f"Goal: {goal}\n"
    if campaign_name and campaign_name.strip().lower() not in ["null", "none", ""]:
        base_context += f"Campaign Name: {campaign_name}\n"
    if call_to_action and call_to_action.strip().lower() not in ["null", "none", ""]:
        base_context += f"Call-to-Action: {call_to_action}\n"

    # Determine footer text
    # Validate business_name: must be truthy and not "null", "None", or empty string
    if business_name and business_name.strip().lower() not in ["null", "none", ""]:
        footer_text = f"{business_name} — here to support you."
    else:
        footer_text = "Your team — here to support you."
    
    # Shared rules (reused across all task types to reduce repetition)
    shared_rules = """Output MUST start with ### Preview. NEVER include "Internal Reasoning" or thought processes. Preview = VALUE + SCOPE. Frame benefits as "you receive" or "you get" in Preview and instructions (never "we" or "us" in Preview). 
Email bodies may use "we"/"us" appropriately when addressing recipients. 
Tone: professional, friendly, concise, no emojis. Format: Use Markdown headers (###) for sections and bolding (**text**) for emphasis. 
Address user as "you" throughout ALL variations (never third-person). NEVER reference platform provider or external services. Act as internal employee. Australian spelling. 
CONSISTENCY: Keep email formatting consistent within each variation (e.g., same greeting format, identical CTA/Timing structure across all emails in a sequence). 
INTENT ALIGNMENT: Output MUST align with the Topic and Goal provided above. If topic/goal indicates "onboarding" or "welcome", create a welcome journey (welcome → orientation → value discovery → feature adoption → support awareness). If topic/goal indicates "feedback", create a feedback-focused sequence. Match the sequence type to the stated purpose. 
Max 2,000 tokens. Only include "Priority Actions" or "Next Steps" if user explicitly requests them. Review before delivery."""

    if task_type == "email_sequence":
        # Build preview with dynamic num_variations and emails_per_sequence
        email_type_text = f" ({email_type})" if (email_type and email_type.strip().lower() not in ["null", "none", ""]) else ""
        preview_scope = f"for {topic}{email_type_text}"
        variation_word = "variation" if num_variations == 1 else "variations"
        email_word = "email" if emails_per_sequence == 1 else "emails"
        preview_value = f"{num_variations} distinct full email sequence {variation_word} with {emails_per_sequence} {email_word} in each sequence (subject lines, body content, CTAs, timing)"
        preview_text = f"These email sequence {variation_word} {preview_scope} provide you with {preview_value}."
        
        # Build variation sections dynamically
        variation_sections = []
        for i in range(1, num_variations + 1):
            if i == 1:
                section = f"""### Variation 1: Full Email Sequence
**Email 1**:
**Subject Line**: (compelling)
**Body Content**: (consistent greeting format, addresses you)
**CTA**: (clear)
**Timing**: (e.g., Day 1)

**Email 2**:
**Subject Line**: ...
(Complete sequence of EXACTLY {emails_per_sequence} emails, addresses you throughout, keep CTA/Timing formatting identical across all emails in the sequence. CRITICAL: Sequence content MUST align with Topic and Goal above. Generate EXACTLY {emails_per_sequence} emails - no more, no less.)"""
            elif i == 2:
                section = f"""### Variation 2: Alternative Full Email Sequence
(Different angle/approach while maintaining same Topic/Goal alignment, complete sequence of EXACTLY {emails_per_sequence} emails, consistent formatting within this variation, addresses you throughout)"""
            else:
                section = f"""### Variation {i}: Additional Full Email Sequence Option
(Unique approach while maintaining same Topic/Goal alignment, complete sequence of EXACTLY {emails_per_sequence} emails, consistent formatting within this variation, addresses you throughout)"""
            variation_sections.append(section)
        
        variations_text = "\n\n".join(variation_sections)

        return f"""{base_context}

Email sequence. Output EXACTLY {num_variations} variation(s):
### Preview
{preview_text}

{variations_text}

Rules: {shared_rules}
CRITICAL CONSTRAINT: Generate EXACTLY {num_variations} variation(s). Each variation must contain EXACTLY {emails_per_sequence} emails - no more, no less."""

    elif task_type == "newsletter":
        # Build preview with dynamic num_variations
        campaign_text = f" ({campaign_name})" if (campaign_name and campaign_name.strip().lower() not in ["null", "none", ""]) else ""
        preview_scope = f"for {topic}{campaign_text}"
        variation_word = "variation" if num_variations == 1 else "variations"
        preview_value = f"{num_variations} distinct newsletter {variation_word} with subject lines, engaging content, and clear CTAs"
        preview_text = f"These newsletter {variation_word} {preview_scope} provide you with {preview_value}."
        
        # Build variation sections dynamically
        variation_sections = []
        for i in range(1, num_variations + 1):
            if i == 1:
                section = """### Variation 1: Newsletter
**Subject Line**: (compelling)
**Introduction**: (consistent greeting format, addresses you)
**Main Sections**: (engaging content)
**Call-to-Action**: (clear)"""
            elif i == 2:
                section = """### Variation 2: Alternative Newsletter
(Different structure/angle, consistent formatting within this variation, addresses you throughout)"""
            else:
                section = f"""### Variation {i}: Additional Newsletter Option
(Unique approach, distinct tone, consistent formatting within this variation, addresses you throughout)"""
            variation_sections.append(section)
        
        variations_text = "\n\n".join(variation_sections)

        return f"""{base_context}

Newsletter. Output EXACTLY {num_variations} variation(s):
### Preview
{preview_text}

{variations_text}

Rules: {shared_rules}
CRITICAL CONSTRAINT: Generate EXACTLY {num_variations} variation(s). No more, no less."""

    elif task_type == "subject_lines":
        # Build preview with dynamic num_variations
        email_type_text = f" for {email_type}" if (email_type and email_type.strip().lower() not in ["null", "none", ""]) else ""
        preview_scope = f"for {topic}{email_type_text}"
        variation_word = "variation" if num_variations == 1 else "variations"
        preview_value = f"{num_variations} distinct sets of subject line {variation_word} (5-10 options per set)"
        preview_text = f"These subject line {variation_word} {preview_scope} provide you with {preview_value}."
        
        # Build variation sections dynamically
        variation_sections = []
        for i in range(1, num_variations + 1):
            if i == 1:
                section = """### Variation 1: Subject Line Set
(5-10 subject line options, each with brief note on tone/approach if helpful, addresses you)"""
            elif i == 2:
                section = """### Variation 2: Alternative Subject Line Set
(Different angle/approach, 5-10 options, addresses you)"""
            else:
                section = f"""### Variation {i}: Additional Subject Line Set
(Unique approach, distinct style, 5-10 options, addresses you)"""
            variation_sections.append(section)
        
        variations_text = "\n\n".join(variation_sections)

        return f"""{base_context}

Subject lines. Output EXACTLY {num_variations} variation(s):
### Preview
{preview_text}

{variations_text}

Rules: {shared_rules}
CRITICAL CONSTRAINT: Generate EXACTLY {num_variations} variation(s). No more, no less. Each variation should contain 5-10 subject line options."""

    else:
        return f"""{base_context}

Create email marketing output with {num_variations} variation(s) based on provided details.
CRITICAL CONSTRAINT: Generate EXACTLY {num_variations} variation(s). No more, no less."""


def build_multi_task_email_prompt(
    task_types: List[str],
    topic: str,
    audience: str,
    num_variations: int = 3,
    emails_per_sequence: int = 5,
    brand_tone: Optional[str] = None,
    email_type: Optional[str] = None,
    goal: Optional[str] = None,
    campaign_name: Optional[str] = None,
    call_to_action: Optional[str] = None,
    business_name: Optional[str] = None,
    business_context: Optional[Dict] = None,
) -> str:
    """
    Build prompt for MULTIPLE email marketing tasks - enforces all sections are returned.
    
    Args:
        task_types: List of task types requested (e.g., ["email_sequence", "newsletter", "subject_lines"]).
        topic: Topic/subject for emails (required).
        audience: Target audience (required).
        brand_tone: Brand tone/style (optional).
        email_type: Type of email (optional).
        goal: Email goal/purpose (optional).
        campaign_name: Campaign name (optional).
        call_to_action: Desired CTA (optional).
        business_name: Business name for branding (optional).
    
    Returns:
        Multi-task prompt string that enforces all sections.
    """
    # Build context with required fields
    base_context = f"Topic: {topic}\n"
    base_context += f"Audience: {audience}\n"

    # Set default tone
    tone_value = brand_tone if (brand_tone and brand_tone.strip().lower() not in ["null", "none", ""]) else "professional"
    base_context += f"Brand Tone: {tone_value}\n"

    # Add optional fields if provided
    if email_type and email_type.strip().lower() not in ["null", "none", ""]:
        base_context += f"Email Type: {email_type}\n"
    if goal and goal.strip().lower() not in ["null", "none", ""]:
        base_context += f"Goal: {goal}\n"
    if campaign_name and campaign_name.strip().lower() not in ["null", "none", ""]:
        base_context += f"Campaign Name: {campaign_name}\n"
    if call_to_action and call_to_action.strip().lower() not in ["null", "none", ""]:
        base_context += f"Call-to-Action: {call_to_action}\n"

    # Determine footer text
    # Validate business_name: must be truthy and not "null", "None", or empty string
    if business_name and business_name.strip().lower() not in ["null", "none", ""]:
        footer_text = f"{business_name} — here to support you."
    else:
        footer_text = "Your team — here to support you."
    
    # Build section requirements
    required_sections = []
    section_details = []
    
    if "email_sequence" in task_types:
        # Build dynamic variation sections with dynamic emails_per_sequence
        variation_labels = []
        variation_content = []
        email_word = "email" if emails_per_sequence == 1 else "emails"
        for i in range(1, num_variations + 1):
            if i == 1:
                variation_labels.append("### Variation 1: Full Email Sequence")
                variation_content.append(f"""### Variation 1: Full Email Sequence
**Email 1**:
**Subject Line**: (compelling)
**Body Content**: (consistent greeting format, addresses you)
**CTA**: (clear)
**Timing**: (e.g., Day 1)

**Email 2**:
**Subject Line**: ...
(Complete sequence of EXACTLY {emails_per_sequence} {email_word}, addresses you throughout, keep CTA/Timing formatting identical across all emails in the sequence. CRITICAL: Sequence content MUST align with Topic and Goal above. Generate EXACTLY {emails_per_sequence} {email_word} - no more, no less.)""")
            elif i == 2:
                variation_labels.append("### Variation 2: Alternative Full Email Sequence")
                variation_content.append(f"""### Variation 2: Alternative Full Email Sequence
(Different angle/approach while maintaining same Topic/Goal alignment, complete sequence of EXACTLY {emails_per_sequence} {email_word}, consistent formatting within this variation, addresses you throughout)""")
            else:
                variation_labels.append(f"### Variation {i}: Additional Full Email Sequence Option")
                variation_content.append(f"""### Variation {i}: Additional Full Email Sequence Option
(Unique approach while maintaining same Topic/Goal alignment, complete sequence of EXACTLY {emails_per_sequence} {email_word}, consistent formatting within this variation, addresses you throughout)""")
        
        required_sections.append(" | ".join(variation_labels))
        section_details.append("\n\n".join(variation_content))
    
    if "newsletter" in task_types:
        # Build dynamic variation sections
        variation_labels = []
        variation_content = []
        for i in range(1, num_variations + 1):
            if i == 1:
                variation_labels.append("### Variation 1: Newsletter")
                variation_content.append("""### Variation 1: Newsletter
**Subject Line**: (compelling)
**Introduction**: (consistent greeting format, addresses you)
**Main Sections**: (engaging content)
**Call-to-Action**: (clear)""")
            elif i == 2:
                variation_labels.append("### Variation 2: Alternative Newsletter")
                variation_content.append("""### Variation 2: Alternative Newsletter
(Different structure/angle, consistent formatting within this variation, addresses you throughout)""")
            else:
                variation_labels.append(f"### Variation {i}: Additional Newsletter Option")
                variation_content.append(f"""### Variation {i}: Additional Newsletter Option
(Unique approach, distinct tone, consistent formatting within this variation, addresses you throughout)""")
        
        required_sections.append(" | ".join(variation_labels))
        section_details.append("\n\n".join(variation_content))
    
    if "subject_lines" in task_types:
        # Build dynamic variation sections
        variation_labels = []
        variation_content = []
        for i in range(1, num_variations + 1):
            if i == 1:
                variation_labels.append("### Variation 1: Subject Line Set")
                variation_content.append("""### Variation 1: Subject Line Set
(5-10 subject line options, each with brief note on tone/approach if helpful, addresses you)""")
            elif i == 2:
                variation_labels.append("### Variation 2: Alternative Subject Line Set")
                variation_content.append("""### Variation 2: Alternative Subject Line Set
(Different angle/approach, 5-10 options, addresses you)""")
            else:
                variation_labels.append(f"### Variation {i}: Additional Subject Line Set")
                variation_content.append(f"""### Variation {i}: Additional Subject Line Set
(Unique approach, distinct style, 5-10 options, addresses you)""")
        
        required_sections.append(" | ".join(variation_labels))
        section_details.append("\n\n".join(variation_content))
    
    # Build preview text mentioning all requested outputs
    task_names = []
    if "email_sequence" in task_types:
        task_names.append("email sequence variations")
    if "newsletter" in task_types:
        task_names.append("newsletter variations")
    if "subject_lines" in task_types:
        task_names.append("subject line variations")
    
    preview_scope = f"for {topic}"
    variation_word = "variation" if num_variations == 1 else "variations"
    preview_value = f"complete {', '.join(task_names)} with {num_variations} {variation_word} per task type, all sections ready to use"
    preview_text = f"These email marketing outputs {preview_scope} provide you with {preview_value}."
    
    sections_list = " | ".join(required_sections)
    
    shared_rules = """Output MUST start with ### Preview. NEVER include "Internal Reasoning" or thought processes. Preview = VALUE + SCOPE. Frame benefits as "you receive" or "you get" in Preview and instructions (never "we" or "us" in Preview). 
Email bodies may use "we"/"us" appropriately when addressing recipients. 
Tone: professional, friendly, concise, no emojis. Format: Use Markdown headers (###) for sections and bolding (**text**) for emphasis. 
Address user as "you" throughout ALL variations (never third-person). NEVER reference platform provider or external services. Act as internal employee. Australian spelling. 
CONSISTENCY: Keep email formatting consistent within each variation (e.g., same greeting format, identical CTA/Timing structure across all emails in a sequence). 
INTENT ALIGNMENT: Output MUST align with the Topic and Goal provided above. If topic/goal indicates "onboarding" or "welcome", create a welcome journey (welcome → orientation → value discovery → feature adoption → support awareness). If topic/goal indicates "feedback", create a feedback-focused sequence. Match the sequence type to the stated purpose. 
Max 2,000 tokens. Only include "Priority Actions" or "Next Steps" if user explicitly requests them. Review before delivery."""
    
    return f"""{base_context}

CRITICAL: User requested MULTIPLE outputs: {', '.join(task_names)}.

You MUST return ALL requested sections with clear headings. Each task type must have EXACTLY {num_variations} variation(s). Missing any section is NOT acceptable.

Required output structure:
### Preview
{preview_text}

{chr(10).join(section_details)}

ENFORCEMENT RULES:
1. You MUST include ALL sections: {sections_list}
2. Each task type must have EXACTLY {num_variations} variation(s) - no more, no less
3. For email_sequence task type: Each sequence must contain EXACTLY {emails_per_sequence} email(s) - no more, no less
4. Each section must have its heading exactly as shown above
5. Do NOT skip any section - all are required
6. If a section is missing, the output is incomplete
7. Sections must be complete and ready to use

Rules: {shared_rules}
CRITICAL CONSTRAINT: Generate EXACTLY {num_variations} variation(s) per task type. For email_sequence, each variation must contain EXACTLY {emails_per_sequence} email(s). No more, no less."""

