from openai import OpenAI
from app.core.config import settings
from typing import Optional , List

client = OpenAI(api_key=settings.OPENAI_API_KEY)

def generate_text(
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.7,
        max_tokens: int = 512,
        model: Optional[str] = None,
) -> str:
    
    response = client.chat.completions.create(
        model=model or settings.OPENAI_MODEL,
        temperature=temperature,
        max_completion_tokens=max_tokens,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ]
    )

    return response.choices[0].message.content.strip()

def generate_text_with_images(
        system_prompt: str,
        user_prompt: str,
        images: Optional[List[str]] = None,
        temperature: float = 0.7,
        max_tokens: int = 1500,
        model: Optional[str] = None,
) -> str:
    """
    Generate text with optional image context (for vision-capable models like GPT-5 Nano)
    
    Args:
        system_prompt: System instructions for the LLM
        user_prompt: User's text prompt
        images: List of base64-encoded image strings (optional)
        temperature: Sampling temperature (0.0 to 2.0)
        max_tokens: Maximum tokens to generate
        model: Model to use (defaults to settings.OPENAI_MODEL)
    
    Returns:
        Generated text response from the LLM
    
    Example:
        response = generate_text_with_images(
            system_prompt="You are a product copywriter",
            user_prompt="Describe this product",
            images=["base64string1", "base64string2"],
            temperature=0.8
        )
    """
    
    # Build message content starting with text
    content = [{"type": "text", "text": user_prompt}]
    
    # Add images if provided (in OpenAI's required format)
    if images and len(images) > 0:
        for img_base64 in images:
            content.append({
                "type": "image_url",
                "image_url": {
                    "url": f"data:image/jpeg;base64,{img_base64}"
                }
            })
    
    # Call OpenAI API with multimodal content
    response = client.chat.completions.create(
        model=model or settings.OPENAI_PAID_MODEL,
        temperature=temperature,
        max_completion_tokens=max_tokens,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": content},
        ]
    )

    return response.choices[0].message.content.strip()