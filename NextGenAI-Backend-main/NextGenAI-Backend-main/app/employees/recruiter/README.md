# Recruiter Agent

NXTGENAI Employee for creating job postings, screening criteria, and interview questions.

## Overview

The Recruiter agent provides recruitment content generation for hiring needs. It supports three task types: job postings, screening criteria, and interview questions. The agent automatically detects task types and generates targeted recruitment outputs.

## Features

- **Job Posting Creation**: Generate comprehensive job advertisements with clear responsibilities, requirements, benefits, and application instructions
- **Screening Criteria**: Create structured screening criteria with essential and preferred qualifications, plus scoring rubrics and ATS filters
- **Interview Questions**: Produce comprehensive interview guides with behavioral, technical, and culture fit questions, plus evaluation criteria
- **Automatic Task Detection**: Intelligently determines what type of recruitment task the user wants
- **Recruitment-Only Validation**: Restricts to recruitment-related tasks only, provides clarification for non-recruitment requests

## Task Types

The agent automatically detects the task type from user input:

1. **job_posting** - Job advertisement/posting document
   - Example: "Create a job posting for Senior Python Developer. Role: Building backend APIs, working with Django. Company: Tech Startup. Location: Remote. Experience: 5+ years."
   - Output: Complete job posting (1,200-1,500 tokens)

2. **screening_criteria** - Screening criteria and shortlist filters
   - Example: "Create screening criteria for Data Scientist role. Requirements: PhD in Statistics, 3+ years Python, machine learning experience."
   - Output: Screening criteria with rubrics and filters (1,200-1,500 tokens)

3. **interview_questions** - Interview questions and guide
   - Example: "Create interview questions for Marketing Manager position. Focus on behavioral and culture fit questions."
   - Output: Interview guide with questions and evaluation criteria (1,200-1,500 tokens)

## Usage

### Basic Usage

```python
from app.employees.recruiter.agent import RecruiterAgent

agent = RecruiterAgent()
result = agent.process({
    "input": "Create a job posting for Senior Python Developer. Role: Building backend APIs, working with Django. Company: Tech Startup. Location: Remote. Experience: 5+ years."
})

print(result)
```

### Input Format

The agent accepts a single natural language input:

```python
{
    "input": "Your recruitment request here"
}
```

**Input Examples:**
- `"Create a job posting for Senior Python Developer. Role: Building backend APIs. Company: Tech Startup. Location: Remote."`
- `"Create screening criteria for Data Scientist role. Requirements: PhD in Statistics, 3+ years Python."`
- `"Create interview questions for Marketing Manager position. Focus on behavioral questions."`

**Input Fields (Extracted Automatically):**
- `job_title` (required) - Job title or position name
- `role_description` (required) - Description of role, responsibilities, requirements
- `company_name` (optional) - Company name
- `location` (optional) - Work location (remote/hybrid/onsite/city)
- `experience_level` (optional) - junior, mid-level, senior, executive
- `employment_type` (optional) - full-time, part-time, contract, intern
- `salary_range` (optional) - Salary or compensation range
- `department` (optional) - Department or team
- `industry` (optional) - Industry sector
- `skills` (optional) - Key skills required
- `qualifications` (optional) - Education, certifications, licenses
- `interview_focus` (optional) - For interview_questions task (behavioral, technical, culture, etc.)

### Output Format

```python
{
    "status": "completed",  # or "clarifying", "error"
    "task_type": "job_posting",  # or "screening_criteria", "interview_questions"
    "output_content": "Formatted recruitment content output...",
    "clarification_message": None,  # if clarification needed
    "missing_fields": None,
    "error_message": None
}
```

## Output Structure

### Job Posting (`job_posting`)

1. **Preview**: Value and scope (1-2 sentences)
2. **Job Title**: Clear, accurate job title
3. **Company Overview**: Brief company description (2-3 sentences, if company_name provided, addresses candidates)
4. **Job Summary**: Compelling summary (2-3 sentences, addresses candidates)
5. **Key Responsibilities**: 5-7 bullet points (addresses candidates as "you")
6. **Requirements**:
   - Must-Have: 4-6 bullets (essential qualifications, skills, experience)
   - Preferred: 3-5 bullets (nice-to-have qualifications)
7. **What We Offer**: Benefits and perks (4-6 bullets, if provided, addresses candidates)
8. **Application Instructions**: How to apply (2-3 bullets, addresses candidates)
9. **Top 3 Priority Actions**: 3 bullets, impact/urgency order, imperative verbs
10. **Next Steps**: 2-3 imperative verbs, optional timelines
11. **Footer**: "NXTGENAI Employee — here to support you."

### Screening Criteria (`screening_criteria`)

1. **Preview**: Value and scope (1-2 sentences)
2. **Screening Overview**: Brief explanation of criteria structure (addresses you)
3. **Essential Criteria (Must-Have)**:
   - Qualifications: 4-6 bullets (education, certifications, licenses)
   - Experience: 3-4 bullets (years, type, industry)
   - Skills: 4-6 bullets (technical, soft skills)
   - Disqualifying Factors: 2-3 bullets (auto-excludes candidates)
