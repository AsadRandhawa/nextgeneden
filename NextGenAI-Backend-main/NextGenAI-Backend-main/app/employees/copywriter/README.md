# Copywriter Agent

NXTGENAI Employee for writing compelling ads, product descriptions, and blog posts with multiple creative variations.

## Overview

The Copywriter agent generates high-quality copywriting outputs from natural language input. It supports three task types: ads, product descriptions, and blog posts. Each task type generates 3 distinct, polished variations that are ready to use.

## Features

- **Ad Copywriting**: Generate 3 variations of ad copy with compelling headlines, body copy, and calls-to-action, optimised for various platforms (Facebook, Google Ads, social media)
- **Product Descriptions**: Create 3 distinct product description variations highlighting features, benefits, and compelling action
- **Blog Post Writing**: Produce 3 blog post variations with engaging introductions, structured content, and compelling conclusions
- **Automatic Task Detection**: Intelligently determines what type of copywriting task the user wants
- **Copywriting-Only Validation**: Restricts to copywriting-related tasks only, provides clarification for non-copywriting requests
- **Intelligent Extraction**: Automatically extracts topic, keywords, audience, tone, platform, word count, and CTA from natural language input

## Task Types

The agent automatically detects the task type from user input:

1. **ads** - Ad copy for marketing campaigns
   - Example: "Write a Facebook ad for my coffee shop targeting coffee lovers. Tone: friendly. Include CTA: Order now"
   - Output: 3 ad variations with headlines, body copy, CTAs (1,500-2,000 tokens)

2. **product_description** - Product description copy
   - Example: "Create product description for wireless headphones. Platform: Amazon. Target audience: professionals. Word count: 200"
   - Output: 3 product description variations with features and benefits (1,500-2,000 tokens)

3. **blog** - Blog post content
   - Example: "Write a blog post about sustainable fashion. Audience: eco-conscious consumers. Tone: informative. Word count: 800"
   - Output: 3 blog post variations with titles, introductions, main content, conclusions (1,500-2,000 tokens)

## Usage

### Basic Usage

```python
from app.employees.copywriter.agent import CopywriterAgent

agent = CopywriterAgent()
result = agent.process({
    "input": "Write a Facebook ad for my coffee shop targeting coffee lovers. Tone: friendly. Include CTA: Order now"
})

print(result)
```

### Input Format

The agent accepts a single natural language input:

```python
{
    "input": "Your copywriting request here"
}
```

**Input Examples:**
- `"Write a Facebook ad for my coffee shop targeting coffee lovers. Tone: friendly."`
- `"Create product description for wireless headphones. Platform: Amazon. Word count: 200"`
- `"Write a blog post about sustainable fashion. Audience: eco-conscious consumers. Word count: 800"`

**Input Fields (Extracted Automatically):**
- `topic` (required) - Subject/product/service for the copy
- `keywords` (optional) - Keywords to include
- `audience` (optional) - Target audience
- `tone` (optional) - Desired tone (defaults to "professional")
- `platform` (optional) - Platform where copy will be used (Facebook, Google Ads, website, etc.)
- `word_count` (optional) - Desired word count or length
- `cta` (optional) - Call-to-action phrase

### Output Format

```python
{
    "status": "completed",  # or "clarifying", "error"
    "task_type": "ads",  # or "product_description", "blog"
    "output_content": "Formatted copywriting output with 3 variations...",
    "clarification_message": None,  # if clarification needed
    "missing_fields": None,
    "error_message": None
}
```

## Output Structure

### Ads (`ads`)

1. **Preview**: Value and scope (1-2 sentences)
2. **Variation 1**: Headline (attention-grabbing, clear value), Body Copy (2-3 sentences, addresses you, benefits), CTA (action-oriented)
3. **Variation 2**: Alternative headline/angle, Body Copy (different benefit focus, addresses you), CTA
4. **Variation 3**: Third headline option, Body Copy (unique angle, addresses you), CTA
5. **Top 3 Priority Actions**: 3 bullets, impact/urgency order, imperative verbs (e.g., "Test...", "A/B test...", "Monitor...")
6. **Success Metrics**: 2-3 bullets (e.g., "% CTR, % conversion rate, cost per acquisition")
7. **Next Steps**: 2-3 imperative verbs, optional timelines
8. **Footer**: "NXTGENAI Employee — here to support you."

### Product Description (`product_description`)

