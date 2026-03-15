# Personal Growth Coach Agent

NXTGENAI Employee for creating daily plans, checklists, and routines to help users achieve their personal goals.

## Overview

The Personal Growth Coach agent provides personalised coaching outputs for personal development. It supports three task types: daily plans, checklists, and routines. The agent automatically detects task types and generates actionable, structured outputs tailored to each user's needs.

## Features

- **Daily Plans**: Generate structured daily plans with morning routines, core focus areas, afternoon tasks, and evening reflections
- **Checklists**: Create actionable checklists with clear items, success criteria, and usage tips
- **Routines**: Build habit/routine frameworks with daily actions, weekly milestones, progress tracking, and motivation strategies
- **Automatic Task Detection**: Intelligently determines what type of coaching task the user wants
- **Coaching-Only Validation**: Restricts to coaching-related tasks only, provides clarification for non-coaching requests
- **Intelligent Extraction**: Automatically extracts goals, time frames, focus areas, and preferences from natural language input

## Task Types

The agent automatically detects the task type from user input:

1. **daily_plan** - Structured daily plans
   - Example: "Create a daily plan to improve my productivity. Goals: Complete project proposal, exercise 30 minutes, read for 1 hour."
   - Output: Daily plan with morning routine, core focus areas, afternoon tasks, evening reflection (1,500-2,000 tokens)

2. **checklist** - Actionable checklists
   - Example: "Create a checklist for starting a new fitness routine. Goals: lose 10kg, build strength, improve energy."
   - Output: Checklist with actionable items, success criteria, usage tips (1,500-2,000 tokens)

3. **routine** - Habit/routine frameworks
   - Example: "I need a morning routine to boost my energy. Goals: meditate, exercise, healthy breakfast, plan day."
   - Output: Routine framework with daily actions, weekly milestones, progress tracking, motivation strategies (1,500-2,000 tokens)

## Usage

### Basic Usage

```python
from app.employees.personal_growth_coach.agent import PersonalGrowthCoachAgent

agent = PersonalGrowthCoachAgent()
result = agent.process({
    "input": "Create a daily plan to improve my productivity. Goals: Complete project proposal, exercise 30 minutes, read for 1 hour."
})

print(result)
```

### Input Format

The agent accepts a single natural language input:

```python
{
    "input": "Your coaching request here"
}
```

**Input Examples:**
- `"Create a daily plan to improve my productivity. Goals: Complete project proposal, exercise 30 minutes."`
- `"Create a checklist for starting a new fitness routine. Goals: lose 10kg, build strength."`
- `"I need a morning routine to boost my energy. Goals: meditate, exercise, healthy breakfast."`

**Input Fields (Extracted Automatically):**
- `user_goals` (required) - User goals and objectives
- `time_frame` (optional) - Time frame (daily, weekly, monthly)
- `focus_areas` (optional) - Focus areas (health, career, relationships, learning, fitness, productivity, etc.)
- `current_habits` (optional) - Existing habits to build on
- `challenges` (optional) - Obstacles or constraints
- `motivation_type` (optional) - Motivation type (achievement-oriented, process-focused, etc.)
- `preferred_format` (optional) - Preferred format (detailed, simple, visual, etc.)

### Output Format

```python
{
    "status": "completed",  # or "clarifying", "error"
    "task_type": "daily_plan",  # or "checklist", "routine"
    "output_content": "Formatted coaching output...",
    "clarification_message": None,  # if clarification needed
    "missing_fields": None,
    "error_message": None
}
```

## Output Structure

### Daily Plan (`daily_plan`)

1. **Preview**: Value and scope (1-2 sentences)
2. **Morning Routine**: 3-5 tasks/activities to start your day effectively (addresses you directly)
3. **Core Focus Areas**: 3-4 main priorities for the day with specific actions aligned to your goals (addresses you directly)
4. **Afternoon Tasks**: 3-5 tasks/activities to maintain momentum (addresses you directly)
5. **Evening Reflection**: 2-3 reflection prompts or review items to assess progress (addresses you)
6. **Next Steps**: 2-3 imperative verbs, optional timelines
7. **Footer**: "NXTGENAI Employee — here to support you."

### Checklist (`checklist`)

