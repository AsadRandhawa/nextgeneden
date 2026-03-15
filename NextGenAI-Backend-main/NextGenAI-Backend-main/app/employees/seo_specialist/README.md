# SEO Specialist Agent

NXTGENAI Employee for building comprehensive SEO content strategies.

## Overview

The SEO Specialist agent provides SEO analysis and strategy generation for topics and SEO requests. It supports topic-based SEO research, automatically detecting task types and generating targeted SEO recommendations.

## Features

- **Keyword Research**: Generate keyword lists grouped by search intent (informational, transactional, navigational)
- **Content Planning**: Create content plans with search intent mapping (table format)
- **On-Page Optimization**: Provide on-page SEO improvement suggestions
- **Technical SEO**: Generate technical SEO recommendations (site performance, mobile, URLs, crawlability, indexing, schema, linking)
- **Automatic Task Detection**: Intelligently determines what type of SEO task the user wants
- **SEO-Only Validation**: Restricts to SEO-related tasks only, provides clarification for non-SEO requests

## Task Types

The agent automatically detects the task type from user input:

1. **keyword_research** - Keyword list only
   - Example: "Give me keywords for digital marketing"

2. **content_plan** - Content plan only
   - Example: "What content should I create for my website?"

3. **optimization** - Optimization recommendations only
   - Example: "How can I optimize my website for SEO?"

4. **full_strategy** - Complete SEO strategy (default)
   - Example: "I want SEO strategy for digital marketing agency"
   - Includes: Keywords + Content Plan + On-Page Optimization + Technical SEO

## Usage

### Basic Usage

```python
from app.employees.seo_specialist.agent import SEOSpecialistAgent

agent = SEOSpecialistAgent()
result = agent.process({
    "input": "I want SEO for https://example.com targeting small businesses in Australia"
})

print(result)
```

### Input Format

The agent accepts a single natural language input:

```python
{
    "input": "Your SEO request here"
}
```

**Input Examples:**
- `"SEO strategy for digital marketing agency"`
- `"Give me keywords for digital marketing agency"`
- `"Content plan for fitness blog targeting small businesses"`
- `"How can I optimize my website for SEO?"`
- `"SEO strategy for online courses in Ahmedabad"`

### Output Format

```python
{
    "status": "completed",  # or "clarifying", "error"
    "output_content": "Formatted SEO strategy output...",
    "clarification_message": None,  # if clarification needed
    "missing_fields": None,
    "error_message": None
}
```

## Output Structure

For `full_strategy` task type, the output includes:

1. **Preview**: Task-specific overview
2. **Keyword List**: 10-12 keywords per intent group (informational, transactional, navigational)
3. **Content Plan**: Table format (Topic | Keyword Intent | Page Type)
4. **On-Page Optimization**: 5-6 concise bullet points
5. **Technical SEO Recommendations**: 5-6 concise bullet points
6. **Optional Variations**: 3-4 short bullets (alternative approaches)
7. **Next Steps**: 2-3 structured actions with timelines
8. **Footer**: "NXTGENAI Employee — here to support you."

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
app/employees/seo_specialist/
├── __init__.py          # Exports SEOSpecialistAgent
├── agent.py             # Main LangGraph implementation
├── schemas.py           # State and input/output models
├── prompts.py           # Prompt templates
├── test.py              # Test script
└── README.md            # This file
```

## Examples

### Example 1: Full Strategy

```python
agent = SEOSpecialistAgent()
result = agent.process({
    "input": "I want SEO strategy for digital marketing agency targeting small businesses in Australia"
})
```

### Example 2: Keyword Research Only

```python
result = agent.process({
    "input": "Give me keywords for digital marketing agency"
})
```

### Example 3: Content Plan Only

```python
result = agent.process({
    "input": "What content should I create for my website?"
})
```

### Example 4: Optimization Only

```python
result = agent.process({
    "input": "How can I optimize my website for SEO?"
})
```

## Features & Rules

### Token Efficiency
- Output limited to 1,200-1,500 tokens
- Keywords: MAX 10-12 per intent group (not 30+)
- Content titles: 5-8 words max
- Suggestions: 5-6 concise bullets
- Variations: 3-4 short bullets (3-5 words each)

### PRD Compliance
- ✅ Australian spelling (optimise, analyse, organise)
- ✅ Professional, friendly, concise tone
- ✅ No emojis
- ✅ Structured output with headings, bullets, tables
- ✅ Technical SEO included (required for full_strategy/optimization)
- ✅ Content plan with intent mapping (table format)
- ✅ SEO-only validation (clarification for non-SEO tasks)

## Error Handling

The agent handles errors gracefully:

- **Non-SEO Request**: Returns clarification explaining SEO-only capabilities
- **Missing Input**: Returns clarification asking for topic or SEO request

## Testing

Run the test script:

```bash
cd /home/root499/Desktop/zurin/Nextgen
set -a && source .env && set +a
. .venv/bin/activate
python -m app.employees.seo_specialist.test
```

## Notes

- The agent automatically detects task type from user input
- Website analysis only runs if a URL is detected
- All outputs follow Australian spelling conventions
- Token usage is optimized for efficiency (1,200-1,500 tokens max)
- Technical SEO is required for full_strategy and optimization task types

