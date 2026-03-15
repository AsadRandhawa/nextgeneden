"""
Chat API Endpoints.

Handles chat interactions with agents via Supervisor or direct agent calls.
"""

import asyncio
import logging
import threading
from typing import Optional

from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session

from app.apis.schemas import ChatRequest, ChatResponse
from app.core.security import sanitize_error_message
from app.core.agent_wrapper import execute_with_timeout
from app.core.boundary_checker import check_intent_scope
from app.brain_ai.storage import get_brain_ai_storage
from app.brain_ai.extractor import extract_business_info
from app.supervisor.agent import SupervisorAgent
from app.supervisor.mapper import map_to_agent_input
from app.supervisor.registry import get_agent, is_agent_available
from app.database import get_db
from app.models.user import User
from app.utils.security import get_current_user
from app.services.credit_service import CreditService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/chat", tags=["chat"])

# Singleton Supervisor instance (lazy initialization with thread-safety)
_supervisor_lock = threading.Lock()
_supervisor: Optional[SupervisorAgent] = None


def get_supervisor() -> SupervisorAgent:
    """Get or create Supervisor agent instance (thread-safe)."""
    global _supervisor
    if _supervisor is None:
        with _supervisor_lock:
            # Double-check pattern to avoid race conditions
            if _supervisor is None:
                _supervisor = SupervisorAgent()
    return _supervisor


