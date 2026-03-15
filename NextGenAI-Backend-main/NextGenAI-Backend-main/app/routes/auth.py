"""
✅ UPDATED Authentication Routes - NextGenAI v2

Changes:
- ❌ Removed free plan auto-assignment
- ✅ User must select plan after onboarding (before tools access)
- ✅ Subscription is optional until user chooses plan
- ✅ All "free" plan references removed

Flow:
1. Register (email, password)
2. Verify code (create account)
3. Onboarding survey (business details)
4. Plan selection page (Starter/Business with monthly/annual, or skip)
5. Stripe checkout (if user selects plan)
6. Tools access granted
"""

from fastapi import APIRouter, Depends, status, HTTPException, Response, Request
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from datetime import datetime, timezone
from jose import jwt
from uuid import UUID
from slowapi import Limiter
from slowapi.util import get_remote_address
from app.database import get_db
from app.schemas.auth import UserCreate, UserResponse, Token, VerifyCodeRequest, ResendCodeRequest
from app.services.auth_service import AuthService
from app.utils.security import get_current_user
from app.models.user import User
from app.models.user_session import UserSession
from app.core.config import settings
from app.core.cache import cache_delete, CacheKeys
import logging

# Setup logger
logger = logging.getLogger(__name__)

# Rate limiter (keyed by IP address)
limiter = Limiter(key_func=get_remote_address)

router = APIRouter(prefix="/auth", tags=["Authentication"])

# ================================
# REGISTER (STEP 1: SEND VERIFICATION CODE)
# ================================
@router.post("/register", status_code=status.HTTP_200_OK)
@limiter.limit("5/minute")
async def register(request: Request, user: UserCreate, db: Session = Depends(get_db)):
    """
    Step 1 of registration: Send verification code to email
    
    User account is NOT created yet.
    Verification code expires in 10 minutes.
    
    Request body:
        {
            "email": "user@example.com",
            "username": "myusername",
            "password": "SecurePassword123"
        }
    """
    return await AuthService.register_user(user, db)


# ================================
# VERIFY CODE (STEP 2: CREATE ACCOUNT)
# ================================
@router.post("/verify", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def verify_code(verify_data: VerifyCodeRequest, db: Session = Depends(get_db)):
    """
    Step 2 of registration: Verify email code and create user account
    
    ✅ UPDATED: No longer creates free subscription
    - User account created WITHOUT subscription
    - User must complete onboarding and select plan
    
    Request body:
        {
            "email": "user@example.com",
            "code": "123456"
        }
    """
    return AuthService.verify_code(verify_data.email, verify_data.code, db)


# ================================
# RESEND VERIFICATION CODE
# ================================
@router.post("/resend-code", status_code=status.HTTP_200_OK)
@limiter.limit("3/minute")
async def resend_code(request: Request, resend_data: ResendCodeRequest, db: Session = Depends(get_db)):
    """
    Resend verification code to email
    
    Use if user didn't receive original code or code expired.
    """
    return await AuthService.resend_verification_code(resend_data.email, db)


# ================================
# LOGIN (CREATES ACTIVE SESSION)
# ================================
@router.post("/login", status_code=status.HTTP_200_OK,
             responses={404: {"description": "User does not exist"},
                        401: {"description": "Incorrect password"}})
@limiter.limit("10/minute")
def login(
    response: Response,
    request: Request,
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db)
):
    """
    Login user and set HTTP-only cookie with JWT token
    
    ✅ UPDATED: Works with or without subscription
    - User can login before selecting plan
    - Subscription status is optional
    
    Request (form data):
        username: user@example.com or username
        password: user password
    """
    logger.info(f"Login attempt for: {form_data.username}")
    
    # Call AuthService (returns dict with access_token and token_type)
    auth_response = AuthService.login_user_form(form_data, db)
    
    # Extract token from response
    token = auth_response["access_token"]
    
    # Use "none" for cross-origin in production, "lax" for same-origin in dev
    samesite_value = "none" if settings.ENVIRONMENT == "production" else "lax"
    
    # Set HTTP-only cookie
    response.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        secure=settings.COOKIE_SECURE,  # True in production
        samesite=samesite_value,        # "none" for production
        domain=None,                     # Don't set domain for cross-origin
        max_age=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/",
    )
    
    logger.info(f"Login successful for: {form_data.username}")

    # Extract CSRF token from auth response
    csrf_token = auth_response.get("csrf_token", "")

    # Set CSRF token as a readable cookie (not HttpOnly) for cross-origin use
    response.set_cookie(
        key="csrftoken",
        value=csrf_token,
        httponly=False,                  # Must be False so JS can read it
        secure=settings.COOKIE_SECURE,
        samesite=samesite_value,
        domain=None,
        max_age=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/",
    )

    # Also send in response header so cross-origin frontend can read it directly
    response.headers["X-CSRFToken"] = csrf_token

    # Get user data including onboarding status
    # form_data.username could be email or username, so query both
    user = db.query(User).filter(
        (User.username == form_data.username) | (User.email == form_data.username)
    ).first()
    
    if not user:
        logger.error(f"User not found after successful login: {form_data.username}")
        raise HTTPException(status_code=404, detail="User not found")
    
    # Return success message with csrf_token in body as fallback
    return {
        "message": "Login successful",
        "token_type": auth_response["token_type"],
        "csrf_token": csrf_token,
        "user": {
            "id": str(user.id),
            "username": user.username,
            "email": user.email,
            "requires_onboarding": not user.has_completed_onboarding
        }
    }


