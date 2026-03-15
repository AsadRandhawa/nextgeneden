from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.schemas.blog_seo import BlogSEORequest
from app.services.blog_seo_service import generate_blog_topics
from app.services.credit_service import CreditService
from app.utils.security_helper import SecurityHelper
from app.database import get_db
from app.models.user import User
from app.utils.security import get_current_user

router = APIRouter(prefix="/blog-seo", tags=["Blog Topic + SEO Generator"])


@router.post("/generate")
def generate_blog_seo(
    request: BlogSEORequest,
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

    result = generate_blog_topics(request)

    # Stage 2 — Atomic locked deduction after generation
    remaining = CreditService.deduct_credits(user.id, cost=2, db=db)

    return {
        "blog_topics": result,
        "remaining": remaining
    }