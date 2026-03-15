"""
Supervisor Agent - Prompt Templates

Defines prompts for capability checking and agent classification.
Optimised for token efficiency.
"""


def build_capability_check_prompt(user_input: str) -> str:
    """
    Build TINY prompt for capability validation (30-50 tokens).

    Args:
        user_input: The user's natural language input

    Returns:
        Minimal capability check prompt string
    """
    return (
        "NXTGENAI Employees: copywriting, SEO, recruitment, business strategy, "
        "sales, email marketing, ecommerce, personal growth, virtual assistant, "
        "social media, customer support, data analysis.\n"
        f'Is this task handled by one of these? "{user_input}"\n'
        "Respond: IN_SCOPE or OUT_OF_SCOPE"
    )


def build_agent_classification_prompt(user_input: str) -> str:
    """
    Build compact prompt for agent classification (50-100 tokens).

    Args:
        user_input: The user's natural language input

    Returns:
        Agent classification prompt string
    """
    return (
        "Classify to one agent:\n"
        "- copywriter: ads, product descriptions, blog posts\n"
        "- seo_specialist: keywords, SEO optimization, content planning\n"
        "- recruiter: job postings, screening, interview questions\n"
        "- business_strategist: strategic plans, SWOT, market analysis\n"
        "- sales_strategist: sales scripts, pitch decks, frameworks\n"
        "- email_marketer: email campaigns, sequences\n"
        "- ecommerce_specialist: product listings, store optimization\n"
        "- personal_growth_coach: daily plans, checklists, routines\n"
        "- virtual_assistant: summaries, task lists, drafts\n"
        "- social_media_manager: social posts, captions, calendars\n"
        "- customer_support_assistant: support replies, FAQs\n"
        "- data_analyst: data analysis, insights\n\n"
        f'Input: "{user_input}"\n'
        "Respond: agent_name only"
    )


def build_keyword_validation_prompt(selected_agent: str, agent_capability: str, user_input: str) -> str:
    """
    Build TINY prompt for keyword agent validation (20-30 tokens).

    Args:
        selected_agent: The agent selected by keyword matching
        agent_capability: Brief description of agent's capabilities
        user_input: The user's natural language input

    Returns:
        Minimal validation prompt string
    """
    return (
        f"Agent: {selected_agent} ({agent_capability})\n"
        f'Task: "{user_input}"\n'
        "Is this agent appropriate for this task?\n"
        "Respond: APPROPRIATE or NOT_APPROPRIATE"
    )

