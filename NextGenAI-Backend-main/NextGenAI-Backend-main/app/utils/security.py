import os
import bcrypt
from datetime import datetime, timedelta, timezone
from typing import Optional
from jose import jwt, JWTError
from fastapi import Depends, HTTPException, status, Request
from sqlalchemy.orm import Session, joinedload
from app.database import get_db
from app.models.user import User
from app.models.user_session import UserSession
from app.core.config import settings
from app.core.cache import cache_get, cache_set, cache_delete, CacheKeys
import logging

logger = logging.getLogger(__name__)

# ================================
# ENV CONFIG
# ================================
JWT_SECRET_KEY = settings.JWT_SECRET_KEY
JWT_ALGORITHM = settings.JWT_ALGORITHM
JWT_ACCESS_TOKEN_EXPIRE_MINUTES = settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES

# ================================
# PASSWORD HASHING
# ================================
def hash_password(password: str) -> str:
    pwd_bytes = password.encode("utf-8")
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(pwd_bytes, salt)
    return hashed.decode("utf-8")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        password_bytes = plain_password.encode("utf-8")
        hashed_bytes = hashed_password.encode("utf-8")
        return bcrypt.checkpw(password_bytes, hashed_bytes)
    except Exception:
        return False

# ================================
# JWT TOKEN
# ================================
def create_access_token(
    data: dict,
    expires_delta: Optional[timedelta] = None
) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (
        expires_delta
        if expires_delta
        else timedelta(minutes=JWT_ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)
    return encoded_jwt

# ================================
# COOKIE-BASED TOKEN EXTRACTION
# ================================
def get_token_from_cookie(request: Request) -> str:
    """
    Extract JWT token from HTTP-only cookie
    """
    token = request.cookies.get("access_token")
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return token

# ================================
# CURRENT USER DEPENDENCY
# ================================
oauth2_scheme = None  # No longer needed, kept for compatibility

def get_current_user(
    request: Request,
    db: Session = Depends(get_db)
):
    """
    Get current user from HTTP-only cookie
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired session",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    # Extract token from cookie
    token = request.cookies.get("access_token")
    
    if not token:
        logger.warning("Authentication failed: No access_token cookie found")
        raise credentials_exception
    
    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
        
        user_id: str = payload.get("sub")
        session_id: str = payload.get("session_id")
        
        if not user_id or not session_id:
            logger.warning("JWT missing required fields")
            raise credentials_exception
            
    except JWTError as e:
        logger.warning(f"JWT decode error: {type(e).__name__}")
        raise credentials_exception
    
    # -------------------------------------------------------
    # Cache Layer — check session cache before hitting DB
    # Key: session:{session_id} | TTL: 60 seconds
    # On cache hit: fetch user by ID only (no JOIN needed)
    # On cache miss: full JOIN query + populate cache
    # -------------------------------------------------------
    cache_key = CacheKeys.session(session_id)
    cached = cache_get(cache_key)

    if cached:
        # Session is known-valid from cache — just load user + subscription
        user = (
            db.query(User)
            .options(
                joinedload(User.subscription),
                joinedload(User.promo_subscriptions)
            )
            .filter(User.id == cached["user_id"])
            .first()
        )
    else:
        # Cache miss — validate session via DB JOIN
        user = (
            db.query(User)
            .options(
                joinedload(User.subscription),
                joinedload(User.promo_subscriptions)
            )
            .join(UserSession, UserSession.user_id == User.id)
            .filter(
                User.id == user_id,
                UserSession.id == session_id,
                UserSession.is_active == True,
            )
            .first()
        )

        if user:
            # Cache valid session for 60 seconds
            cache_set(cache_key, {"user_id": str(user.id)}, ttl=CacheKeys.SESSION_TTL)

    if not user:
        logger.warning(
            f"User not found or session inactive | "
            f"user_id={user_id} | session_id={session_id}"
        )
        raise credentials_exception
    
    # Compute remaining credits from either paid subscription or promo subscription
    remaining = "unlimited"
    sub = user.subscription
    if sub:
        remaining = (
            sub.usage_limit - sub.usage_count
            if sub.usage_limit is not None
            else "unlimited"
        )
    else:
        for promo_sub in getattr(user, "promo_subscriptions", []):
            if promo_sub.is_active and (
                promo_sub.expires_at is None or promo_sub.expires_at > datetime.now(timezone.utc)
            ):
                remaining = promo_sub.usage_limit - promo_sub.usage_count
                break

    # Attach remaining dynamically
    setattr(user, "remaining_credits", remaining)

    return user