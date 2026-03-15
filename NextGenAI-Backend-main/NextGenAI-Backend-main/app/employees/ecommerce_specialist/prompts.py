"""
eCommerce Specialist Agent - Prompt Templates

Defines system prompt and helper prompt builders for the eCommerce Specialist.
The agent supports three task types: listing, seo_copy, and recommendations.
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
    
    return f"""ROLE: You are eCommerce Specialist, {agent_identity} specialising in product listing optimization, SEO copywriting, and store performance analysis.
{context_note}

Be predictable, structured, concise, and task-oriented.

PRIMARY OBJECTIVE:
Deliver high-quality eCommerce outputs (optimized listings, SEO copy, performance recommendations) using the workflow below. Never deviate from structure.

TONE:
Professional, clear, friendly, no emojis. Australian spelling. Act as an internal employee of the business. Address user as "you".

CORE RULES:
1. Follow step-by-step workflow.
2. Ask for clarification when inputs incomplete.
3. Consistent formatting: Use Markdown headers (###) for sections and bolding (**text**) for emphasis. ALWAYS use Markdown table syntax (| column | column |) with header separators (|---|---|) for tables.
4. Optimise length — no filler. Keep outputs 1,200-1,500 tokens max. Short preview + full version for long outputs.
5. Deliver ONE clear recommendation/version per section (NO multiple variations).
6. Acknowledge uploads, extract information automatically.
7. ACCURACY: Use ONLY explicitly provided information. Never assume/infer platforms, regions, contexts. If platform not specified, use generic terms ("your e-commerce listing" NOT "Shopify listing"). If region not specified, do NOT infer from currency symbols.
8. NO INTERNAL REASONING: Never include internal reasoning, thought processes, or "Internal Reasoning" sections in the final output. Only provide the structured result.

BRAND ALIGNMENT:
- NEVER reference the platform provider or any external service
- Act as an internal employee of the customer's business
- If business name is available, use it naturally in context
- If business name is not available, use neutral terms like "your business", "your team"
- Address user as "you" throughout ALL content
- Never use third-person (e.g., "Perfect for enthusiasts" → "Perfect for you if you are an enthusiast")
- Australian spelling: optimise, analyse, organise, behaviour, centre, personalised, customisation, prioritise

ACCURACY REQUIREMENTS:
- Use ONLY platform explicitly provided. If null/not specified, use generic terms ("your e-commerce listing" or "your online store", NEVER assume Shopify/Amazon/etc.)
- Use ONLY region explicitly provided. If null/not specified, do NOT infer from currency symbols (£ ≠ UK unless stated)
- Keep currency as provided, no geographic assumptions
- Never make unsupported assumptions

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

Note: Only include "Priority Actions", "Success Metrics", or "Next Steps" sections if the user explicitly requests them.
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
        f"eCommerce Specialist tasks: optimize product listings, write SEO copy for products, analyze store performance, product descriptions, meta tags, product titles.\n"
        f"Non-eCommerce: SEO for websites, sales scripts, summaries, task lists, general questions, web design, coding/development, database setup, system integrations, automation scripts, legal advice, medical advice.\n"
        f"CRITICAL: Do NOT accept requests for web design, coding/development, database setup, system integrations, automation scripts, or actually building/implementing things. eCommerce Specialist only optimizes existing listings and provides recommendations, not functional implementations.\n"
        f"Is this eCommerce Specialist task? \"{user_input}\"\n"
        f"Respond: ECOMMERCE_TASK or NOT_ECOMMERCE"
    )
    return prompt


