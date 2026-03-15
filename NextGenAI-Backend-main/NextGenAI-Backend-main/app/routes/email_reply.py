from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.schemas.email_reply import EmailReplyRequest
from app.services.email_reply_service import generate_email_reply
from app.services.credit_service import CreditService
from app.utils.security_helper import SecurityHelper
from app.database import get_db
from app.models.user import User
from app.utils.security import get_current_user

router = APIRouter(prefix="/email-reply", tags=["Email Reply Generator"])


@router.post("/generate")
def generate_reply(
    request: EmailReplyRequest,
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
    }, max_length=SecurityHelper.MAX_LENGTH_LONG)  # Email body can be longer

    result = generate_email_reply(request)

    # Stage 2 — Atomic locked deduction after generation
    remaining = CreditService.deduct_credits(user.id, cost=2, db=db)

    return {
        "email_replies": result,
        "remaining": remaining
    }