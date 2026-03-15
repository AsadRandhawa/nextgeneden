"""
Agent Management API Endpoints.

Handles agent listing, activation, and deactivation.
"""

import logging
from typing import List

from fastapi import APIRouter, HTTPException

from app.apis.schemas import AgentInfo, AgentToggleRequest, AgentToggleResponse
from app.core.security import sanitize_error_message

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/agents", tags=["agents"])

# Agent metadata mapping (UI-friendly names and descriptions)
AGENT_METADATA = {
    "virtual_assistant": {
        "name": "Virtual Assistant",
        "description": "Summaries, task lists, email/message drafts",
        "task_types": ["summary", "task_list", "draft"],
    },
    "seo_specialist": {
        "name": "SEO Specialist",
        "description": "SEO strategy, keywords, content planning",
        "task_types": ["keyword_research", "seo_analysis", "content_plan"],
    },
    "sales_strategist": {
        "name": "Sales Strategist",
        "description": "Sales scripts, pitch decks, sales frameworks",
        "task_types": ["sales_script", "pitch_deck", "sales_framework"],
    },
    "personal_growth_coach": {
        "name": "Personal Growth Coach",
        "description": "Daily plans, checklists, routines",
        "task_types": ["daily_plan", "checklist", "routine"],
    },
    "email_marketer": {
        "name": "Email Marketer",
        "description": "Email sequences, newsletters, subject lines",
        "task_types": ["email_sequence", "newsletter", "subject_lines"],
    },
    "ecommerce_specialist": {
        "name": "Ecommerce Specialist",
        "description": "Product listings, SEO copy, recommendations",
        "task_types": ["listing", "seo_copy", "recommendations"],
    },
    "copywriter": {
        "name": "Copywriter",
        "description": "Ads, product descriptions, blog posts",
        "task_types": ["ads", "product_description", "blog"],
    },
    "social_media_manager": {
        "name": "Social Media Manager",
        "description": "Captions, hashtags, content calendars, and image prompts",
        "task_types": ["captions", "calendar", "image_prompts"],
    },
    "customer_support_assistant": {
        "name": "Customer Support Assistant",
        "description": "FAQs, suggested replies, ticket summaries, and email drafts",
        "task_types": ["faq", "reply", "summary", "email"],
    },
    "data_analyst": {
        "name": "Data Analyst",
        "description": "Data analysis, insights, and recommendations",
        "task_types": ["analysis", "insight", "recommendation"],
    },
    "recruiter": {
        "name": "Recruiter",
        "description": "Job postings, screening criteria, and interview questions",
        "task_types": ["job_posting", "screening_criteria", "interview_questions"],
    },
    "business_strategist": {
        "name": "Business Strategist",
        "description": "Strategic plans, market analyses, and action roadmaps",
        "task_types": ["strategic_plan", "market_analysis", "action_roadmap"],
    },
}

# In-memory agent state (in production, use Redis or database)
_agent_states: dict[str, bool] = {}


def _get_agent_state(agent_id: str) -> bool:
    """Get agent activation state."""
    return _agent_states.get(agent_id, False)


def _set_agent_state(agent_id: str, active: bool) -> None:
    """Set agent activation state."""
    _agent_states[agent_id] = active
    logger.info(f"Agent {agent_id} set to {'active' if active else 'inactive'}")


@router.get("", response_model=List[AgentInfo])
async def list_agents():
    """
    List all available agents with their metadata and activation status.

    Returns:
        List of agent information including activation status.
    """
    try:
        agents = []
        
        # Return all agents from metadata (don't depend on registry which may have import issues)
        for agent_id, metadata in AGENT_METADATA.items():
            agents.append(
                AgentInfo(
                    id=agent_id,
                    name=metadata["name"],
                    description=metadata["description"],
                    task_types=metadata["task_types"],
                    active=_get_agent_state(agent_id),
                )
            )

        return agents
    except Exception as e:
        # Sanitize error message to prevent sensitive data leakage
        sanitized_error = sanitize_error_message(str(e))
        logger.error(f"Error listing agents: {sanitized_error}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to list agents. Please try again.")


@router.get("/{agent_id}", response_model=AgentInfo)
async def get_agent(agent_id: str):
    """
    Get information about a specific agent.

    Args:
        agent_id: Agent identifier (snake_case)

    Returns:
        Agent information including activation status.
    """
    try:
        agent_id = agent_id.lower().strip()

        if agent_id not in AGENT_METADATA:
            raise HTTPException(status_code=404, detail=f"Agent '{agent_id}' not found")

        metadata = AGENT_METADATA[agent_id]
        return AgentInfo(
            id=agent_id,
            name=metadata["name"],
            description=metadata["description"],
            task_types=metadata["task_types"],
            active=_get_agent_state(agent_id),
        )
    except HTTPException:
        raise
    except Exception as e:
        # Sanitize error message to prevent sensitive data leakage
        sanitized_error = sanitize_error_message(str(e))
        logger.error(f"Error getting agent {agent_id}: {sanitized_error}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to get agent '{agent_id}'. Please try again.")


@router.post("/{agent_id}/toggle", response_model=AgentToggleResponse)
async def toggle_agent(agent_id: str, request: AgentToggleRequest):
    """
    Activate or deactivate an agent.

    Args:
        agent_id: Agent identifier (snake_case)
        request: Toggle request with active boolean

    Returns:
        Updated agent state.
    """
    try:
        agent_id = agent_id.lower().strip()

        if agent_id not in AGENT_METADATA:
            raise HTTPException(status_code=404, detail=f"Agent '{agent_id}' not found")

        _set_agent_state(agent_id, request.active)
        return AgentToggleResponse(
            agent_id=agent_id,
            active=request.active,
            message=f"Agent {'activated' if request.active else 'deactivated'} successfully",
        )
    except HTTPException:
        raise
    except Exception as e:
        # Sanitize error message to prevent sensitive data leakage
        sanitized_error = sanitize_error_message(str(e))
        logger.error(f"Error toggling agent {agent_id}: {sanitized_error}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to toggle agent '{agent_id}'. Please try again.")
