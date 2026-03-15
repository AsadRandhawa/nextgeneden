from app.core.llm import client, generate_text
from app.prompts.hashtag_prompt import HASHTAG_SYSTEM_PROMPT

def generate_hashtags(data):
    prompt = f"""
Topic: {data.topic}
Platform: {data.platform}
Account Size: {data.account_size}
Audience: {data.audience}
"""
    
    return generate_text(
        system_prompt=HASHTAG_SYSTEM_PROMPT,
        user_prompt=prompt,
        temperature=0.7,
        max_tokens=600
)