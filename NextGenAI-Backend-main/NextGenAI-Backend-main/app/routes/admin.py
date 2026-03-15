from fastapi import APIRouter, Depends , HTTPException , status
from sqlalchemy.orm import Session
from uuid import UUID

from app.database import get_db
from app.schemas.admin import UserAdminResponse
from app.schemas.subscription import SubscriptionUpdate
from app.services.admin_service import AdminService
from app.utils.admin_guard import admin_required

router = APIRouter(
    prefix="/admin",
    tags=["Admin"]
)


# ================================
# GET ALL USERS
# ================================
@router.get("/users", response_model=list[UserAdminResponse])
def get_all_users(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    _=Depends(admin_required)
):
    """
    Return all users along with their subscription info and usage.
    Admin-only route.
    """
    return AdminService.get_all_users(db, skip, limit)


# ================================
# GET SINGLE USER
# ================================
@router.get("/users/{user_id}", response_model=UserAdminResponse)
def get_user_details(
    user_id: UUID,
    db: Session = Depends(get_db),
    _=Depends(admin_required)
):
    """
    Get detailed information about a specific user.
    Admin-only route.
    """
    return AdminService.get_user_by_id(db, user_id)


# ================================
# UPDATE USER SUBSCRIPTION
# ================================
@router.put("/users/{user_id}/subscription", response_model=UserAdminResponse)
def update_user_subscription(
    user_id: UUID,
    sub_data: SubscriptionUpdate,
    db: Session = Depends(get_db),
    _=Depends(admin_required)
):
    """
    Update subscription info for a user.
    Creates subscription if missing.
    Admin-only route.
    """
    return AdminService.update_subscription(db, user_id, sub_data)


# ================================
# RESET USER USAGE COUNT
# ================================
@router.post("/users/{user_id}/reset-usage")
def reset_user_usage(
    user_id: UUID,
    db: Session = Depends(get_db),
    _=Depends(admin_required)
):
    """
    Reset usage count for a user's subscription.
    Admin-only route.
    """
    AdminService.reset_usage(db, user_id)
    return {"message": "Usage count reset successfully", "user_id": str(user_id)}


# ================================
# DELETE USER
# ================================
@router.delete("/users/{user_id}")
def delete_user(
    user_id: UUID,
    db: Session = Depends(get_db),
    _=Depends(admin_required)
):
    """
    Delete a user and their subscription.
    Cannot delete admin users.
    Admin-only route.
    """
    AdminService.delete_user(db, user_id)
    return {"message": "User deleted successfully", "user_id": str(user_id)}

# ================================
# PROMO CODES (ADMIN)
# ================================
from app.schemas.promo_code import (
    PromoCodeCreate,
    PromoCodeUpdate,
    PromoCodeResponse,
)
from app.services.promo_code_service import PromoCodeService


@router.post("/promo-codes", response_model=PromoCodeResponse)
def create_promo_code(
    promo_data: PromoCodeCreate,
    db: Session = Depends(get_db),
    _=Depends(admin_required),
):
    """Create a new promo code. Admin only."""
    promo = PromoCodeService.create_promo_code(
        db,
        code=promo_data.code,
        credit_amount=promo_data.credit_amount,
        max_uses=promo_data.max_uses,
        starts_at=promo_data.starts_at,
        expires_at=promo_data.expires_at,
        description=promo_data.description,
        created_by=None,  # can populate from current_user if needed
    )
    return promo


@router.get("/promo-codes", response_model=list[PromoCodeResponse])
def list_promo_codes(
    active: bool = False,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    _=Depends(admin_required),
):
    """List promo codes; optional filter to only active codes."""
    promos = PromoCodeService.list_promo_codes(db, active_only=active, skip=skip, limit=limit)
    return promos


@router.get("/promo-codes/{promo_id}", response_model=PromoCodeResponse)
def get_promo_code(
    promo_id: UUID,
    db: Session = Depends(get_db),
    _=Depends(admin_required),
):
    """Get details for a single promo code."""
    promo = PromoCodeService.get_promo_code(db, str(promo_id))
    if not promo:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Promo code not found")
    return promo


@router.put("/promo-codes/{promo_id}", response_model=PromoCodeResponse)
def update_promo_code(
    promo_id: UUID,
    update: PromoCodeUpdate,
    db: Session = Depends(get_db),
    _=Depends(admin_required),
):
    """Modify an existing promo code."""
    promo = PromoCodeService.update_promo_code(db, str(promo_id), **update.dict(exclude_unset=True))
    return promo


@router.delete("/promo-codes/{promo_id}")
def delete_promo_code(
    promo_id: UUID,
    db: Session = Depends(get_db),
    _=Depends(admin_required),
):
    """Deactivate (soft-delete) a promo code."""
    PromoCodeService.delete_promo_code(db, str(promo_id))
    return {"message": "Promo code deactivated", "promo_id": str(promo_id)}


# ================================
# DASHBOARD STATISTICS
# ================================
@router.get("/stats")
def get_dashboard_stats(
    db: Session = Depends(get_db),
    _=Depends(admin_required)
):
    """
    Get statistics for admin dashboard:
    - Total users
    - Users by plan (free/premium)
    - Active subscriptions
    - Revenue estimate
    Admin-only route.
    """
    return AdminService.get_dashboard_stats(db)