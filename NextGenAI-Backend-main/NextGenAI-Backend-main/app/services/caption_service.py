from app.core.llm import client, generate_text
from app.prompts.caption_prompt import CAPTION_SYSTEM_PROMPT

def generate_captions(data):
    prompt = f"""
    Topic: {data.topic}
    Platform: {data.platform}
    Tone: {data.tone}
    Keywords: {data.keywords or "None"}
    """

    return generate_text(
        system_prompt=CAPTION_SYSTEM_PROMPT,
        user_prompt=prompt,
        temperature=0.8,
        max_tokens=600
    )