1. **Preview**: Value and scope (1-2 sentences)
2. **Main Checklist**: 8-12 actionable items (addresses you directly, clear checkboxes format implied)
3. **Categorized Sections**: Group items by focus area if multiple focus areas provided (optional, addresses you)
4. **Success Criteria**: How you'll know items are completed and goals are being met (addresses you)
5. **Usage Tips**: How to use this checklist effectively (addresses you)
6. **Next Steps**: 2-3 imperative verbs, optional timelines
7. **Footer**: "NXTGENAI Employee — here to support you."

### Routine (`routine`)

1. **Preview**: Value and scope (1-2 sentences)
2. **Routine Structure**: Morning/Midday/Evening sections (or single unified structure if applicable, addresses you)
3. **Daily Actions**: 5-8 specific habit actions aligned to your goals (addresses you directly)
4. **Weekly Milestones**: 3-4 weekly checkpoints to assess progress (addresses you)
5. **Progress Tracking**: How to track habit adherence and goal progress (addresses you)
6. **Motivation Strategies**: Tips to maintain consistency and overcome challenges (addresses you)
7. **Next Steps**: 2-3 imperative verbs, optional timelines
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
- `LLM_MAX_TOKENS` - Max tokens (default: `2000`)

## File Structure

```
app/employees/personal_growth_coach/
├── __init__.py          # Exports PersonalGrowthCoachAgent
├── agent.py             # Main LangGraph implementation
├── schemas.py           # State and input/output models
├── prompts.py           # Prompt templates
├── llm_chat.py          # LLM client wrapper
├── test.py              # Test script
└── README.md            # This file
```

## Examples

### Example 1: Daily Plan

```python
agent = PersonalGrowthCoachAgent()
result = agent.process({
    "input": "Create a daily plan to improve my productivity. Goals: Complete project proposal, exercise 30 minutes, read for 1 hour. Focus: work-life balance."
})
```

### Example 2: Checklist

```python
result = agent.process({
    "input": "Create a checklist for starting a new fitness routine. Goals: lose 10kg, build strength, improve energy."
})
```

### Example 3: Routine

```python
result = agent.process({
    "input": "I need a morning routine to boost my energy. Goals: meditate, exercise, healthy breakfast, plan day."
})
```

## Features & Rules

### Token Efficiency
- Output limited to 1,500-2,000 tokens
- Daily plans: 3-5 morning tasks, 3-4 core focus areas, 3-5 afternoon tasks
- Checklists: 8-12 actionable items
- Routines: 5-8 daily actions, 3-4 weekly milestones

### PRD Compliance
- ✅ Australian spelling (optimise, analyse, organise)
- ✅ Professional, friendly, concise tone
- ✅ No emojis
- ✅ Structured output with headings, bullets
- ✅ Preview: VALUE and SCOPE (not just introduction)
- ✅ Address user as "you" throughout
- ✅ Never use third-person (e.g., "Perfect for busy professionals" → "Perfect for you if you are a busy professional")
- ✅ Coaching-only validation (clarification for non-coaching tasks)

### Accuracy Requirements
- Never invent details - only use explicitly stated input
- Make outputs actionable, personalised, and practical
- Focus on practical implementation with clear next steps
- Use ONLY information explicitly provided above

### Fallback Logic
If `user_goals` is missing after extraction, the agent attempts to construct a minimal goals string from:
1. `focus_areas` (if provided)
2. `time_frame` (if provided)
3. `current_habits` (if provided)
4. First 100 characters of input (as last resort)

If goals still cannot be determined, the agent requests clarification.

## Error Handling

The agent handles errors gracefully:

- **Missing Input**: Returns clarification asking for coaching request
- **Non-Coaching Request**: Returns clarification explaining coaching-only capabilities
- **Missing Goals**: Requests user goals if cannot be extracted or inferred
- **Processing Errors**: Returns user-friendly error message

## Testing

Run the test script:

```bash
cd /home/root499/Desktop/zurin/NextGenAi_agents/NextGenAI
set -a && source .env && set +a
. .venv/bin/activate
python -m app.employees.personal_growth_coach.test
```

## Notes

- The agent automatically detects task type from user input
- All outputs follow Australian spelling conventions
- Token usage is optimized for efficiency (1,500-2,000 tokens max)
- The agent generates one clear output per task type (no variations)
- Output formatting uses headings and bullets without raw markdown characters (#, *, **)
- All prompts are optimised for token efficiency while maintaining output quality
- The agent uses TINY prompts (30-50 tokens) for validation, extraction, and inference to minimise costs
