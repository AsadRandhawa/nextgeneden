# Supervisor Agent

NXTGENAI Supervisor for intelligently routing user requests to the appropriate NXTGENAI Employee agent.

## Overview

The Supervisor Agent is the central routing system that understands user requests and directs them to one of 12 specialised NXTGENAI Employee agents. It uses a hybrid routing approach: fast keyword matching for obvious requests, followed by LLM classification for ambiguous cases.

## Features

- **Hybrid Routing**: Keyword pre-filtering for speed, LLM classification for accuracy
- **Intelligent Classification**: Automatically determines which agent should handle each request
- **Capability Validation**: Checks if requests are within scope before routing
- **Agent Registry**: Centralized management of all available agents
- **Input Mapping**: Handles different input formats across agents
- **Error Handling**: Graceful handling of missing agents, failures, and out-of-scope requests

## Architecture

The Supervisor Agent follows a LangGraph workflow:

1. **Validate Input** - Check if user input exists
2. **Keyword Route** - Fast keyword matching for obvious cases
3. **Validate Keyword Agent** - Validate keyword-matched agent is appropriate (LLM, 20-30 tokens, if high confidence)
4. **Check Capability** - Validate task is in scope (LLM, 30-50 tokens)
5. **Classify Agent** - Select appropriate agent (LLM, 50-100 tokens, if needed)
6. **Map Agent Input** - Transform to agent-specific format
7. **Invoke Agent** - Execute selected agent
8. **Format Response** - Wrap with supervisor metadata

## Usage

### Basic Usage

```python
from app.supervisor.agent import SupervisorAgent

agent = SupervisorAgent()
result = agent.process({
    "user_input": "Write a Facebook ad for my coffee shop"
})

print(result)
```

### Input Format

The agent accepts a single natural language input:

```python
{
    "user_input": "Your task description here"
}
```

**Input Examples:**
- `"Write a Facebook ad for my coffee shop"`
- `"Create a job posting for Senior Python Developer"`
- `"I need SEO keywords for digital marketing"`
- `"Summarise this document"`

### Output Format

```python
{
    "status": "completed",  # or "clarifying", "error"
    "selected_agent": "copywriter",
    "routing_confidence": 0.95,
    "agent_result": {
        # Original agent response (status, output_content, etc.)
    },
    "supervisor_note": "Handled by NXTGENAI Copywriter Employee",
    "clarification_message": None,  # if clarification needed
    "error_message": None  # if error occurred
}
```

## Routing Logic

### Hybrid Approach

1. **Keyword Matching** (Fast, No LLM)
   - Pre-defined keyword patterns per agent
   - If confidence >= 0.8: validate the matched agent
   - If confidence < 0.8 or no match: proceed to LLM classification

2. **Keyword Agent Validation** (TINY LLM call, 20-30 tokens)
   - Only for high-confidence keyword matches (>= 0.8)
   - Validates if the keyword-matched agent is appropriate for the task
   - Catches ambiguous keywords (e.g., "email" could be email_marketer or virtual_assistant)
   - If validation passes: use keyword-matched agent
   - If validation fails: proceed to LLM classification

3. **Capability Check** (TINY LLM call, 30-50 tokens)
   - Only if keyword validation failed or no keyword match
   - Validates if request is within scope of 12 agents
   - Returns `IN_SCOPE` or `OUT_OF_SCOPE`

4. **Agent Classification** (LLM call, 50-100 tokens)
   - Only if in scope and keyword matching didn't find validated match
   - Classifies to specific agent
   - Returns agent name + confidence score

### Confidence Thresholds

- **>= 0.8**: Direct routing (skip LLM classification)
- **>= 0.7**: Accept classification, proceed to agent
- **< 0.7**: Request clarification

## Available Agents

The Supervisor routes to these NXTGENAI Employees:

1. **Copywriter** - Ads, product descriptions, blog posts
2. **SEO Specialist** - Keywords, SEO optimization, content planning
3. **Recruiter** - Job postings, screening, interview questions
4. **Business Strategist** - Strategic plans, SWOT, market analysis
5. **Sales Strategist** - Sales scripts, pitch decks, frameworks
6. **Email Marketer** - Email campaigns, sequences
7. **eCommerce Specialist** - Product listings, store optimization
8. **Personal Growth Coach** - Daily plans, checklists, routines
9. **Virtual Assistant** - Summaries, task lists, drafts
10. **Social Media Manager** - Social posts, captions, calendars (not yet implemented)
11. **Customer Support Assistant** - Support replies, FAQs (not yet implemented)
12. **Data Analyst** - Data analysis, insights (not yet implemented)

## Requirements

### Dependencies

No additional dependencies required beyond the core LangChain and LLM libraries.

### Environment Variables

Required:
- `OPENAI_API_KEY` - Your OpenAI API key

Optional:
- `LLM_MODEL` - Model name (default: `gpt-4.1`)
- `LLM_TEMPERATURE` - Temperature (default: `0.7`)
- `LLM_MAX_TOKENS` - Max tokens (default: varies by call)

## File Structure

```
app/supervisor/
├── __init__.py          # Exports SupervisorAgent and schemas
├── agent.py             # Main LangGraph implementation
├── schemas.py           # State and input/output models
├── prompts.py           # Classification prompts
├── registry.py          # Agent registry and initialization
├── mapper.py            # Input mapping logic
├── router.py            # Hybrid routing logic
├── test.py              # Test script
└── README.md            # This file
```

## Examples

### Example 1: Keyword Match (Fast Routing)

```python
agent = SupervisorAgent()
result = agent.process({
    "user_input": "Write a Facebook ad for my coffee shop"
})
# Routes directly to copywriter via keyword matching
```

### Example 2: LLM Classification

```python
result = agent.process({
    "user_input": "I want to create compelling marketing content for my new product launch"
})
# Uses LLM to classify to copywriter
```

### Example 3: Out of Scope

```python
result = agent.process({
    "user_input": "What's the weather today?"
})
# Returns clarification message explaining scope
```

## Features & Rules

### Token Efficiency
- Keyword matching: No LLM call (instant)
- Keyword validation: TINY prompt (20-30 tokens, only for high-confidence matches)
- Capability check: TINY prompt (30-50 tokens)
- Agent classification: Compact prompt (50-100 tokens)
- Total overhead: ~50-180 tokens per request (depending on routing path)
  - Best case (validated keyword match): ~20-30 tokens
  - Worst case (full LLM classification): ~80-150 tokens

### Routing Accuracy
- Keyword matching handles ~60-70% of obvious requests
- Keyword validation catches ambiguous cases (e.g., "email" ambiguity)
- LLM classification handles complex/ambiguous requests
- Confidence scoring ensures reliable routing decisions
- Validation step prevents incorrect routing from ambiguous keywords

### Error Handling
- Missing input → Clarification request
- Out of scope → Friendly message with scope explanation
- Ambiguous classification (confidence < 0.7) → Ask for clarification
- Agent not found → Error message
- Agent execution failure → Return agent's error message

### Input Mapping
- Most agents: `{"input": user_input}`
- Virtual Assistant: `{"content": user_input}`
- Automatic mapping based on agent type

## Testing

Run the test script:

```bash
cd /home/root499/Desktop/zurin/NextGenAi_agents/NextGenAI
set -a && source .env && set +a
. .venv/bin/activate
python -m app.supervisor.test
```

## Notes

- The Supervisor uses lazy agent instantiation with caching
- Keyword patterns can be extended in `router.py`
- All prompts are optimised for token efficiency
- Follows same patterns as other agents (TINY prompts, error handling)
- Handles gracefully when agents are not yet implemented
- Australian spelling in all prompts and messages

