# eCommerce Specialist Agent

NXTGENAI Employee for optimising e‑commerce product listings, SEO product copy, and store performance.

## Overview

The eCommerce Specialist agent generates high-quality, rule-based eCommerce outputs from natural language input.  
It focuses on **three core task types**:

- Optimised product listings
- SEO product copy
- Store performance analysis and recommendations

Unlike the SEO Specialist, this agent **does not scrape websites or fetch URLs** — it works purely from the product and store information you provide in text.

## Features

- **Listing Optimisation**:  
  - Improves product titles, descriptions, key feature bullets, and SEO keywords.  
  - Ensures copy is conversion-focused and aligned with your target market.

- **SEO Product Copy**:  
  - Generates SEO‑optimised meta titles, meta descriptions, and product descriptions.  
  - Uses intent‑driven keywords with Australian spelling and brand‑safe tone.

- **Store Performance Recommendations**:  
  - Analyses current product/store performance based on your description.  
  - Provides structured, actionable recommendations across listing, SEO, and conversion.

- **Automatic Task Detection**:  
  - Infers whether your request is about **listing**, **seo_copy**, or **recommendations**.

- **Clarification Flow**:  
  - Validates that the request is eCommerce‑related.  
  - Asks for missing information (product info, platform) before generating outputs.

- **Global Stylistic Rules (Enforced)**:  
  - Tone: professional, friendly, concise; no emojis; clear instructions; short paragraphs.  
  - Formatting: headings, bullet points, tables where relevant; short preview + full version.  
  - Brand: uses the term **“NXTGENAI Employee”**, addresses the user as **“you”**, uses **Australian spelling**.

- **Single Coherent Output (No Variations)**:  
  - Produces **one clear set** of recommendations/copy per request (no separate “variations” sections).

## Task Types

The agent automatically detects the task type from your input, or you can think of your prompts in these three categories:

1. **listing** – Product listing creation or optimisation  
   - Example:  
     - `"Optimise my product listing for wireless headphones on Amazon. Features: noise cancellation, 30‑hour battery, Bluetooth 5.0. Target: tech enthusiasts."`

2. **seo_copy** – SEO product copy (meta + on‑page description)  
   - Example:  
     - `"Write SEO product copy for my Shopify product: Premium Wireless Headphones with active noise cancellation and 30‑hour battery life."`

3. **recommendations** – Store/product performance analysis and actions  
   - Example:  
     - `"Analyse performance for my online store selling wireless headphones and give recommendations to improve visibility and conversions on Amazon."`

> Any URLs you include (for example, product page links) are treated as **plain text context** — the agent does **not** fetch or scrape them.

## Usage

### Basic Usage

```python
from app.employees.ecommerce_specialist import EcommerceSpecialistAgent

agent = EcommerceSpecialistAgent()
result = agent.process({
    "input": (
        "Optimise my product listing for wireless headphones on Amazon. "
        "Features: active noise cancellation, 30‑hour battery life, Bluetooth 5.0. "
        "Target market: tech enthusiasts in Australia."
    )
})

print(result)
```

### Input Format

The agent accepts a **single natural language input**:

```python
{
    "input": "Your eCommerce request here"
}
```

**Input Examples:**

- `"Optimise my product listing for wireless headphones on Amazon. Features: noise cancellation, 30‑hour battery."`
- `"Write SEO copy for my Shopify product page about running shoes with arch support."`
- `"Give me performance recommendations for my Etsy store selling handmade candles."`

## Output Format

The `process` method returns a plain Python dictionary derived from the internal state:

```python
{
    "status": "completed",        # or "clarifying", "error"
    "task_type": "listing",       # listing | seo_copy | recommendations
    "output_content": "Formatted eCommerce output...",
    "clarification_message": None,  # present when status == "clarifying"
    "missing_fields": None,         # list of missing fields, if any
    "error_message": None           # error description when status == "error"
}
```

## Output Structure (By Task Type)

### 1. Listing (`listing`)

For product listing creation or optimisation, the output includes:

1. **Preview** – 1‑2 sentences summarising **value + scope for you**.  
2. **Current/Planned Listing Summary** – 2‑3 bullets (strengths/weaknesses).  
3. **Optimised Listing**:
   - Product title options (platform‑appropriate length).  
   - Conversion‑focused product description (2‑3 short paragraphs).  
   - Key feature bullets (5‑7, user‑centred, “you” language).  
   - SEO keywords (5‑8 relevant terms).  
4. **Top 3 Priority Actions For You** – ordered by impact/urgency.  
5. **Success Metrics** – 2‑3 bullets describing how you measure improvement (CTR, add‑to‑cart rate, conversion rate, etc.).  
6. **Next Steps** – 2‑3 concrete actions with imperative verbs.  
7. **Footer** – `"NXTGENAI Employee — here to support you."`

### 2. SEO Copy (`seo_copy`)

For SEO product copy, the output includes:

1. **Preview** – 1‑2 sentences: value + scope.  
2. **Meta Title Options** – 2‑3 titles (50‑60 chars, platform‑appropriate).  
3. **Meta Description** – 150‑160 characters, compelling, keyword‑rich, addressing **you**.  
4. **SEO Product Description** – 2‑3 paragraphs, natural keyword integration, conversion‑focused.  
5. **SEO Keywords** – 8‑12 relevant keywords with clear intent.  
6. **Top 3 Priority Actions For You**.  
7. **Success Metrics** – how you’ll know the SEO copy performs better (e.g., organic CTR, sessions, conversions).  
8. **Next Steps** – 2‑3 imperative action bullets.  
9. **Footer** – `"NXTGENAI Employee — here to support you."`

### 3. Recommendations (`recommendations`)

For store/product performance analysis and recommendations, the output includes:

1. **Preview** – 1‑2 sentences of value + scope.  
2. **Performance Analysis** – 3‑4 bullets of key performance insights.  
3. **Recommendations**, grouped by:
   - Listing optimisation  
   - SEO improvements  
   - Conversion optimisation  
   - Platform‑specific actions (if platform provided)  
4. **Top 3 Priority Actions For You**.  
5. **Success Metrics** – 2‑3 measurable indicators (sessions, add‑to‑cart rate, revenue, etc.).  
6. **Next Steps** – 2‑3 actionable bullets with optional timelines.  
7. **Footer** – `"NXTGENAI Employee — here to support you."`

## Requirements

### Dependencies

The eCommerce Specialist agent uses the **core project dependencies** (LLM client, LangGraph, Pydantic).  
There are **no additional scraping‑specific dependencies** for this agent.

Key libraries (from the main project `requirements.txt`):

- `langgraph` – workflow orchestration  
- `langchain` / `langchain-openai` / other providers – LLM access  
- `pydantic` – schema and state modelling  
- `pytest` / `ruff` / `black` – testing and linting (for development)

### Environment Variables

Required:

- `OPENAI_API_KEY` (or equivalent, depending on your configured LLM provider).

Optional:

- `LLM_MODEL` – model name (for example: `gpt-4.1`).  
- `LLM_TEMPERATURE` – generation temperature (default is typically low for predictable outputs).  
- `LLM_MAX_TOKENS` – max tokens per response (prompts already target ~1,200‑1,500 max).

## File Structure

```text
app/employees/ecommerce_specialist/
├── __init__.py          # Exports EcommerceSpecialistAgent and schemas
├── agent.py             # Main LangGraph implementation
├── schemas.py           # State and input models
├── prompts.py           # System and task-specific prompt templates
├── test.py              # Simple test script
└── README.md            # This file
```

## Examples

### Example 1: Listing Optimisation

```python
from app.employees.ecommerce_specialist import EcommerceSpecialistAgent

agent = EcommerceSpecialistAgent()
result = agent.process({
    "input": (
        "Optimise my product listing for 'Premium Wireless Headphones' on Amazon. "
        "Features: active noise cancellation, 30‑hour battery, Bluetooth 5.0. "
        "Price: $199. Target market: tech enthusiasts in Australia."
    )
})
```

### Example 2: SEO Copy Only

```python
result = agent.process({
    "input": (
        "Write SEO copy for my Shopify product page about running shoes with arch support. "
        "Target: people who run 3–4 times per week."
    )
})
```

### Example 3: Store Performance Recommendations

```python
result = agent.process({
    "input": (
        "Analyse performance for my Etsy store selling handmade candles and give me "
        "recommendations to improve visibility and conversions."
    )
})
```

## Rules & Behaviour

- **No Website Scraping**  
  - URLs in the input are treated as plain text context; the agent does not fetch or parse them.

- **No Variations Sections**  
  - Unlike some other agents, this one does **not** produce separate “variations” sections.  
  - It focuses on **one clear, coherent output** with Top 3 Priority Actions and Success Metrics.

- **PRD / Global Rules Compliance**  
  - ✅ Australian spelling (optimise, analyse, organise, behaviour, centre, personalised, customisation, prioritise).  
  - ✅ Professional, friendly, concise tone; no emojis.  
  - ✅ Structured outputs with headings, bullets, and tables where relevant.  
  - ✅ Short preview + full version for long outputs.  
  - ✅ Uses the term **“NXTGENAI Employee”** and addresses the user as **“you”**.  
  - ✅ No unsupported assumptions about platform or region (uses only explicitly provided info).

## Testing

You can run the simple test script for a quick smoke test.

```bash
cd /home/root499/Desktop/zurin/NextGenAi_agents/NextGenAI
. .venv/bin/activate
python -m app.employees.ecommerce_specialist.test
```

The test script:

- Instantiates `EcommerceSpecialistAgent`.  
- Sends a sample listing optimisation request.  
- Prints the structured response so you can inspect `status`, `task_type`, and `output_content`.

## Notes

- The agent automatically infers the most suitable task type (listing, seo_copy, recommendations) from your natural language input.  
- If the request is not clearly eCommerce‑related, the agent responds with a **clarification message** instead of guessing.  
- All outputs are designed to be **immediately actionable** for you, with clear next steps and measurable success metrics.