@router.post("", response_model=ChatResponse)
async def chat(
    request: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Send a chat message to an agent.

    If agent_id is provided, routes directly to that agent.
    Otherwise, uses Supervisor to automatically route the request.

    Args:
        request: Chat request with message and optional agent_id

    Returns:
        Chat response with agent output or clarification/error message.
    """
    try:
        message = request.message.strip()
        if not message:
            raise HTTPException(status_code=400, detail="Message cannot be empty")

        # Stage 1 — Fast pre-check before any processing
        CreditService.check_credits(current_user, cost=5)

        # ============================================================
        # SHARED BRAIN AI CONTEXT (For All Routing Paths)
        # ============================================================
        user_id = request.user_id or "default"
        session_id = request.session_id or f"{user_id}_global_session"
        
        try:
            from app.apis.speech import get_openai_client
            openai_client = get_openai_client()
            extracted_info = extract_business_info(message, openai_client)
            
            # Save to Brain AI storage (shared across ALL agents for this user_id)
            if extracted_info.get("confidence", 0.0) >= 0.7:
                storage = get_brain_ai_storage()
                storage.save_context(
                    user_id=user_id,
                    session_id=session_id,
                    industry=extracted_info.get("industry"),
                    location=extracted_info.get("location"),
                    business_name=extracted_info.get("business_name"),
                    product_info=extracted_info.get("product_info"),
                    product_details=extracted_info.get("product_details"),
                    goals=extracted_info.get("goals"),
                    website=extracted_info.get("website"),
                    company_size=extracted_info.get("company_size"),
                    confidence=extracted_info.get("confidence", 0.8),
                )
                logger.info(f"Extracted and saved Brain AI context for user_id={user_id}")
        except Exception as e:
            logger.warning(f"Brain AI extraction failed: {e}")

        # Retrieve shared context
        storage = get_brain_ai_storage()
        brain_context = storage.get_context(user_id)
        business_name = brain_context.get("business_name") if brain_context else None
        business_context = {
            k: v for k, v in (brain_context or {}).items()
            if k not in ["user_id", "created_at", "updated_at"]
        } if brain_context else None

        # If specific agent is requested, call it directly
        if request.agent_id:
            agent_id = request.agent_id.lower().strip()

            if not is_agent_available(agent_id):
                raise HTTPException(status_code=404, detail=f"Agent '{agent_id}' not found")

            try:
                agent = get_agent(agent_id)
                if not agent:
                    raise HTTPException(status_code=500, detail=f"Failed to initialize agent '{agent_id}'")

                # Map input to agent-specific format
                agent_input = map_to_agent_input(
                    agent_id, 
                    message, 
                    user_id, 
                    session_id,
                    business_name=business_name,
                    business_context=business_context,
                )

                # V1 SAFEGUARD: Pre-LLM boundary check (Rule 2)
                # Check if request is out-of-scope BEFORE calling LLM
                is_in_scope, refusal_message = check_intent_scope(
                    message, 
                    agent_id,
                    use_llm_fallback=False,  # Fast keyword check only for now
                )
                
                if not is_in_scope:
                    logger.info(f"Request out-of-scope for agent {agent_id}, refusing immediately")
                    return ChatResponse(
                        status="clarifying",
                        content=None,
                        agent_id=agent_id,
                        clarification_message=refusal_message,
                        error_message=None,
                        request_id=agent_input.get("request_id"),
                    )
                
                # Process request with timeout wrapper (Rule 1)
                # Pass agent_id for intelligent timeout determination (email sequences get 30s, others 12s)
                logger.info(f"Processing request with agent {agent_id}: {message[:100]}")
                result = await asyncio.to_thread(
                    execute_with_timeout,
                    agent.process,
                    agent_input,
                    timeout=None,  # Auto-determine based on agent_id and task_type
                    agent_id=agent_id,
                )
                
                # Extract response fields
                status = result.get("status", "error")
                content = result.get("output_content") or result.get("content")
                clarification = result.get("clarification_message")
                error_message = result.get("error_message")
                request_id = result.get("request_id")

                # Stage 2 — Atomic locked deduction only on successful completion
                # If agent failed or returned clarification, no credits deducted
                if status == "completed":
                    remaining = CreditService.deduct_credits(current_user.id, cost=5, db=db)
                else:
                    remaining = (
                        current_user.subscription.usage_limit - current_user.subscription.usage_count
                        if current_user.subscription and current_user.subscription.usage_limit
                        else "unlimited"
                    )

                return ChatResponse(
                    status=status,
                    content=content,
                    agent_id=agent_id,
                    clarification_message=clarification,
                    error_message=error_message,
                    request_id=request_id,
                    remaining=remaining,
                )
            except HTTPException:
                raise
            except Exception as e:
                sanitized_error = sanitize_error_message(str(e))
                logger.error(f"Error processing request with agent {agent_id}: {sanitized_error}", exc_info=True)
                raise HTTPException(status_code=500, detail="Agent processing failed.")

        # Otherwise, use Supervisor for automatic routing
        else:
            supervisor = get_supervisor()
            supervisor_input = {
                "user_input": message,
                "user_id": user_id,
                "business_name": business_name,
                "business_context": business_context,
            }

            logger.info(f"Processing request with Supervisor: {message[:100]}")
            # V1 SAFEGUARD: Wrap Supervisor execution with timeout (Rule 1)
            result = await asyncio.to_thread(
                execute_with_timeout,
                supervisor.process,
                supervisor_input
            )

            # Extract response from Supervisor result
            status = result.get("status", "error")
            agent_result = result.get("agent_result", {})

            # Supervisor returns agent_result which contains the actual agent response
            if agent_result:
                content = agent_result.get("output_content") or agent_result.get("content")
                clarification = agent_result.get("clarification_message")
                error_message = agent_result.get("error_message") or result.get("error_message")
                selected_agent = result.get("selected_agent")
                request_id = agent_result.get("request_id") or result.get("correlation_id")
            else:
                content = result.get("output_content")
                clarification = result.get("clarification_message")
                error_message = result.get("error_message")
                selected_agent = result.get("selected_agent")
                request_id = result.get("correlation_id")

            # Stage 2 — Atomic locked deduction only on successful completion
            # If supervisor failed or returned clarification, no credits deducted
            if status == "completed":
                remaining = CreditService.deduct_credits(current_user.id, cost=5, db=db)
            else:
                remaining = (
                    current_user.subscription.usage_limit - current_user.subscription.usage_count
                    if current_user.subscription and current_user.subscription.usage_limit
                    else "unlimited"
                )

            return ChatResponse(
                status=status,
                content=content,
                agent_id=selected_agent,
                clarification_message=clarification,
                error_message=error_message,
                request_id=request_id,
                remaining=remaining,
            )

    except HTTPException:
        raise
    except Exception as e:
        # Sanitize error message to prevent API key or sensitive data leakage
        sanitized_error = sanitize_error_message(str(e))
        logger.error(f"Error processing chat request: {sanitized_error}", exc_info=True)
        # Use generic error message for user-facing response
        raise HTTPException(status_code=500, detail="Chat processing failed. Please try again or contact support.")