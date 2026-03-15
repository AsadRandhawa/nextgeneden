import json
import re
from typing import Dict, Any
from app.core.llm import generate_text
from app.prompts.paid.real_estate_listing_prompt import REAL_ESTATE_LISTING_SYSTEM_PROMPT


def generate_real_estate_listing(data: Dict[str, Any]) -> Dict[str, Any]:
    """
    Generates professional real estate listing copy with tone-specific styling
    
    Args:
        data: Dictionary containing property details
    
    Returns:
        Dictionary containing:
            - property_address: Property address
            - headline: Attention-grabbing headline (10-15 words)
            - short_description: Brief overview (50-100 words)
            - full_listing: Complete listing (200-350 words)
            - key_selling_points: 3-5 bullet points
            - call_to_action: Strong CTA
    
    Raises:
        ValueError: If LLM does not return valid JSON
    """
    
    # Build key features list
    features_text = "\n".join([f"- {feature}" for feature in data.get("key_features", [])])
    
    # Build optional details
    optional_details = []
    
    if data.get("lot_size"):
        optional_details.append(f"Lot Size: {data.get('lot_size')}")
    
    if data.get("year_built"):
        optional_details.append(f"Year Built: {data.get('year_built')}")
    
    if data.get("parking"):
        optional_details.append(f"Parking: {data.get('parking')}")
    
    if data.get("neighborhood_highlights"):
        optional_details.append(f"Neighborhood: {data.get('neighborhood_highlights')}")
    
    if data.get("special_features"):
        optional_details.append(f"Special Features: {data.get('special_features')}")
    
    optional_text = "\n".join(optional_details) if optional_details else "None provided"
    
    # Tone-specific guidance
    tone_guidance = {
        "Luxury": "Write for affluent buyers seeking prestige, exclusivity, and premium quality. Use sophisticated language.",
        "Family Home": "Write for families seeking comfort, safety, and functionality. Use warm, welcoming language.",
        "Investor": "Write for investors seeking ROI and opportunity. Use data-driven, analytical language.",
        "Coastal": "Write for buyers seeking beach lifestyle and relaxation. Use evocative, sensory language.",
        "Rural": "Write for buyers seeking privacy, nature, and tranquility. Use peaceful, pastoral language."
    }
    
    # Build complete user prompt
    user_prompt = f"""
PROPERTY DETAILS:

Property Type: {data.get('property_type')}
Address: {data.get('address')}
Bedrooms: {data.get('bedrooms')}
Bathrooms: {data.get('bathrooms')}
Square Feet: {data.get('square_feet'):,} sq ft
Price: {data.get('price')}

KEY FEATURES:
{features_text}

ADDITIONAL DETAILS:
{optional_text}

TARGET TONE: {data.get('tone')}
{tone_guidance.get(data.get('tone'), "")}

TASK:
Write a compelling real estate listing in the {data.get('tone')} tone that attracts qualified buyers and generates inquiries.
Use the exact JSON format specified in the system prompt.
"""
    
    # Generate listing
    raw_response = generate_text(
        system_prompt=REAL_ESTATE_LISTING_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        temperature=0.85,
        max_tokens=2000
    )
    
    # Parse JSON response with robust error handling
    try:
        # First attempt: direct JSON parsing
        result = json.loads(raw_response)
    except json.JSONDecodeError:
        # Second attempt: extract JSON from markdown code blocks
        json_match = re.search(r'```(?:json)?\s*(\{.*?\})\s*```', raw_response, re.DOTALL)
        if json_match:
            try:
                result = json.loads(json_match.group(1))
            except json.JSONDecodeError as e:
                raise ValueError(f"LLM returned invalid JSON inside code block: {str(e)}")
        else:
            # Third attempt: find JSON object anywhere in response
            json_match = re.search(r'\{.*\}', raw_response, re.DOTALL)
            if json_match:
                try:
                    result = json.loads(json_match.group(0))
                except json.JSONDecodeError as e:
                    raise ValueError(f"LLM returned invalid JSON format: {str(e)}")
            else:
                raise ValueError(f"LLM did not return valid JSON. Response: {raw_response[:300]}")
    
    # Validate required fields
    required_fields = [
        "headline",
        "short_description",
        "full_listing",
        "key_selling_points",
        "call_to_action"
    ]
    
    for field in required_fields:
        if field not in result:
            raise ValueError(f"LLM response missing required field: {field}")
    
    # Return structured response
    return {
        "property_address": data.get("address"),
        "headline": result.get("headline", ""),
        "short_description": result.get("short_description", ""),
        "full_listing": result.get("full_listing", ""),
        "key_selling_points": result.get("key_selling_points", []),
        "call_to_action": result.get("call_to_action", "")
    }