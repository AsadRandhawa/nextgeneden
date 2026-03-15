from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import datetime, timezone
from app.database import get_db
from app.models.user import User
from app.models.onboarding_survey import OnboardingSurvey
from app.schemas.onboarding_survey import OnboardingSurveyCreate, OnboardingSurveyResponse
from app.routes.auth import get_current_user
import logging

router = APIRouter(prefix="/onboarding-survey", tags=["Onboarding Survey"])

logger = logging.getLogger("uvicorn.error")


@router.get("/", response_model=OnboardingSurveyResponse)
def get_onboarding_survey(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Get the current user's onboarding survey.
    Returns 404 if the user has not submitted a survey yet (e.g. skipped onboarding).
    """
    try:
        survey = db.query(OnboardingSurvey).filter(OnboardingSurvey.user_id == current_user.id).first()

        if not survey:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No onboarding survey found for this user"
            )

        return survey

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching onboarding survey: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to fetch survey"
        )


@router.post("/", response_model=OnboardingSurveyResponse)
def submit_onboarding_survey(
    survey_data: OnboardingSurveyCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Submit the onboarding survey responses.
    If a survey already exists for the user, update it (or create new one, depending on logic).
    Also marks user as having completed onboarding.
    """
    try:
        # Use row lock to prevent concurrent updates
        existing_survey = db.query(OnboardingSurvey).filter(
            OnboardingSurvey.user_id == current_user.id
        ).with_for_update().first()
        
        if existing_survey:
            # Update existing
            for key, value in survey_data.model_dump(exclude_unset=True).items():
                setattr(existing_survey, key, value)
        else:
            # Create new
            existing_survey = OnboardingSurvey(
                user_id=current_user.id,
                **survey_data.model_dump()
            )
            db.add(existing_survey)
        
        # Mark onboarding as completed
        current_user.has_completed_onboarding = True
        current_user.onboarding_completed_at = datetime.now(timezone.utc)
        
        db.commit()
        db.refresh(existing_survey)
        return existing_survey
            
    except Exception as e:
        logger.error(f"Error submitting onboarding survey: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to submit survey"
        )