# Sales Strategist Agent

NXTGENAI Employee for designing sales scripts, pitch decks, and sales frameworks.

## Overview

The Sales Strategist agent provides sales strategy generation for products and services. It supports three task types: sales scripts, pitch decks (investor or client), and sales frameworks (BANT, SPIN, Challenger, MEDDIC, Sandler). The agent automatically detects task types and generates targeted sales strategies.

## Features

- **Sales Scripts**: Generate ready-to-use scripts with opening, value proposition, qualification questions, objection handling, and closing
- **Pitch Decks**: Create investor pitch decks or client sales decks based on context
- **Sales Frameworks**: Generate structured frameworks (BANT, SPIN, Challenger, MEDDIC, Sandler) with steps and qualification questions
- **Automatic Task Detection**: Intelligently determines what type of sales task the user wants
- **Sales-Only Validation**: Restricts to sales-related tasks only, provides clarification for non-sales requests
- **Context-Aware**: Automatically detects investor vs client pitch decks, and framework types

## Task Types

The agent automatically detects the task type from user input:

1. **sales_script** - Sales script with opening, value proposition, qualification, objections, closing
   - Example: "I need a sales script for my SaaS product targeting small businesses"
   - Output: Complete sales script (350-500 tokens)

2. **pitch_deck** - Pitch deck (investor or client)
   - Example: "Create a pitch deck for my startup seeking seed funding"
   - Automatically detects investor vs client deck based on keywords (funding, investment, seed, series A/B)
   - Output: Investor deck (650-900 tokens) or Client deck (650-900 tokens)

3. **sales_framework** - Sales methodology framework
   - Example: "Create a BANT framework for my B2B sales process"
   - Supports: BANT, SPIN, Challenger, MEDDIC, Sandler
   - Automatically detects framework type from input
   - Output: Framework with steps, questions, implementation guide (350-600 tokens)

## Usage

### Basic Usage

```python
from app.employees.sales_strategist.agent import SalesStrategistAgent

agent = SalesStrategistAgent()
result = agent.process({
    "input": "I need a sales script for my SaaS product targeting small businesses. Sales channel: phone calls. Pricing: $29 per user per month."
})

print(result)
```

### Input Format

The agent accepts a single natural language input:

```python
{
    "input": "Your sales strategy request here"
}
```

**Input Examples:**
- `"I need a sales script for my SaaS product targeting small businesses"`
- `"Create objection handling for price objections in B2B sales"`
- `"Design a sales funnel for my online course launch"`
- `"Create a pitch deck for my startup seeking seed funding"`
- `"I need a BANT framework for qualifying enterprise clients"`
- `"Create a SPIN selling framework for my consulting services"`

### Output Format

```python
{
    "status": "completed",  # or "clarifying", "error"
    "task_type": "sales_script",  # or "pitch_deck", "sales_framework"
    "output_content": "Formatted sales strategy output...",
    "clarification_message": None,  # if clarification needed
    "missing_fields": None,
    "error_message": None
}
```

## Output Structure

### Sales Script (`sales_script`)

1. **Preview**: Value and scope (1-2 sentences)
2. **Sales Script**:
   - Opening (Your Name, Your Company, address prospect as "you")
   - Value Proposition (1-2 sentences)
   - Qualification Questions (3-4, address prospect as "you")
   - Objections (2 max)
   - Closing (action-oriented)
3. **Variations**: 3-4 bullets, 3-5 words each
4. **Next Steps**: 2-3 action-oriented, imperative verbs
5. **Footer**: "NXTGENAI Employee — here to support you."

### Pitch Deck (`pitch_deck`)

**Investor Pitch Deck** (if funding/investment keywords detected):
1. **Preview**: Value and scope (1-2 sentences)
2. **Pitch Deck**:
   - Problem (1-2 sentences)
   - Solution (1-2 sentences)
   - Market Opportunity (ONLY if market size provided)
   - Business Model (ONLY if revenue provided)
   - Traction/Metrics (ONLY if metrics provided)
   - Team (ONLY if team provided)
   - Ask/Investment (ONLY if funding provided)