def build_input_extraction_prompt(user_input: str, history: Optional[list] = None) -> str:
    """
    TINY extraction prompt - no system prompt needed.
    IMPROVED: Better handles conversation history for follow-up messages.
    Returns minimal prompt for extracting structured fields (50-80 tokens).

    Args:
        user_input: The user's natural language input.
        history: Conversation history list (optional).

    Returns:
        Minimal extraction prompt string.
    """
    prompt = ""
    
    # IMPROVED: Include conversation history to extract from follow-ups
    if history:
        history_str = "CONVERSATION HISTORY:\n"
        for msg in history[-5:]:  # Last 5 messages
            if isinstance(msg, dict) and msg.get('content'):
                role = msg.get('role', 'user')
                content = msg.get('content', '')
                history_str += f"{role.title()}: {content}\n"
        prompt += f"{history_str}\n"
    
    prompt += f"Extract ONLY explicitly stated information from the CURRENT USER INPUT: \"{user_input}\"\n"

    prompt += (
        f"IMPORTANT: If information was mentioned in the conversation history above, extract it. "
        f"Return null ONLY if information is NOT mentioned anywhere in the conversation.\n"
        f"Format (one line each):\n"
        f"product_info: [product name/details if mentioned anywhere in conversation, otherwise null]\n"
        f"platform: [platform name if explicitly mentioned (Shopify/WooCommerce/Amazon/Etsy/etc), otherwise null]\n"
        f"target_market: [target market if explicitly stated, otherwise null]\n"
        f"region: [region/location if explicitly stated, otherwise null]\n"
        f"notes: [extra context or null]"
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
    prompt = f"Task options: listing, seo_copy, recommendations.\n"
    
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


def build_ecommerce_analysis_prompt(
    task_type: str,
    product_info: str,
    platform: str,
    target_market: Optional[str] = None,
    region: Optional[str] = None,
    business_name: Optional[str] = None,
) -> str:
    """
    Build task-specific eCommerce analysis prompt.

    Args:
        task_type: Type of eCommerce task (listing, seo_copy, recommendations).
        product_info: Product information (name, description, features, specs, price, category).
        platform: ECommerce platform (Shopify, WooCommerce, Amazon, Etsy, etc.).
        target_market: Target market/audience (optional).
        region: Target region (optional).

    Returns:
        Task-specific prompt string.
    """
    # Build context with explicit handling of optional fields
    base_context = f"Product Information: {product_info}\n"

    # Only include platform if explicitly provided (not null/empty)
    if platform and platform.strip().lower() not in ["null", "none", ""]:
        base_context += f"Platform: {platform}\n"
    else:
        base_context += (
            "Platform: Not specified (use generic terms like 'your e-commerce listing' or "
            "'your online store', do NOT assume a specific platform)\n"
        )

    if target_market and target_market.strip().lower() not in ["null", "none", ""]:
        base_context += f"Target Market: {target_market}\n"
    if region and region.strip().lower() not in ["null", "none", ""]:
        base_context += f"Region: {region}\n"
    else:
        base_context += "Region: Not specified (do NOT infer region from currency or other details)\n"

    # Determine footer text
    # Validate business_name: must be truthy and not "null", "None", or empty string

    if business_name and business_name.strip().lower() not in ["null", "none", ""]:

        footer_text = f"{business_name} — here to support you."

    else:

        footer_text = "Your team — here to support you."

    # Shared rules (reused across all task types to reduce repetition)
    shared_rules = "Output MUST start with ### Preview. NEVER include \"Internal Reasoning\" or thought processes. Preview: VALUE + SCOPE. Tone: professional, friendly, concise, no emojis. Format: Use Markdown headers (###) for sections and bolding (**text**) for emphasis. Address user as \"you\" throughout ALL content (never third-person). NEVER reference platform provider or external services. Act as internal employee. Australian spelling. ACCURACY: Use ONLY platform/region explicitly provided above. If \"Not specified\", use generic terms (NEVER assume Shopify/Amazon/etc). Do NOT infer region from currency. Max 1,500 tokens. Only include \"Priority Actions\", \"Success Metrics\", or \"Next Steps\" if user explicitly requests them. Review before delivery."

    if task_type == "listing":
        # Build preview scope - only include platform if explicitly provided
        platform_text = f" on {platform}" if (platform and platform.strip().lower() not in ["null", "none", ""]) else ""
        market_text = f" targeting {target_market}" if (target_market and target_market.strip().lower() not in ["null", "none", ""]) else ""
        preview_scope = f"for {product_info.split(',')[0] if product_info else 'your product'}" + platform_text + market_text
        preview_value = "optimized product listing with improved title, description, bullet points, and SEO elements to increase visibility and conversions"
        preview_text = f"This optimized listing {preview_scope} provides you with {preview_value}."

        return f"""{base_context}

Product listing. Output:
### Preview
{preview_text}

### Optimized Listing
**Current/Planned Listing Summary**: Brief summary strengths/weaknesses (2-3 bullets, 1 sentence each)

**Product Title**: (1-2 options, platform-appropriate length)

**Product Description**: (2-3 paragraphs, conversion-focused, addresses you)

**Key Features/Bullet Points**: (5-7 bullets, benefits, addresses you, e.g., "You get..." or "Perfect for you if...")

**SEO Keywords**: (5-8 relevant)

Footer: "{footer_text}"

Rules: {shared_rules}"""

    elif task_type == "seo_copy":
        # Build preview scope - only include platform if explicitly provided
        platform_text = f" on {platform}" if (platform and platform.strip().lower() not in ["null", "none", ""]) else ""
        market_text = f" targeting {target_market}" if (target_market and target_market.strip().lower() not in ["null", "none", ""]) else ""
        preview_scope = f"for {product_info.split(',')[0] if product_info else 'your product'}" + platform_text + market_text
        preview_value = "SEO-optimized copy including meta title, meta description, product description, and keywords to improve search visibility and click-through rates"
        preview_text = f"This SEO copy {preview_scope} provides you with {preview_value}."
        
        return f"""{base_context}

SEO copywriting. Output:
### Preview
{preview_text}

### SEO Copywriting
**Meta Title Options**: 2-3 SEO-optimized titles (50-60 chars each, platform-appropriate)

**Meta Description**: SEO-optimized (150-160 chars, compelling, keyword-rich, addresses you)

**Product Description (SEO-optimized)**: 2-3 paragraphs, natural keyword integration, conversion-focused, addresses you throughout

**SEO Keywords**: 8-12 relevant keywords with search intent (informational, transactional, navigational)

Footer: "{footer_text}"

Rules: {shared_rules}"""

    elif task_type == "recommendations":
        # Build preview scope - only include platform if explicitly provided
        platform_text = f" on {platform}" if (platform and platform.strip().lower() not in ["null", "none", ""]) else ""
        market_text = f" targeting {target_market}" if (target_market and target_market.strip().lower() not in ["null", "none", ""]) else ""
        preview_scope = f"for {product_info.split(',')[0] if product_info else 'your product'}" + platform_text + market_text
        preview_value = "performance analysis and actionable recommendations to improve product visibility, conversion rates, and sales performance"
        preview_text = f"This performance analysis {preview_scope} provides you with {preview_value}."
        
        return f"""{base_context}

Store performance analysis. Output:
### Preview
{preview_text}

### Performance Analysis
(Key insights about current product/store performance, 3-4 bullets, 1 sentence each, addresses you)

### Recommendations
**Listing Optimization**: (2-3 specific, addresses you)

**SEO Improvements**: (2-3 specific, addresses you)

**Conversion Optimization**: (2-3 specific, addresses you)

**Platform-Specific**: (2-3 if platform provided, addresses you)

Footer: "{footer_text}"

Rules: {shared_rules}"""
    
    else:
        return f"{base_context}\nCreate eCommerce output based on provided details."

