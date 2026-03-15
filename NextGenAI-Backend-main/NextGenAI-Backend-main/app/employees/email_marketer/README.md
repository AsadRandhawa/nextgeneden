# Email Marketer Agent

## Overview

The Email Marketer agent is an NXTGENAI Digital Employee specialising in creating email sequences, newsletters, and subject lines. Built using LangGraph for workflow orchestration, the agent extracts topic, audience, and brand tone from natural language input and generates 3 distinct, polished variations of email marketing content tailored to each user's needs.

## Features

- **Three Task Types**: Email sequences, newsletters, and subject lines
- **Natural Language Input**: Accepts flexible, conversational input
- **Intelligent Extraction**: Automatically extracts topic, audience, brand tone, and other preferences
- **Task Type Inference**: Automatically determines the appropriate output type
- **3 Variations Per Task**: Each task type generates 3 distinct, creative variations ready to use
- **Optimised Prompts**: Token-efficient prompts for cost-effective operation
- **Robust Error Handling**: Graceful handling of missing information with clarification requests

## Task Types

### 1. Email Sequence (`email_sequence`)

Creates full email sequences (series of 5-7 emails) with subject lines, body content, CTAs, and timing for each email.

**Example Input:**
```
"Create an email sequence for onboarding new customers. Topic: Welcome new users. Audience: New customers. Goal: Help them get started with the product."
```

**Output Structure:**
- Preview (value + scope)
- Variation 1: Full Email Sequence (Email 1, Email 2, Email 3, etc. - complete sequence)
- Variation 2: Alternative Full Email Sequence (different angle)
- Variation 3: Third Full Email Sequence Option (unique approach)
- Top 3 Priority Actions
- Next Steps
- Footer

### 2. Newsletter (`newsletter`)

Creates newsletter emails with subject lines, engaging content, and clear CTAs.

**Example Input:**
```
"Create a newsletter about our monthly product updates. Topic: Product updates. Audience: Existing customers. Brand tone: Friendly and professional."
```

**Output Structure:**
- Preview (value + scope)
- Variation 1: Newsletter (subject line, intro, sections, CTA)
- Variation 2: Alternative Newsletter (different structure)
- Variation 3: Third Newsletter Option (unique approach)
- Top 3 Priority Actions
- Next Steps
- Footer

### 3. Subject Lines (`subject_lines`)

Creates sets of email subject lines (5-10 options per set).

**Example Input:**
```
"Create subject lines for our product launch campaign. Topic: New product launch. Audience: Email subscribers. Goal: Generate excitement and clicks."
```

**Output Structure:**
- Preview (value + scope)
- Variation 1: Subject Line Set (5-10 options)
- Variation 2: Alternative Subject Line Set (different angle)
- Variation 3: Third Subject Line Set (unique approach)
- Top 3 Priority Actions
- Next Steps
- Footer

## Usage

### Basic Usage

```python
from app.employees.email_marketer import EmailMarketerAgent

# Initialize agent
agent = EmailMarketerAgent()

# Process a request
result = agent.process({
    "input": "Create an email sequence for onboarding new customers. Topic: Welcome new users. Audience: New customers."
})

# Check result
print(f"Status: {result['status']}")
print(f"Task Type: {result.get('task_type')}")
if result.get('output_content'):
    print(result['output_content'])
else:
    print(f"Error: {result.get('error_message')}")
    print(f"Clarification: {result.get('clarification_message')}")
```

### Input Format

The agent accepts a single natural language input string. You can use either `input` or `prompt` as the key:

```python
# Using "input" key
result = agent.process({"input": "Create a newsletter about product updates"})

# Using "prompt" key (alias)
result = agent.process({"prompt": "Create a newsletter about product updates"})
```

### Output Format

The agent returns a dictionary with the following keys:

- `status`: Processing status (`pending`, `clarifying`, `processing`, `completed`, `error`)
- `task_type`: Inferred task type (`email_sequence`, `newsletter`, `subject_lines`)
- `output_content`: Generated output content with 3 variations (if status is `completed`)
- `clarification_message`: Message requesting clarification (if status is `clarifying`)
- `missing_fields`: List of missing required fields (if clarification needed)
- `error_message`: Error message (if status is `error`)

## Input Extraction

The agent automatically extracts the following fields from natural language input:

### Required Fields

- **topic**: Topic/subject for emails (required after extraction)
- **audience**: Target audience (required after extraction)

### Optional Fields

- **brand_tone**: Brand tone/style (professional, casual, friendly, etc.) - defaults to professional
- **email_type**: Type of email (welcome, promotional, transactional, etc.)
- **goal**: Email goal/purpose
- **campaign_name**: Campaign name
- **call_to_action**: Desired CTA

### Fallback Logic

If `topic` or `audience` is missing after extraction, the agent attempts to construct minimal values from:
1. `goal` or `email_type` (for topic)
2. Generic placeholder (for audience)

If goals still cannot be determined, the agent requests clarification.

## Workflow

The agent follows a 5-node LangGraph workflow:

1. **validate_input**: Validates that input exists and is not empty
2. **extract_input_details**: Extracts structured fields from input (with capability validation)
3. **determine_task_type**: Infers the task type from input
4. **process_email_marketing_task**: Generates the email marketing output with 3 variations using LLM
5. **request_clarification**: Handles clarification requests (terminal node)

## File Structure

```
email_marketer/
├── __init__.py          # Module exports
├── schemas.py           # Pydantic models (State, Input, Enums)
├── prompts.py           # Prompt templates (optimised for tokens)
├── agent.py             # LangGraph implementation
├── test.py              # Test cases
└── README.md            # This file
```

## Requirements

- Python 3.8+
- Pydantic (for data validation)
- LangGraph (for workflow orchestration)
- OpenAI GPT client (via `app.ai.llm.GPTClient`)

## Testing

Run the test cases:

```bash
cd NextGenAI
python -m app.employees.email_marketer.test
```

Or run a single test:

```python
from app.employees.email_marketer import EmailMarketerAgent

agent = EmailMarketerAgent()
result = agent.process({
    "input": "Create an email sequence for onboarding new customers. Topic: Welcome new users. Audience: New customers."
})
print(result)
```

## Global Stylistic Rules

The agent strictly adheres to global stylistic rules:

- **Tone**: Professional, friendly, concise, no emojis
- **Addressing**: Uses "you" throughout all content (never third-person)
- **Brand**: Uses "NXTGENAI Employee" terminology
- **Spelling**: Australian spelling (optimise, analyse, organise, behaviour, centre, etc.)
- **Formatting**: Headings, bullets (-), no raw markdown (#, *, **)
- **Output Length**: 1,500-2,000 tokens maximum
- **Variations**: 3 distinct, polished variations per task type

## Error Handling

- **Empty Input**: Returns clarification message with examples
- **Missing Topic/Audience**: Requests topic and audience if cannot be extracted or inferred
- **Non-Email Marketing Tasks**: Clarifies that the agent only handles email marketing-related requests
- **Processing Errors**: Returns user-friendly error message with status `error`

## Notes

- The agent generates **3 distinct variations** for each task type (like Copywriter agent)
- Task type is automatically inferred from input but can be explicitly specified
- All prompts are optimised for token efficiency while maintaining output quality
- The agent uses TINY prompts (30-50 tokens) for validation, extraction, and inference to minimise costs
- Email sequences include complete sequences (all emails) with subject lines, body content, CTAs, and timing for each email

