"""
Agent Inspirations (Usage Examples).
Provides sample inputs for each agent to guide the user.
"""
AGENT_INSPIRATIONS = {
    "virtual_assistant": [
        "Summarise this meeting transcript: [paste text]",
        "Create a prioritised task list from these notes: [paste notes]",
        "Draft a professional email to my manager about the project update.",
        "Check my Notion tasks for any pending items."
    ],
    "copywriter": [
        "Write a Facebook ad for my new organic coffee shop.",
        "Create a product description for wireless noise-cancelling headphones.",
        "Write a blog post about the benefits of remote work for small businesses.",
        "Draft a catchy tagline for a new fitness app."
    ],
    "seo_specialist": [
        "Find keywords for a digital marketing agency in Sydney.",
        "Create an SEO content plan for a travel blog focusing on Bali.",
        "Analyse the SEO of this topic: 'Best vegan restaurants in Melbourne'.",
        "Suggest meta titles and descriptions for a real estate website."
    ],
    "sales_strategist": [
        "Write a cold calling script for a SaaS product.",
        "Create a pitch deck outline for a new fintech startup.",
        "Develop a sales framework for handling price objections.",
        "Draft a follow-up email after a sales demo."
    ],
    "business_strategist": [
        "Create a SWOT analysis for a new e-commerce store.",
        "Develop a 6-month action roadmap for a startup.",
        "Analyse the market for sustainable packaging in Australia.",
        "Draft a business strategy for expanding a local bakery."
    ],
    "data_analyst": [
        "Analyse these sales figures and provide insights: [paste data]",
        "What are the key trends in this customer feedback? [paste feedback]",
        "Provide recommendations based on this website traffic data.",
        "Summarise the performance of our last marketing campaign."
    ],
    "social_media_manager": [
        "Create 5 Instagram captions for a new fashion collection.",
        "Generate a weekly content calendar for a tech brand.",
        "Suggest hashtags for a post about healthy eating.",
        "Create an image prompt for a futuristic city skyline."
    ],
    "customer_support_assistant": [
        "Draft a FAQ section for a new shipping policy.",
        "Suggest a reply to this customer complaint: [paste complaint]",
        "Summarise this support ticket: [paste ticket text]",
        "Draft a friendly email response to a refund request."
    ],
    "ecommerce_specialist": [
        "Optimise this Shopify product listing: [paste listing]",
        "Write SEO-friendly copy for a new product category.",
        "Suggest improvements for my online store's conversion rate.",
        "Create a product description for Amazon."
    ],
    "email_marketer": [
        "Write a 5-email welcome sequence for new subscribers.",
        "Draft a monthly newsletter for a fitness brand.",
        "Suggest 10 subject lines for a summer sale campaign.",
        "Create a re-engagement email for inactive customers."
    ],
    "personal_growth_coach": [
        "Create a daily plan for a busy entrepreneur.",
        "Develop a morning routine for better productivity.",
        "Create a checklist for preparing for a marathon.",
        "Suggest habits for improving work-life balance."
    ],
    "recruiter": [
        "Write a job posting for a Senior Software Engineer.",
        "Create screening criteria for a Marketing Manager role.",
        "Draft 10 interview questions for a Project Manager.",
        "Write a rejection email that is polite and encouraging."
    ]
}
def get_inspiration(agent_id: str) -> str:
    """Get a formatted inspiration string for an agent."""
    inspirations = AGENT_INSPIRATIONS.get(agent_id, [])
    if not inspirations:
        return ""
    
    formatted = "\n\n**Inspiration for you:**\n"
    for ins in inspirations:
        formatted += f"- {ins}\n"
    return formatted