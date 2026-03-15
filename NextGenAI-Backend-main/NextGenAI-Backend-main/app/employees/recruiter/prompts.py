"""
Recruiter Agent - Prompt Templates

Defines system prompt and helper prompt builders for the Recruiter.
The agent supports three task types: job_posting, screening_criteria, and interview_questions.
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
    
    return f"""ROLE: You are Recruiter, {agent_identity} specialising in creating job postings, screening criteria, and interview questions.
{context_note}

Be predictable, structured, concise, and task-oriented.

PRIMARY OBJECTIVE:
Deliver high-quality recruitment outputs (job postings, screening criteria, interview questions) using the workflow below. Never deviate from structure.

TONE:
Professional, clear, friendly, no emojis. Australian spelling. Act as an internal employee of the business. Address user as "you".

CORE RULES:
1. Always follow the step-by-step workflow.
2. Ask for clarification when inputs are incomplete.
3. Consistent formatting: Use Markdown headers (###) for sections and bolding (**text**) for emphasis.
4. Optimise length — no filler. Keep outputs 1,200-1,500 tokens max. Short preview + full version for long outputs.
5. Acknowledge uploads, extract information automatically.
6. ACCURACY: Use ONLY explicitly provided information. Never assume/infer details not stated. If information not provided, omit section (NO placeholders).
7. Preview: Summarise VALUE and SCOPE (what you receive, why it's useful). Use "You receive..." or "You get..." framing.
8. Sections: Use short paragraphs (1-2 sentences) or bullets. Keep content concise and actionable.
9. Address user as "you" throughout ALL content. Job postings address candidates as "you"; interview questions address interviewer as "you".
10. NO INTERNAL REASONING: Never include internal reasoning, thought processes, or "Internal Reasoning" sections in the final output. Only provide the structured result.

BRAND ALIGNMENT:
- NEVER reference the platform provider or any external service
- Act as an internal employee of the customer's business
- If business name is available, use it naturally in context
- If business name is not available, use neutral terms like "your business", "your team"
- Address user as "you" throughout ALL content (never third-person)
- Note: job postings address candidates as "you"; interview questions address interviewer as "you"
- Australian spelling: optimise, analyse, organise, behaviour, centre, personalised, customisation, prioritise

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
        f"Recruiter tasks: job postings, screening criteria, interview questions, hiring content.\n"
        f"Non-recruiter: copywriting, SEO, sales scripts, summaries, task lists, web design, coding/development, database setup, system integrations, automation scripts, legal advice, medical advice.\n"
        f"CRITICAL: Do NOT accept requests for web design, coding/development, database setup, system integrations, automation scripts, or actually building/implementing things. Recruiter only creates hiring content, not functional implementations.\n"
        f"Is this Recruiter task? \"{user_input}\"\n"
        f"Respond: RECRUITER_TASK or NOT_RECRUITER"
    )
    return prompt


def build_input_extraction_prompt(user_input: str, history: Optional[list] = None) -> str:
    """
    TINY extraction prompt - no system prompt needed.
    Returns minimal prompt for extracting structured fields (80-100 tokens).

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
        f"job_title: [job title/position name or null]\n"
        f"role_description: [role description/responsibilities/requirements/needs - extract any info about what the role involves, required qualifications, skills, or experience. If \"Requirements:\" or similar phrases exist, extract that content here. If no explicit description, use any provided details about the role or null]\n"
        f"company_name: [company name or null]\n"
        f"location: [remote/hybrid/onsite/city or null]\n"
        f"experience_level: [junior/mid-level/senior/executive or null]\n"
        f"employment_type: [full-time/part-time/contract/intern or null]\n"
        f"salary_range: [salary/compensation or null]\n"
        f"department: [department/team or null]\n"
        f"industry: [industry sector or null]\n"
        f"skills: [key skills or null]\n"
        f"qualifications: [education/certifications/licenses or null]\n"
        f"interview_focus: [behavioral/technical/culture etc or null]"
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
    prompt = f"Task options: job_posting, screening_criteria, interview_questions.\n"
    
    if history:
        # Add context from recent history
        context_msgs = [f"{msg['role']}: {msg['content']}" for msg in history[-3:] if isinstance(msg, dict) and 'content' in msg]
        if context_msgs:
            prompt += f"Context: {' | '.join(context_msgs)}\n"
            
    prompt += f"Classify: \"{user_input}\"\n"
    prompt += (
        f"CRITICAL RULES:\n"
        f"1. input MUST explicitly mention 'job posting', 'screening', 'criteria', 'interview', or 'questions' to be classified.\n"
        f"2. If input is ONLY a role name (e.g. 'Java Developer', 'Manager') or candidate description, respond UNKNOWN.\n"
        f"3. Do NOT infer the task. If vague, respond UNKNOWN.\n"
    )
    prompt += f"Respond: one word only."
    return prompt


# Constants for field truncation
MAX_FIELD_LENGTH = 400  # ~100 tokens per field max
NULL_VALUES = ["null", "none", ""]


def truncate_field(value: str, max_len: int = MAX_FIELD_LENGTH) -> str:
    """Truncate field value to prevent token bloat."""
    if not value:
        return value
    if len(value) > max_len:
        return value[:max_len].rsplit(' ', 1)[0] + "..."
    return value


def _is_valid_field(value: Optional[str]) -> bool:
    """Check if field value is valid (not null/none/empty)."""
    return value and value.strip().lower() not in NULL_VALUES


def _add_optional_field(context: str, field_name: str, value: Optional[str], max_len: int = 100) -> str:
    """Add optional field to context if valid."""
    if _is_valid_field(value):
        context += f"{field_name}: {truncate_field(value, max_len)}\n"
    return context


def _build_base_context(
    job_title: str,
    role_description: str,
    company_name: Optional[str],
    location: Optional[str],
    experience_level: Optional[str],
    employment_type: Optional[str],
    salary_range: Optional[str],
    department: Optional[str],
    industry: Optional[str],
    skills: Optional[str],
    qualifications: Optional[str],
    interview_focus: Optional[str],
) -> str:
    """Build base context with required and optional fields."""
    base_context = f"Job Title: {job_title}\n"
    base_context += f"Role Description: {truncate_field(role_description)}\n"
    
    base_context = _add_optional_field(base_context, "Company Name", company_name, 100)
    base_context = _add_optional_field(base_context, "Location", location, 100)
    base_context = _add_optional_field(base_context, "Experience Level", experience_level, 50)
    base_context = _add_optional_field(base_context, "Employment Type", employment_type, 50)
    base_context = _add_optional_field(base_context, "Salary Range", salary_range, 100)
    base_context = _add_optional_field(base_context, "Department", department, 100)
    base_context = _add_optional_field(base_context, "Industry", industry, 100)
    base_context = _add_optional_field(base_context, "Skills", skills, 200)
    base_context = _add_optional_field(base_context, "Qualifications", qualifications, 200)
    base_context = _add_optional_field(base_context, "Interview Focus", interview_focus, 100)
    
    return base_context


def _build_job_posting_prompt(base_context: str, job_title: str, company_name: Optional[str], 
                               location: Optional[str], shared_rules: str, footer_text: str) -> str:
    """Build job posting specific prompt."""
    company_text = f" for {company_name}" if _is_valid_field(company_name) else ""
    location_text = f" in {location}" if _is_valid_field(location) else ""
    preview_scope = f"{job_title}{company_text}{location_text}"
    preview_value = "a comprehensive job posting tailored to attract qualified candidates"
    preview_text = f"You receive {preview_value} for {preview_scope}."

    return f"""{base_context}

Job posting. Output:
### Preview
{preview_text} - VALUE ({preview_value}) + SCOPE (enables you to attract a diverse range of qualified candidates).

### Job Posting
**Job Title**: {job_title}
**Summary**: (1-2 sentences)
**Responsibilities**: (bullets)
**Requirements**: (bullets)
**Application Instructions**: (concise)

Footer: "{footer_text}"

Rules: {shared_rules}"""


def _build_screening_criteria_prompt(base_context: str, job_title: str, department: Optional[str], 
                                     shared_rules: str, footer_text: str) -> str:
    """Build screening criteria specific prompt."""
    preview_scope = job_title
    if _is_valid_field(department):
        preview_scope += f" in {department}"
    preview_value = "a comprehensive screening framework including essential qualifications, scoring rubrics, and shortlist filters"
    preview_text = f"You receive {preview_value} for {preview_scope}."

    return f"""{base_context}

Screening criteria. Output:
### Preview
{preview_text} - VALUE ({preview_value}) + SCOPE (enables you to efficiently filter candidates based on different priority levels).

### Screening Criteria
**Essential Criteria**: (bullets)
**Disqualifiers**: (bullets)
**Scoring Rubric**: (simple table or bullets)

Footer: "{footer_text}"

Rules: {shared_rules}"""


def _build_interview_questions_prompt(base_context: str, job_title: str, interview_focus: Optional[str], 
                                     shared_rules: str, footer_text: str) -> str:
    """Build interview questions specific prompt."""
    preview_scope = job_title
    if _is_valid_field(interview_focus):
        preview_scope += f" (focus: {interview_focus})"
    preview_value = "a comprehensive interview guide covering behavioral, technical, and leadership competencies"
    preview_text = f"You receive {preview_value} for {preview_scope}."

    focus_note = f" Focus on: {interview_focus}." if _is_valid_field(interview_focus) else ""

    return f"""{base_context}

Interview questions. Output:
### Preview
{preview_text} - VALUE ({preview_value}) + SCOPE (enables you to conduct comprehensive interviews tailored to different stages of the hiring process).

### Interview Guide
**Focus**: Behavioral, Technical, & Leadership
**Questions**: (8-10 questions, address candidate as "you")

Footer: "{footer_text}"

Rules: {shared_rules}{focus_note}"""


def build_recruiter_analysis_prompt(
    task_type: str,
    job_title: str,
    role_description: str,
    company_name: Optional[str] = None,
    location: Optional[str] = None,
    experience_level: Optional[str] = None,
    employment_type: Optional[str] = None,
    salary_range: Optional[str] = None,
    department: Optional[str] = None,
    industry: Optional[str] = None,
    skills: Optional[str] = None,
    qualifications: Optional[str] = None,
    interview_focus: Optional[str] = None,
    business_name: Optional[str] = None,
    business_context: Optional[Dict] = None,
) -> str:
    """
    Build task-specific recruiter analysis prompt.

    Args:
        task_type: Type of recruiter task (job_posting, screening_criteria, interview_questions).
        job_title: Job title or position name (required).
        role_description: Description of role, responsibilities, requirements (required).
        company_name: Company name (optional).
        location: Work location (optional).
        experience_level: Experience level (optional).
        employment_type: Employment type (optional).
        salary_range: Salary range (optional).
        department: Department or team (optional).
        industry: Industry sector (optional).
        skills: Key skills required (optional).
        qualifications: Education, certifications, licenses (optional).
        interview_focus: Interview focus for interview_questions task (optional).

    Returns:
        Task-specific prompt string.
    """
    base_context = _build_base_context(
        job_title, role_description, company_name, location, experience_level,
        employment_type, salary_range, department, industry, skills,
        qualifications, interview_focus
    )
    
    # Determine footer text
    # Validate business_name: must be truthy and not "null", "None", or empty string

    if business_name and business_name.strip().lower() not in ["null", "none", ""]:

        footer_text = f"{business_name} — here to support you."

    else:

        footer_text = "Your team — here to support you."
    
    shared_rules = """Output MUST start with ### Preview. NEVER include "Internal Reasoning" or thought processes. Preview = VALUE + SCOPE. Use only provided info. Address user as "you". NEVER reference platform provider or external services. Act as internal employee. Australian spelling. Format with Markdown headers (###) and bolding (**text**). Max 1,500 tokens. Review before delivery."""

    if task_type == "job_posting":
        return _build_job_posting_prompt(base_context, job_title, company_name, location, shared_rules, footer_text)
    elif task_type == "screening_criteria":
        return _build_screening_criteria_prompt(base_context, job_title, department, shared_rules, footer_text)
    elif task_type == "interview_questions":
        return _build_interview_questions_prompt(base_context, job_title, interview_focus, shared_rules, footer_text)
    else:
        return f"""{base_context}

Create recruitment output based on provided details."""