3. **Variations**: 3-4 bullets, 3-5 words each
4. **Next Steps**: 2-3 action-oriented, imperative verbs
5. **Footer**: "NXTGENAI Employee — here to support you."

**Client Sales Deck** (default):
1. **Preview**: Value and scope (1-2 sentences)
2. **Pitch Deck**:
   - Problem (1-2 sentences)
   - Solution (1-2 sentences)
   - Why It Matters (1-2 sentences)
   - Features (2-3 bullets)
   - Benefits (2-3 bullets)
   - How It Works (1-2 sentences)
   - Pricing (ONLY if pricing provided)
   - Call to Action (1 sentence)
3. **Variations**: 3-4 bullets, 3-5 words each
4. **Next Steps**: 2-3 action-oriented, imperative verbs
5. **Footer**: "NXTGENAI Employee — here to support you."

### Sales Framework (`sales_framework`)

Supports: BANT, SPIN, Challenger, MEDDIC, Sandler

1. **Preview**: Value and scope (1-2 sentences)
2. **Sales Framework**:
   - Overview: 1 sentence (what framework is, how you use it)
   - Application Steps: EXACT framework structure (1 sentence each, action only)
   - Qualification Questions: Framework categories (2-3 per category, address prospect as "you")
3. **Implementation Guide**: 2-3 bullets, 1 sentence each
4. **Variations**: 3-4 bullets, 3-5 words each
5. **Next Steps**: 2-3 action-oriented, imperative verbs
6. **Footer**: "NXTGENAI Employee — here to support you."

## Requirements

### Dependencies

- Standard Python libraries (no external dependencies required)

### Environment Variables

Required:
- `OPENAI_API_KEY` - Your OpenAI API key

Optional:
- `LLM_MODEL` - Model name (default: `gpt-4.1`)
- `LLM_TEMPERATURE` - Temperature (default: `0.7`)
- `LLM_MAX_TOKENS` - Max tokens (default: `1500`)
- `SS_MAX_INPUT_LENGTH` - Maximum input length (default: `50000`)
- `SS_MAX_TOKENS_PER_REQUEST` - Token limit per request, 0 = disabled (default: `0`)
- `SS_LLM_MAX_RETRIES` - Maximum retry attempts for LLM calls (default: `3`)
- `SS_LLM_RETRY_DELAY` - Initial retry delay in seconds (default: `1.0`)
- `SS_LLM_RETRY_MAX_DELAY` - Maximum retry delay in seconds (default: `10.0`)

## File Structure

```
app/employees/sales_strategist/
├── __init__.py          # Exports SalesStrategistAgent
├── agent.py             # Main LangGraph implementation
├── schemas.py           # State and input/output models (Pydantic v2)
├── prompts.py           # Prompt templates
├── llm_chat.py          # LLM client wrapper with retry logic
├── test.py              # Manual test script
└── README.md            # This file
```

## Examples

### Example 1: Sales Script

```python
agent = SalesStrategistAgent()
result = agent.process({
    "input": "I need a sales script for my SaaS product targeting small businesses. Sales channel: phone calls. Pricing: $29 per user per month."
})
```

### Example 2: Investor Pitch Deck

```python
result = agent.process({
    "input": "Create a pitch deck for my startup seeking seed funding. We're a SaaS platform for project management targeting enterprises."
})
```

### Example 3: Client Pitch Deck

```python
result = agent.process({
    "input": "Create a pitch deck for my consulting services targeting mid-size companies. Pricing: $5,000 per engagement."
})
```

### Example 4: Sales Framework (BANT)

```python
result = agent.process({
    "input": "I need a BANT framework for qualifying enterprise clients for my software product"
})
```

### Example 5: Sales Framework (SPIN)

```python
result = agent.process({
    "input": "Create a SPIN selling framework for my consulting services"
})
```

## Features & Rules

### Token Efficiency
- Sales Script: 350-500 tokens
- Pitch Deck: 650-900 tokens
- Sales Framework: 350-600 tokens
- Sections: 1 sentence only, NO paragraphs
- Variations: 3-4 short bullets (3-5 words each)

