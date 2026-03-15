"""
Brain AI Info Extractor.

Extracts business information from natural chat messages using LLM.
"""

import json
import logging
from typing import Optional, Dict
from openai import OpenAI

logger = logging.getLogger(__name__)


def extract_business_info(user_message: str, openai_client: Optional[OpenAI] = None) -> Dict:
    """
    Extract business information from user chat message.
    
    Args:
        user_message: The user's chat message
        openai_client: OpenAI client instance
    
    Returns:
        Dict with extracted fields and confidence score:
        {
            "industry": Optional[str],
            "location": Optional[str],
            "business_name": Optional[str],
            "goals": Optional[str],
            "website": Optional[str],
            "company_size": Optional[str],
            "confidence": float,  # 0.0 to 1.0
        }
    """
    if not openai_client:
        try:
            from app.apis.speech import get_openai_client
            openai_client = get_openai_client()
        except Exception as e:
            logger.warning(f"Failed to get OpenAI client for extraction: {e}")
            return {"confidence": 0.0}
    
    extraction_prompt = f"""Extract business information from the following user message.
Only extract information if it's explicitly stated with high confidence (80%+).

User message: "{user_message}"

Extract the following (return null if not found):
- industry: Business industry/sector (e.g., "Plumbing", "E-commerce", "Consulting")
- location: Business location (city, region, country)
- business_name: Business or company name
- product_info: Specific product or service they are selling/promoting (e.g., "red lipstick", "accounting software", "yoga classes")
- product_details: Key features or details about the product (e.g., "transfer proof", "cloud-based", "for beginners")
- goals: Main business goals or objectives
- website: Website URL
- company_size: Company size (e.g., "1-5", "6-20", "21-50", "50+")

Return JSON only in this format:
{{
  "industry": "value or null",
  "location": "value or null",
  "business_name": "value or null",
  "product_info": "value or null",
  "product_details": "value or null",
  "goals": "value or null",
  "website": "value or null",
  "company_size": "value or null",
  "confidence": 0.0-1.0
}}

Rules:
- Only extract if explicitly stated ("I run a...", "My business is...", "We are a...", "I am selling...", "My product is...")
- Don't extract vague statements ("I'm thinking of...", "Maybe...", "I want to start...")
- Confidence should be 0.8+ if extraction is clear, 0.5-0.7 if ambiguous, 0.0 if no info
- Return null for all fields if confidence < 0.7
- Confidence must be a number between 0.0 and 1.0
"""

    try:
        response = openai_client.chat.completions.create(
            model="gpt-4o-mini",  # Use cheap model for extraction
            messages=[
                {"role": "system", "content": "You are a precise information extractor. Return only valid JSON, no markdown, no explanation."},
                {"role": "user", "content": extraction_prompt}
            ],
            temperature=0.1,  # Low temperature for consistency
            max_tokens=300,
        )
        
        content = response.choices[0].message.content.strip()
        
        # Remove markdown code blocks if present
        if content.startswith("```"):
            parts = content.split("```")
            if len(parts) >= 2:
                content = parts[1]
                if content.startswith("json"):
                    content = content[4:]
                content = content.strip()
        
        extracted = json.loads(content)
        
        # Validate confidence
        confidence = float(extracted.get("confidence", 0.0))
        if confidence < 0.7:
            # Clear all fields if confidence too low
            return {
                "industry": None,
                "location": None,
                "business_name": None,
                "product_info": None,
                "product_details": None,
                "goals": None,
                "website": None,
                "company_size": None,
                "confidence": confidence,
            }
        
        return extracted
        
    except json.JSONDecodeError as e:
        logger.warning(f"Failed to parse extraction JSON: {e}")
        return {"confidence": 0.0}
    except Exception as e:
        logger.warning(f"Failed to extract business info: {e}")
        return {"confidence": 0.0}

