from app.core.llm import client, generate_text
from app.prompts.content_ideas_prompt import CONTENT_IDEAS_SYSTEM_PROMPT

def generate_content_ideas(data):
    prompt = f"""
    Niche: {data.niche}
    Platforms: {data.platforms}
    Audience: {data.audience}
    Goal: {data.goal}
    """

    return generate_text(
        system_prompt=CONTENT_IDEAS_SYSTEM_PROMPT,
        user_prompt=prompt,
        temperature=0.85,
        max_tokens=1500
    )