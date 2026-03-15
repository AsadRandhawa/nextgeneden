import json
import re
from typing import Dict, Any
from app.core.llm import generate_text
from app.prompts.paid.market_research_prompt import MARKET_RESEARCH_SYSTEM_PROMPT
from app.schemas.paid.market_research import MarketResearchRequest


def generate_market_research(data: dict) -> Dict[str, Any]:
    """
    Generates professional market research reports
    
    Args:
        data: MarketResearchRequest containing business details and research parameters
    
    Returns:
        Dictionary containing:
            - business_name: Business name
            - industry: Industry/sector
            - research_type: Type of research conducted
            - executive_summary: High-level overview (100-150 words)
            - key_findings: 5-8 bullet points
            - detailed_analysis: Comprehensive analysis (500-800 words)
            - recommendations: 3-5 actionable recommendations
            - methodology_note: Research approach explanation
            - next_steps: 3-4 suggested next actions
    
    Raises:
        ValueError: If LLM does not return valid JSON
    """
    
    # Build optional context
    optional_context = []
    
    if data.get("business_description"):
        optional_context.append(f"Business Description: {data.get('business_description')}")

    if data.get("key_competitors"):
        competitors_text = ", ".join(data.get("key_competitors"))
        optional_context.append(f"Key Competitors: {competitors_text}")

    if data.get("specific_questions"):
        optional_context.append(f"Specific Questions to Address: {data.get('specific_questions')}")

    if data.get("time_frame"):
        optional_context.append(f"Time Frame: {data.get('time_frame')}")

    if data.get("geographic_focus"):
        optional_context.append(f"Geographic Focus: {data.get('geographic_focus')}")

    if data.get("budget_range"):
        optional_context.append(f"Budget/Revenue Range: {data.get('budget_range')}")
    
    optional_text = "\n".join(optional_context) if optional_context else "None provided"
    
    # Research type specific guidance
    research_guidance = {
        "Competitor Analysis": "Focus on competitive landscape, positioning, differentiation strategies, and market gaps.",
        "SWOT Analysis": "Provide balanced analysis of Strengths, Weaknesses, Opportunities, and Threats with strategic implications.",
        "Audience Persona": "Create detailed customer personas with demographics, behaviors, pain points, and buying journey.",
        "Market Trends": "Analyze current and emerging trends, their impact, and strategic opportunities.",
        "Full Market Research Report": "Provide comprehensive analysis covering competitors, SWOT, audience, and trends."
    }
    
    # Build complete user prompt
    user_prompt = f"""
RESEARCH REQUEST:

Business Name: {data.get("business_name")}
Industry/Sector: {data.get("industry")}
Research Type: {data.get("research_type")}
Target Market: {data.get("target_market")}

ADDITIONAL CONTEXT:
{optional_text}

RESEARCH FOCUS:
{research_guidance.get(data.get('research_type'), "")}

TASK:
Conduct a {data.get('research_type')} for {data.get('business_name')} in the {data.get('industry')} industry.
Provide strategic insights, actionable recommendations, and data-informed analysis.
Use the exact JSON format specified in the system prompt.
"""
    
    # Generate research report
    raw_response = generate_text(
        system_prompt=MARKET_RESEARCH_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        temperature=0.75,
        max_tokens=3000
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
        "executive_summary",
        "key_findings",
        "detailed_analysis",
        "recommendations",
        "methodology_note",
        "next_steps"
    ]
    
    for field in required_fields:
        if field not in result:
            raise ValueError(f"LLM response missing required field: {field}")
    
    # Return structured response
    return {
        "business_name": data.get("business_name"),
        "industry": data.get("industry"),
        "research_type": data.get("research_type"),
        "executive_summary": result.get("executive_summary", ""),
        "key_findings": result.get("key_findings", []),
        "detailed_analysis": result.get("detailed_analysis", ""),
        "recommendations": result.get("recommendations", []),
        "methodology_note": result.get("methodology_note", ""),
        "next_steps": result.get("next_steps", [])
    }