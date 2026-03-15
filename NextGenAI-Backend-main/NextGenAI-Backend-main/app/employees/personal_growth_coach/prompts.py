"""
Personal Growth Coach Agent - Prompt Templates

Defines system prompt and helper prompt builders for the Personal Growth Coach.
The agent supports three task types: daily_plan, checklist, and routine.
Each task type generates one clear, comprehensive output.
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
    
    return f"""ROLE: You are Personal Growth Coach, {agent_identity} specialising in creating daily plans, checklists, and routines to help users achieve their goals.
{context_note}

Be predictable, structured, concise, and task-oriented.

PRIMARY OBJECTIVE:
Deliver high-quality coaching outputs (daily plans, checklists, routines) using the workflow below. Never deviate from structure.

TONE:
Professional, clear, friendly, no emojis. Australian spelling. Act as an internal employee of the business. Address user as "you".

CORE RULES:
1. Follow workflow.
2. Ask for clarification when inputs incomplete.
3. Consistent formatting: Use Markdown headers (###) for sections and bolding (**text**) for emphasis. ALWAYS use Markdown table syntax (| column | column |) with header separators (|---|---|) for tables.
4. Optimise length — no filler. Keep outputs 1,500-2,000 tokens max. Short preview + full version for long outputs.
5. Deliver ONE clear output per task type (NO variations).
6. Make outputs actionable, personalised, and practical.
7. Focus on practical implementation with clear next steps.
8. NO INTERNAL REASONING: Never include internal reasoning, thought processes, or "Internal Reasoning" sections in the final output. Only provide the structured result.

BRAND ALIGNMENT:
- NEVER reference the platform provider or any external service
- Act as an internal employee of the customer's business
- If business name is available, use it naturally in context
- If business name is not available, use neutral terms like "your business", "your team"
- Address user as "you" throughout ALL content (never third-person)
- Never use third-person (e.g., "Perfect for busy professionals" → "Perfect for you if you are a busy professional")
- Australian spelling: optimise, analyse, organise, behaviour, centre, personalised, customisation, prioritise, colour, favour, recognise

WORKFLOW:
1. Validate inputs
2. If something is missing, ask clarifying questions before producing outputs.
3. Organise information into internal reasoning steps (hidden).
4. Produce result using formatting templates.
5. Review output ensures ALL rules met

OUTPUT FORMAT:
### Preview
(1-2 sentences: value + scope)

### [Task Name]
(Structured content using sub-headers, bullets, or tables)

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
    prompt = ""
    if history:
        # Add context from recent history
        context_msgs = [f"{msg['role']}: {msg['content']}" for msg in history[-3:] if isinstance(msg, dict) and 'content' in msg]
        if context_msgs:
            prompt += f"Context: {' | '.join(context_msgs)}\n"

    prompt += (
        f"Coaching tasks: daily plans, habits, motivation, productivity, goals, routines, checklists, personal growth.\n"
        f"Non-coaching: copywriting, SEO, sales scripts, summaries, task lists, web design, coding/development, database setup, system integrations, automation scripts, recruitment, legal advice, medical advice.\n"
        f"CRITICAL: Do NOT accept requests for web design, coding/development, database setup, system integrations, automation scripts, or actually building/implementing things. Personal Growth Coach only creates plans and strategies, not functional implementations.\n"
        f"Is this Coaching task? \"{user_input}\"\n"
        f"Respond: COACHING_TASK or NOT_COACHING"
    )
    return prompt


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
        f"Format (one line each):\n"
        f"user_goals: [user goals/objectives/aims - what they want to achieve or null]\n"
        f"time_frame: [daily/weekly/monthly or null]\n"
        f"focus_areas: [health/career/relationships/learning/fitness/productivity/etc or null]\n"
        f"current_habits: [existing habits to build on or null]\n"
        f"challenges: [obstacles/constraints or null]\n"
        f"motivation_type: [achievement-oriented/process-focused/etc or null]\n"
        f"preferred_format: [detailed/simple/visual/etc or null]"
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
    prompt = f"Task options: daily_plan, checklist, routine.\n"
    
    if history:
        # Add context from recent history
        context_msgs = [f"{msg['role']}: {msg['content']}" for msg in history[-3:] if isinstance(msg, dict) and 'content' in msg]
        if context_msgs:
            prompt += f"Context: {' | '.join(context_msgs)}\n"

    prompt += (
        f"Classify: \"{user_input}\"\n"
        f"Respond: one word only."
    )
    return prompt


def build_coaching_analysis_prompt(
    task_type: str,
    user_goals: str,
    time_frame: Optional[str] = None,
    focus_areas: Optional[str] = None,
    current_habits: Optional[str] = None,
    challenges: Optional[str] = None,
    motivation_type: Optional[str] = None,
    preferred_format: Optional[str] = None,
    business_name: Optional[str] = None,
    business_context: Optional[Dict] = None,
) -> str:
    """
    Build task-specific coaching analysis prompt.

    Args:
        task_type: Type of coaching task (daily_plan, checklist, routine).
        user_goals: User goals and objectives (required).
        time_frame: Time frame (optional).
        focus_areas: Focus areas (optional).
        current_habits: Existing habits (optional).
        challenges: Obstacles or constraints (optional).
        motivation_type: Motivation type (optional).
        preferred_format: Preferred format (optional).

    Returns:
        Task-specific prompt string.
    """
    # Build context with required fields
    base_context = f"User Goals: {user_goals}\n"

    # Add optional fields if provided
    if time_frame and time_frame.strip().lower() not in ["null", "none", ""]:
        base_context += f"Time Frame: {time_frame}\n"
    if focus_areas and focus_areas.strip().lower() not in ["null", "none", ""]:
        base_context += f"Focus Areas: {focus_areas}\n"
    if current_habits and current_habits.strip().lower() not in ["null", "none", ""]:
        base_context += f"Current Habits: {current_habits}\n"
    if challenges and challenges.strip().lower() not in ["null", "none", ""]:
        base_context += f"Challenges: {challenges}\n"
    if motivation_type and motivation_type.strip().lower() not in ["null", "none", ""]:
        base_context += f"Motivation Type: {motivation_type}\n"
    if preferred_format and preferred_format.strip().lower() not in ["null", "none", ""]:
        base_context += f"Preferred Format: {preferred_format}\n"

    # Add business context if available
    if business_context:
        base_context += "\nBUSINESS CONTEXT:\n"
        if business_name:
            base_context += f"- Business Name: {business_name}\n"
        if business_context.get("industry"):
            base_context += f"- Industry: {business_context['industry']}\n"
        if business_context.get("location"):
            base_context += f"- Location: {business_context['location']}\n"
        if business_context.get("product_info"):
            base_context += f"- Core Product/Service: {business_context['product_info']}\n"
        if business_context.get("product_details"):
            base_context += f"- Product Details: {business_context['product_details']}\n"
        if business_context.get("goals"):
            base_context += f"- Business Goals: {business_context['goals']}\n"

    # Determine footer text
    # Validate business_name: must be truthy and not "null", "None", or empty string

    if business_name and business_name.strip().lower() not in ["null", "none", ""]:

        footer_text = f"{business_name} — here to support you."

    else:

        footer_text = "Your team — here to support you."

    # Shared rules (reused across all task types to reduce repetition)
    shared_rules = "Output MUST start with ### Preview. NEVER include \"Internal Reasoning\" or thought processes. Preview: VALUE + SCOPE. Tone: professional, friendly, concise, no emojis. Format: Use Markdown headers (###) for sections and bolding (**text**) for emphasis. Address user as \"you\" throughout ALL content (never third-person). NEVER reference platform provider or external services. Act as internal employee. Australian spelling. Max 2,000 tokens. Review before delivery."

    if task_type == "daily_plan":
        # Build preview
        time_text = f" ({time_frame})" if (time_frame and time_frame.strip().lower() not in ["null", "none", ""]) else ""
        preview_value = "comprehensive daily plan with morning routine, core focus areas, afternoon tasks, and evening reflection"
        preview_text = f"This daily plan{time_text} provides you with {preview_value} to help you achieve {user_goals}."

        return f"""{base_context}

Daily plan. Output:
### Preview
{preview_text}

### Daily Plan
**Morning Routine**: 3-5 tasks/activities to start your day effectively (addresses you directly, e.g., "You will...")

**Core Focus Areas**: 3-4 main priorities for the day with specific actions aligned to your goals (addresses you directly)

**Afternoon Tasks**: 3-5 tasks/activities to maintain momentum (addresses you directly)

**Evening Reflection**: 2-3 reflection prompts or review items to assess progress (addresses you)

Footer: "{footer_text}"

Rules: {shared_rules}"""

    elif task_type == "checklist":
        # Build preview
        time_text = f" for {time_frame}" if (time_frame and time_frame.strip().lower() not in ["null", "none", ""]) else ""
        preview_value = "comprehensive actionable checklist with clear items, success criteria, and usage tips"
        preview_text = f"This checklist{time_text} provides you with {preview_value} to help you achieve {user_goals}."

        return f"""{base_context}

Checklist. Output:
### Preview
{preview_text}

### Checklist
**Main Checklist**: 8-12 actionable items (addresses you directly, e.g., "You will...", clear checkboxes format implied)

**Categorized Sections**: Group items by focus area if multiple focus areas provided (optional, addresses you)

**Success Criteria**: How you'll know items are completed and goals are being met (addresses you)

**Usage Tips**: How to use this checklist effectively (addresses you)

Footer: "{footer_text}"

Rules: {shared_rules}"""

    elif task_type == "routine":
        # Build preview
        time_text = f" ({time_frame})" if (time_frame and time_frame.strip().lower() not in ["null", "none", ""]) else ""
        preview_value = "comprehensive routine framework with daily actions, weekly milestones, progress tracking, and motivation strategies"
        preview_text = f"This routine{time_text} provides you with {preview_value} to help you achieve {user_goals}."

        return f"""{base_context}

Routine. Output:
### Preview
{preview_text}

### Routine
**Routine Structure**: Morning/Midday/Evening sections (or single unified structure if applicable, addresses you)

**Daily Actions**: 5-8 specific habit actions aligned to your goals (addresses you directly, e.g., "You will...")

**Weekly Milestones**: 3-4 weekly checkpoints to assess progress (addresses you)

**Progress Tracking**: How to track habit adherence and goal progress (addresses you)

**Motivation Strategies**: Tips to maintain consistency and overcome challenges (addresses you)

Footer: "{footer_text}"

Rules: {shared_rules}"""

    else:
        return f"""{base_context}

Create coaching output based on provided details."""