1. **Preview**: Value and scope (1-2 sentences)
2. **Variation 1**: Description (3-5 paragraphs, addresses you, features/benefits), Key Features (4-6 bullets, e.g., "You get..." or "Perfect for you if...")
3. **Variation 2**: Alternative description (different structure/angle, addresses you), Key Features (alternative phrasing, addresses you)
4. **Variation 3**: Third option (unique approach, distinct tone, addresses you), Key Features (creative presentation, addresses you)
5. **Top 3 Priority Actions**: 3 bullets, impact/urgency order, imperative verbs (e.g., "Test...", "Review...", "Optimise...")
6. **Success Metrics**: 2-3 bullets (e.g., "% time on page, % add-to-cart rate, conversion rate")
7. **Next Steps**: 2-3 imperative verbs, optional timelines
8. **Footer**: "NXTGENAI Employee — here to support you."

### Blog (`blog`)

1. **Preview**: Value and scope (1-2 sentences)
2. **Variation 1**: Title (compelling), Introduction (2-3 paragraphs, hooks reader, addresses you), Main Content (4-6 paragraphs, well-organised, addresses you, insights), Conclusion (1-2 paragraphs, summarises, optional CTA, addresses you)
3. **Variation 2**: Alternative title/angle, Introduction (different hook, addresses you), Main Content (different organisation/focus, addresses you), Conclusion (addresses you)
4. **Variation 3**: Third title option, Introduction (unique hook, addresses you), Main Content (unique style/narrative, addresses you), Conclusion (addresses you)
5. **Top 3 Priority Actions**: 3 bullets, impact/urgency order, imperative verbs (e.g., "Publish...", "Optimise...", "Promote...")
6. **Success Metrics**: 2-3 bullets (e.g., "% page views, % engagement rate, avg time on page")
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
app/employees/copywriter/
├── __init__.py          # Exports CopywriterAgent
├── agent.py             # Main LangGraph implementation
├── schemas.py           # State and input/output models
├── prompts.py           # Prompt templates
├── llm_chat.py          # LLM client wrapper
├── test.py              # Test script
└── README.md            # This file
```

## Examples

### Example 1: Facebook Ad

```python
agent = CopywriterAgent()
result = agent.process({
    "input": "Write a Facebook ad for my coffee shop targeting coffee lovers. Tone: friendly. Include CTA: Order now"
})
```

### Example 2: Product Description

```python
result = agent.process({
    "input": "Create product description for wireless headphones. Platform: Amazon. Target audience: professionals. Word count: 200"
})
```

### Example 3: Blog Post

```python
result = agent.process({
    "input": "Write a blog post about sustainable fashion. Audience: eco-conscious consumers. Tone: informative. Word count: 800"
})
```

## Features & Rules

### Token Efficiency
- Output limited to 1,500-2,000 tokens
- Each task type generates 3 distinct variations
- Ads: 3 variations with headlines, body copy, CTAs
- Product descriptions: 3 variations with descriptions and key features
- Blog posts: 3 variations with titles, introductions, main content, conclusions

### PRD Compliance
- ✅ Australian spelling (optimise, analyse, organise)
- ✅ Professional, friendly, concise tone
- ✅ No emojis
- ✅ Structured output with headings, bullets
- ✅ Preview: VALUE and SCOPE (not just introduction)
- ✅ Address user as "you" throughout
- ✅ Never use third-person (e.g., "Perfect for enthusiasts" → "Perfect for you if you are an enthusiast")
- ✅ Copywriting-only validation (clarification for non-copywriting tasks)

### Accuracy Requirements
- Never invent details - only use explicitly stated input
- Generate 3 distinct, creative variations per task type
- Each variation must be polished and ready to use
- Use ONLY information explicitly provided above

### Fallback Logic
If `topic` is missing after extraction, the agent requests clarification. The agent will attempt to infer the topic from context, but if it cannot be determined, it will ask the user for the topic/subject.

## Error Handling

The agent handles errors gracefully:

- **Missing Input**: Returns clarification asking for copywriting request
- **Non-Copywriting Request**: Returns clarification explaining copywriting-only capabilities
- **Missing Topic**: Requests topic/subject for the copy
- **Processing Errors**: Returns user-friendly error message

## Testing

Run the test script:

```bash
cd /home/root499/Desktop/zurin/NextGenAi_agents/NextGenAI
set -a && source .env && set +a
. .venv/bin/activate
python -m app.employees.copywriter.test
```

## Notes

- The agent automatically detects task type from user input
- All outputs follow Australian spelling conventions
- Token usage is optimized for efficiency (1,500-2,000 tokens max)
- The agent generates 3 distinct variations per task type (unlike other agents that generate single outputs)
- Output formatting uses headings and bullets without raw markdown characters (#, *, **)
- All prompts are optimised for token efficiency while maintaining output quality
- The agent uses TINY prompts (30-50 tokens) for validation, extraction, and inference to minimise costs
- The agent does not scrape websites or fetch external content — it works purely from the information you provide in text