4. **Preferred Criteria (Nice-to-Have)**:
   - Additional qualifications: 3-4 bullets
   - Extra skills: 3-4 bullets
5. **Scoring Rubric**: How to evaluate candidates (brief explanation, addresses you)
6. **Shortlist Filters**: ATS/system filters (keywords, years of experience, etc., addresses you)
7. **Top 3 Priority Actions**: 3 bullets, impact/urgency order, imperative verbs
8. **Next Steps**: 2-3 imperative verbs, optional timelines
9. **Footer**: "NXTGENAI Employee — here to support you."

### Interview Questions (`interview_questions`)

1. **Preview**: Value and scope (1-2 sentences)
2. **Interview Structure Overview**: Brief explanation (addresses interviewer)
3. **Behavioral Questions**: 5-7 questions (STAR method focused, addresses interviewer)
4. **Technical Questions**: 5-7 questions (role-specific, addresses interviewer)
5. **Culture Fit Questions**: 3-5 questions (addresses interviewer)
6. **Scenario-Based Questions**: 3-5 questions (if applicable, addresses interviewer)
7. **Evaluation Criteria**: How to assess answers (brief rubric, addresses interviewer)
8. **Top 3 Priority Actions**: 3 bullets, impact/urgency order, imperative verbs
9. **Next Steps**: 2-3 imperative verbs, optional timelines
10. **Footer**: "NXTGENAI Employee — here to support you."

## Requirements

### Dependencies

No additional dependencies required beyond the core LangChain and LLM libraries.

### Environment Variables

Required:
- `OPENAI_API_KEY` - Your OpenAI API key

Optional:
- `LLM_MODEL` - Model name (default: `gpt-4.1`)
- `LLM_TEMPERATURE` - Temperature (default: `0.7`)
- `LLM_MAX_TOKENS` - Max tokens (default: `1500`)

## File Structure

```
app/employees/recruiter/
├── __init__.py          # Exports RecruiterAgent
├── agent.py             # Main LangGraph implementation
├── schemas.py           # State and input/output models
├── prompts.py           # Prompt templates
├── llm_chat.py          # LLM client wrapper
├── test.py              # Test script
└── README.md            # This file
```

## Examples

### Example 1: Job Posting

```python
agent = RecruiterAgent()
result = agent.process({
    "input": "Create a job posting for Senior Python Developer. Role: Building backend APIs, working with Django. Company: Tech Startup. Location: Remote. Experience: 5+ years."
})
```

### Example 2: Screening Criteria

```python
result = agent.process({
    "input": "Create screening criteria for Data Scientist role. Requirements: PhD in Statistics, 3+ years Python, machine learning experience."
})
```

### Example 3: Interview Questions

```python
result = agent.process({
    "input": "Create interview questions for Marketing Manager position. Focus on behavioral and culture fit questions."
})
```

## Features & Rules

### Token Efficiency
- Output limited to 1,200-1,500 tokens
- Job postings: Comprehensive but concise (5-7 responsibilities, 4-6 must-haves)
- Screening criteria: Structured with essential and preferred sections
- Interview questions: 5-7 behavioral, 5-7 technical, 3-5 culture fit

### PRD Compliance
- ✅ Australian spelling (optimise, analyse, organise)
- ✅ Professional, friendly, concise tone
- ✅ No emojis
- ✅ Structured output with headings, bullets
- ✅ Preview: VALUE and SCOPE (not just introduction)
- ✅ Address user as "you" throughout
- ✅ Job postings address candidates as "you"
- ✅ Interview questions address interviewer as "you"
- ✅ Recruitment-only validation (clarification for non-recruitment tasks)

### Accuracy Requirements
- Never invent details - only use explicitly stated input
- Omit sections if information not provided (NO placeholders)
- Use ONLY information explicitly provided above
- Never assume/infer details not stated

## Error Handling

The agent handles errors gracefully:

- **Missing Input**: Returns clarification asking for recruitment request
- **Non-Recruitment Request**: Returns clarification explaining recruitment-only capabilities
- **Missing Job Title/Role Description**: Returns clarification asking for job title and role description
- **Processing Errors**: Returns user-friendly error message

## Testing

Run the test script:

```bash
cd /home/root499/Desktop/zurin/NextGenAi_agents/NextGenAI
set -a && source .env && set +a
. .venv/bin/activate
python -m app.employees.recruiter.test
```

## Notes

- The agent automatically detects task type from user input
- All outputs follow Australian spelling conventions
- Token usage is optimized for efficiency (1,200-1,500 tokens max)
- The agent generates one clear output per task type (no variations)
- Output formatting uses headings and bullets without raw markdown characters (#, *, **)
- For job postings, content addresses candidates as "you"
- For interview questions, content addresses the interviewer as "you"

