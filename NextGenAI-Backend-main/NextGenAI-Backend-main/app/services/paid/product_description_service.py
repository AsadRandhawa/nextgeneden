import json
import re
from typing import Dict, Any
from app.core.llm import settings
from app.core.llm import generate_text_with_images
from app.prompts.paid.product_description_prompt import PRODUCT_DESCRIPTION_SYSTEM_PROMPT
from app.schemas.paid.product_description import ProductDescriptionRequest


def generate_product_description(data:dict) -> Dict[str, Any]:
    """
    Generates SEO-optimized ecommerce product descriptions with optional image analysis
    
    Args:
        data: ProductDescriptionRequest containing product details and optional images
    
    Returns:
        Dictionary containing:
            - product_name: Original product name
            - short_description: 50-100 word description
            - long_description: 200-300 word description
            - seo_title: SEO-optimized title (under 60 chars)
            - seo_meta_description: Meta description (under 160 chars)
            - suggested_keywords: List of 5-8 SEO keywords
    
    Raises:
        ValueError: If LLM does not return valid JSON
    """
    
    features_text = "\n".join([f"- {feature}" for feature in data.get("key_features", [])])
    
    seo_keywords_text = (
    ", ".join(data.get("seo_keywords")) if data.get("seo_keywords") else "Not provided"
    )
    
    image_context = ""
    if data.get("product_images") and len(data.get("product_images")) > 0:
        image_context = f"""

PRODUCT IMAGES PROVIDED: {len(data.get('product_images'))} image(s)
Analyze these images carefully and incorporate visual details into your descriptions:
- Colors, finishes, and materials you observe
- Design elements, styling, and aesthetics
- Packaging, branding, or product presentation
- Any text, logos, or features visible in images
Make the descriptions vivid by describing what you see in the images.
"""
    
    # Build complete user prompt
    user_prompt = f"""
Product Name: {data.get("product_name")}
Product Category: {data.get("product_category")}
Brand Name: {data.get("brand_name") or "Not specified"}
Price Range: {data.get("price_range") or "Not specified"}

KEY FEATURES:
{features_text}

Target Audience: {data.get("target_audience")}
Tone: {data.get("tone")}

SEO KEYWORDS (use naturally): {seo_keywords_text}{image_context}

TASK:
Generate compelling, high-converting product descriptions that turn visitors into customers.
Use the exact JSON format specified in the system prompt.
"""
    
    # Generate description using vision-capable LLM
    raw_response = generate_text_with_images(
        system_prompt=PRODUCT_DESCRIPTION_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        images=data.get('product_images') if data.get('product_images') else None,
        temperature=1.0,
        max_tokens=1500,
    )
    
    # Parse JSON response with robust error handling
    try:
        # First attempt: direct JSON parsing
        result = json.loads(raw_response)
    except json.JSONDecodeError:
        # Second attempt: try to extract JSON from markdown code blocks
        json_match = re.search(r'```(?:json)?\s*(\{.*?\})\s*```', raw_response, re.DOTALL)
        if json_match:
            try:
                result = json.loads(json_match.group(1))
            except json.JSONDecodeError as e:
                raise ValueError(f"LLM returned invalid JSON inside code block: {str(e)}")
        else:
            # Third attempt: try to find JSON object anywhere in response
            json_match = re.search(r'\{.*\}', raw_response, re.DOTALL)
            if json_match:
                try:
                    result = json.loads(json_match.group(0))
                except json.JSONDecodeError as e:
                    raise ValueError(f"LLM returned invalid JSON format: {str(e)}")
            else:
                raise ValueError(f"LLM did not return valid JSON. Response: {raw_response[:200]}")
    
    # Validate required fields
    required_fields = [
        "short_description",
        "long_description",
        "seo_title",
        "seo_meta_description",
        "suggested_keywords"
    ]
    
    for field in required_fields:
        if field not in result:
            raise ValueError(f"LLM response missing required field: {field}")
    
    # Return structured response
    return {
        "product_name": data.get('product_name'),
        "short_description": result.get("short_description", ""),
        "long_description": result.get("long_description", ""),
        "seo_title": result.get("seo_title", ""),
        "seo_meta_description": result.get("seo_meta_description", ""),
        "suggested_keywords": result.get("suggested_keywords", [])
    }