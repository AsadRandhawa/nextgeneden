from app.core.llm import client, generate_text
from app.prompts.blog_seo_prompt import BLOG_SEO_SYSTEM_PROMPT

def generate_blog_topics(data):
    prompt = f"""
    Niche: {data.niche}
    Audience: {data.audience}
    Goal: {data.goal}
    Themes: {data.themes or"None"}
    """

    return generate_text(
        system_prompt=BLOG_SEO_SYSTEM_PROMPT,
        user_prompt=prompt,
        temperature=0.75,
        max_tokens=1200
    )