# ================================
# CURRENT USER
# ================================
@router.get("/me", status_code=status.HTTP_200_OK)
def get_current_user_info(
    request: Request,
    response: Response,
    current_user: User = Depends(get_current_user)
):
    """
    Get current user information.
    
    ✅ UPDATED: Returns subscription status (may be None if user hasn't selected plan)
    
    Returns:
        {
            "id": "user-uuid",
            "username": "username",
            "email": "user@example.com",
            "role": "user",
            "remaining": 0,  (if no subscription, 0 credits)
            "subscription_plan": "starter|business|enterprise|null",
            "subscription_status": "active|inactive|none",
            "csrf_token": "..."
        }
    """
    # Re-send CSRF token in header so frontend can pick it up after page refresh
    csrf_token = request.cookies.get("csrftoken", "")
    if csrf_token:
        response.headers["X-CSRFToken"] = csrf_token

    # Get subscription info
    subscription_plan = None
    subscription_status = "none"
    remaining_credits = 0
    
    if current_user.subscription:
        subscription_plan = current_user.subscription.plan.value if current_user.subscription.plan else None
        subscription_status = "active" if current_user.subscription.is_active else "inactive"
        remaining_credits = current_user.subscription.usage_limit - current_user.subscription.usage_count
    else:
        # fall back to any active promo subscription
        for promo_sub in getattr(current_user, "promo_subscriptions", []):
            if promo_sub.is_active and (
                promo_sub.expires_at is None or promo_sub.expires_at > datetime.now(timezone.utc)
            ):
                subscription_plan = "promo"
                subscription_status = "active"
                remaining_credits = promo_sub.usage_limit - promo_sub.usage_count
                break

    return {
        "id": str(current_user.id),
        "username": current_user.username,
        "email": current_user.email,
        "role": current_user.role,
        "remaining": remaining_credits,
        "subscription_plan": subscription_plan,
        "subscription_status": subscription_status,
        "requires_onboarding": not current_user.has_completed_onboarding,
        "onboarding_completed_at": current_user.onboarding_completed_at.isoformat() if current_user.onboarding_completed_at else None,
        "csrf_token": csrf_token
    }


# ================================
# LOGOUT (DEACTIVATES SESSION)
# ================================
@router.post("/logout", status_code=status.HTTP_200_OK)
def logout(
    response: Response,
    request: Request,
    db: Session = Depends(get_db)
):
    """
    Logout user and deactivate session
    
    Removes cookies and marks session as inactive in database.
    """
    # Get token from cookie
    token = request.cookies.get("access_token")
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated"
        )
    
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
        session_id = UUID(payload.get("session_id"))
    except Exception:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    
    session = db.query(UserSession).filter(
        UserSession.id == session_id,
        UserSession.is_active == True
    ).first()
    
    if not session:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session already inactive or not found"
        )
    
    # Deactivate session in database
    session.is_active = False
    session.ended_at = datetime.now(timezone.utc)
    db.commit()

    # Invalidate session cache
    cache_delete(CacheKeys.session(str(session_id)))
    
    # Use same samesite value as login
    samesite_value = "none" if settings.ENVIRONMENT == "production" else "lax"
    
    # Delete the HTTP-only cookie
    response.delete_cookie(
        key="access_token",
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=samesite_value,
        domain=None,
        path="/",
    )
    
    logger.info(f"User logged out successfully")
    
    return {"message": "Logged out successfully"}


# ================================
# LIST USER SESSIONS
# ================================
@router.get("/sessions", status_code=status.HTTP_200_OK)
def list_sessions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    List all active and inactive sessions for the current user
    """
    sessions = db.query(UserSession).filter(
        UserSession.user_id == current_user.id
    ).order_by(UserSession.created_at.desc()).all()
    
    return [
        {
            "session_id": str(s.id),
            "is_active": s.is_active,
            "created_at": s.created_at.isoformat() if s.created_at else None,
            "ended_at": s.ended_at.isoformat() if s.ended_at else None,
        }
        for s in sessions
    ]