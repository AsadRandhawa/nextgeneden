from app.core.llm import client, generate_text
from app.prompts.email_reply_prompt import EMAIL_REPLY_SYSTEM_PROMPT

def generate_email_reply(data):
    user_prompt = f"""
Email Content:
{data.email_content}

Tone: {data.tone}
Goal: {data.goal}
Points: {data.points or "None"}
Urgency: {data.urgency or "Normal"}
"""

    return generate_text(
        system_prompt=EMAIL_REPLY_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        temperature=0.6,
        max_tokens=700
    )