from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.schemas.content_ideas import ContentIdeasRequest
from app.services.content_ideas_service import generate_content_ideas
from app.services.credit_service import CreditService
from app.utils.security_helper import SecurityHelper
from app.database import get_db
from app.models.user import User
from app.utils.security import get_current_user

router = APIRouter(prefix="/content-ideas", tags=["Content Ideas Generator"])


@router.post("/generate")
def generate_ideas(
    request: ContentIdeasRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Stage 1 — Fast pre-check before AI call
    CreditService.check_credits(user, cost=2)

    # Sanitize all user-supplied text fields before AI call
    SecurityHelper.sanitize_fields({
        field: getattr(request, field)
        for field in type(request).model_fields
        if isinstance(getattr(request, field, None), str)
    })

    result = generate_content_ideas(request)

    # Stage 2 — Atomic locked deduction after generation
    remaining = CreditService.deduct_credits(user.id, cost=2, db=db)

    return {
        "content_ideas": result,
        "remaining": remaining
    }