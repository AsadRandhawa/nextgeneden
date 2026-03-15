import json
import re
from typing import Dict, Any
from app.core.llm import generate_text
from app.prompts.paid.video_script_prompt import VIDEO_SCRIPT_SYSTEM_PROMPT


def generate_video_script(data: dict) -> Dict[str, Any]:
    """
    Generates professional video scripts for YouTube and TikTok
    
    Args:
        data: Dictionary containing video script details and requirements
    
    Returns:
        Dictionary containing:
            - profile_name: Profile name
            - video_type: Type of video (short-form/long-form/hook)
            - topic: Video topic
            - hook: Attention-grabbing opening (3-5 seconds)
            - script: Complete video script with cues
            - visual_suggestions: 3-5 B-roll/visual ideas
            - music_mood: Suggested background music style
            - hashtags: 5-10 relevant hashtags
            - posting_tips: 2-3 platform tips
            - estimated_duration: Video length estimate
    
    Raises:
        ValueError: If LLM does not return valid JSON
    """
    
    # Build key points text
    key_points_text = ""
    if data.get("key_points") and len(data.get("key_points")) > 0:
        points_list = "\n".join([f"- {point}" for point in data.get("key_points")])
        key_points_text = f"\n\nKEY POINTS TO COVER:\n{points_list}"
    
    # Build optional details
    optional_details = []
    
    if data.get("video_length"):
        optional_details.append(f"Target Length: {data.get('video_length')}")
    
    if data.get("tone"):
        optional_details.append(f"Tone: {data.get('tone')}")
    
    if data.get("call_to_action"):
        optional_details.append(f"Call-to-Action: {data.get('call_to_action')}")
    
    if data.get("brand_name"):
        optional_details.append(f"Brand/Channel: {data.get('brand_name')}")
    
    if data.get("additional_notes"):
        optional_details.append(f"Additional Notes: {data.get('additional_notes')}")
    
    optional_text = "\n".join(optional_details) if optional_details else "None"
    
    # Video type specific guidance
    video_type_guidance = {
        "Short-Form (TikTok, YouTube Shorts, Instagram Reels)": "Create a fast-paced, attention-grabbing short-form script (15-90 seconds). Hook immediately, deliver value quickly, end with strong CTA. Include [ON-SCREEN TEXT] and [B-ROLL] cues.",
        "Long-Form (YouTube Video)": "Create a structured long-form YouTube script (5-20 minutes). Include clear sections, timestamps, retention hooks, and engagement points. Build depth while maintaining pacing.",
        "Hook Generator Only": "Generate 5-7 powerful hook variations optimized for different angles and emotional triggers. Explain why each hook works."
    }
    
    # Build complete user prompt
    user_prompt = f"""
VIDEO SCRIPT REQUEST:

Video Type: {data.get("video_type")}
Topic: {data.get("topic")}
Video Style: {data.get("video_style")}
Target Audience: {data.get("target_audience")}{key_points_text}

ADDITIONAL REQUIREMENTS:
{optional_text}

SCRIPT FOCUS:
{video_type_guidance.get(data.get("video_type"), "")}

TASK:
Create a high-performing, platform-optimized video script for "{data.get('topic')}" in the {data.get('video_style')} style.
Write a script that maximizes viewer retention, engagement, and algorithmic performance.
Use the exact JSON format specified in the system prompt.
"""
    
    # Generate video script
    raw_response = generate_text(
        system_prompt=VIDEO_SCRIPT_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        temperature=0.85,
        max_tokens=2500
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
        "hook",
        "script",
        "visual_suggestions",
        "music_mood",
        "hashtags",
        "posting_tips",
        "estimated_duration"
    ]
    
    for field in required_fields:
        if field not in result:
            raise ValueError(f"LLM response missing required field: {field}")
    
    # Return structured response
    return {
        "profile_name": data.get("profile_name"),
        "video_type": data.get("video_type"),
        "topic": data.get("topic"),
        "hook": result.get("hook", ""),
        "script": result.get("script", ""),
        "visual_suggestions": result.get("visual_suggestions", []),
        "music_mood": result.get("music_mood", ""),
        "hashtags": result.get("hashtags", []),
        "posting_tips": result.get("posting_tips", []),
        "estimated_duration": result.get("estimated_duration", "")
    }