### PRD Compliance
- ✅ Australian spelling (optimise, analyse, organise)
- ✅ Professional, clear, friendly tone
- ✅ No emojis
- ✅ Structured output with headings, bullets
- ✅ Preview: VALUE and SCOPE (not just introduction)
- ✅ Address user as "you" throughout
- ✅ Address prospects as "you" in questions
- ✅ Sales-only validation (clarification for non-sales tasks)

### Accuracy Requirements
- Never invent details - only use explicitly stated input
- NO invented phrases: "digital transformation", "industry insights", "unique business drivers", "mission-critical deadlines"
- Omit sections if information not provided (NO placeholders)
- Use EXACT framework structure for sales frameworks (no modifications)

### Framework Detection
- Automatically detects framework type from input keywords
- Supports: BANT, SPIN, Challenger, MEDDIC, Sandler
- Defaults to BANT if no framework specified

### Pitch Deck Detection
- Automatically detects investor vs client deck
- Investor keywords: funding, investment, seed, series A/B, investor
- Client deck: default for sales presentations

## Error Handling

The agent handles errors gracefully:

- **Missing Input**: Returns clarification asking for offer details
- **Non-Sales Request**: Returns clarification explaining sales-only capabilities
- **Missing Required Fields**: Returns clarification asking for offer details and target audience
- **Invalid Task Type**: Defaults to sales_script or returns clarification
- **Input Too Long**: Returns error if input exceeds MAX_INPUT_LENGTH
- **Input Too Short**: Returns error if input is below MIN_INPUT_LENGTH
- **Prompt Injection**: Detects and sanitizes malicious input patterns
- **Token Limit Exceeded**: Returns error if request exceeds SS_MAX_TOKENS_PER_REQUEST
- **LLM Errors**: Automatic retry with exponential backoff (configurable via SS_LLM_MAX_RETRIES)

## Testing

### Quick Test Script

Run the manual test script:

```bash
cd /home/root499/Desktop/zurin/NextGenAi_agents/NextGenAI
set -a && source .env && set +a
. .venv/bin/activate
python -m app.employees.sales_strategist.test
```

### Comprehensive Test Suite

Run the full test suite with coverage:

```bash
cd /home/root499/Desktop/zurin/NextGenAi_agents/NextGenAI
pytest tests/sales_strategist/ -v --cov=app.employees.sales_strategist --cov-report=term-missing
```

**Test Statistics:**
- **Total Tests**: 144 test cases
- **Test Files**: 8 files (7 unit + 1 integration)
- **Coverage**: 95%+ target
- **Status**: ✅ All tests passing

See `tests/sales_strategist/README.md` for detailed test documentation.

## Security Features

- **Input Sanitization**: Unicode normalization, control character removal, length validation
- **Prompt Injection Protection**: Detects and redacts malicious patterns (threshold-based)
- **API Key Masking**: API keys are masked in error messages and logs
- **Field Sanitization**: Extracted fields are sanitized and truncated to prevent abuse

## Performance Features

- **Token Usage Tracking**: Logs token usage for every LLM call
- **Configurable Token Limits**: Set `SS_MAX_TOKENS_PER_REQUEST` to limit token usage per request
- **Retry Logic**: Automatic retry with exponential backoff for transient failures
- **Lazy Graph Initialization**: LangGraph workflow is initialized only when first accessed
- **Request ID Tracking**: Correlation IDs for request tracing and debugging

## Notes

- The agent automatically detects task type from user input
- Pitch deck type (investor vs client) is automatically detected based on keywords
- Sales framework type is automatically detected (BANT, SPIN, Challenger, MEDDIC, Sandler)
- All outputs follow Australian spelling conventions
- Token usage is optimized for efficiency (350-900 tokens depending on task type)
- Sections are kept to 1 sentence only - short, punchy, actionable
- No invented details - only uses explicitly provided information
- **Standalone Package**: Agent is self-contained with its own LLM driver (`llm_chat.py`)
- **Enterprise Ready**: Includes security, error handling, token management, and observability features

