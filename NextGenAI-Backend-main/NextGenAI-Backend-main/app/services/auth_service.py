from datetime import datetime, timezone, timedelta
from sqlalchemy import or_
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from fastapi.security import OAuth2PasswordRequestForm
from app.models.user import User
from app.models.user_session import UserSession
from app.models.subscription import Subscription
from app.models.verification_code import VerificationCode
from app.models.enums import SubscriptionPlan, BillingCycle
from app.utils.security import hash_password, verify_password, create_access_token
from app.services.email_service import EmailService
from app.core.config import settings
import secrets
import logging

logger = logging.getLogger(__name__)


class AuthService:
    """
    ✅ UPDATED: Handles authentication for NextGenAI v2 (Starter/Business/Enterprise)
    
    Key changes:
    - ❌ REMOVED: Free subscription auto-creation on signup
    - ❌ REMOVED: Free tier credit reset logic on login
    - ✅ ADDED: User account created WITHOUT subscription (optional until plan selection)
    - ✅ ADDED: Support for monthly/annual billing cycles
    
    Authentication flow:
    1. Register (email, username, password)
    2. Verify email code
    3. Create user WITHOUT subscription
    4. User selects plan after onboarding (separate flow)
    5. Stripe checkout creates subscription
    """
    
    @staticmethod
    def generate_verification_code(length=6):
        """Generate cryptographically secure random numeric verification code"""
        return ''.join([str(secrets.randbelow(10)) for _ in range(length)])
    
    @staticmethod
    async def register_user(user_data, db: Session):
        """
        Step 1: Create verification code and send email (user not created yet)
        ASYNC - handles multiple registrations simultaneously
        
        Args:
            user_data: UserCreate schema with email, username, password
            db: Database session
            
        Returns:
            Dict with message and expiry time
        """
        # Check if email already exists
        existing_user = db.query(User).filter(
            User.email == user_data.email
        ).first()
        
        if existing_user:
            logger.warning(
                f"Registration failed - email already registered",
                extra={"email": user_data.email}
            )
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email already registered"
            )
        
        # Check if username is taken
        existing_username = db.query(User).filter(
            User.username == user_data.username
        ).first()
        
        if existing_username:
            logger.warning(
                f"Registration failed - username taken",
                extra={"username": user_data.username}
            )
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Username already taken"
            )
        
        # Delete any existing unverified codes for this email (cleanup)
        db.query(VerificationCode).filter(
            VerificationCode.email == user_data.email,
            VerificationCode.is_verified == False
        ).delete()
        db.commit()
        
        # Generate verification code (cryptographically secure 6 digits)
        code = AuthService.generate_verification_code(6)
        
        # Store verification code with user data
        # This holds the registration data until email is verified
        verification = VerificationCode(
            email=user_data.email,
            code=code,
            username=user_data.username,
            hashed_password=hash_password(user_data.password),
            is_verified=False,
            is_used=False,
            created_at=datetime.now(timezone.utc),
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=10)
        )
        
        db.add(verification)
        db.commit()
        db.refresh(verification)
        
        # Send verification email - ASYNC operation
        email_sent = await EmailService.send_verification_code(
            to_email=user_data.email,
            code=code,
            username=user_data.username
        )
        
        if not email_sent:
            logger.warning(f"Failed to send verification email to {user_data.email}")
        
        logger.info(
            f"Registration initiated - verification code sent",
            extra={"email": user_data.email, "username": user_data.username}
        )
        
        return {
            "message": "Verification code sent to your email",
            "email": user_data.email,
            "expires_in_minutes": 10
        }
    
    @staticmethod
    def verify_code(email: str, code: str, db: Session):
        """
        Step 2: Verify email code and create user account
        
        ✅ UPDATED: No longer creates free subscription!
        - User account created WITHOUT subscription
        - User will select plan (Starter/Business/Enterprise) after onboarding
        - Subscription is created only AFTER user chooses plan and completes Stripe checkout
        
        Args:
            email: Email address to verify
            code: 6-digit verification code from email
            db: Database session
            
        Returns:
            User object (no subscription attached)
        """
        # Find verification code
        verification = db.query(VerificationCode).filter(
            VerificationCode.email == email,
            VerificationCode.code == code,
            VerificationCode.is_verified == False,
            VerificationCode.is_used == False
        ).first()
        
        if not verification:
            logger.warning(
                f"Verification failed - code not found or invalid",
                extra={"email": email}
            )
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or expired verification code"
            )
        
        # Check if code is expired (10 minute expiry)
        if verification.is_expired():
            logger.warning(
                f"Verification failed - code expired",
                extra={"email": email}
            )
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Verification code has expired. Please request a new one."
            )
        
        # Mark verification as verified and used
        verification.is_verified = True
        verification.is_used = True
        db.commit()
        
        # Create user account
        user = User(
            username=verification.username,
            email=verification.email,
            hashed_password=verification.hashed_password,
            role="user",
            is_active=True
        )
        
        db.add(user)
        db.commit()
        db.refresh(user)
        
        # ❌ REMOVED: Old code that created free subscription
        # The old code was:
        # ```python
        # free_tier_credits = settings.PLAN_CREDITS.get("free", 100)
        # subscription = Subscription(
        #     user_id=user.id,
        #     plan=SubscriptionPlan.free,  # ❌ FREE PLAN DOESN'T EXIST ANYMORE!
        #     usage_limit=free_tier_credits,
        #     usage_count=0,
        #     is_active=True,
        #     billing_cycle="monthly",
        #     auto_renew=True,
        #     payment_status="pending",
        #     expires_at=datetime.now(timezone.utc) + timedelta(days=30),
        #     renewal_date=datetime.now(timezone.utc) + timedelta(days=30),
        #     cancel_at_period_end=False,
        # )
        # db.add(subscription)
        # db.commit()
        # ```
        #
        # This is no longer needed because:
        # 1. Free plan doesn't exist in new pricing (v2)
        # 2. User will select plan (Starter/Business/Enterprise) after onboarding
        # 3. Subscription creation happens after Stripe checkout (not at signup)
        
        logger.info(
            f"User account created (no subscription yet)",
            extra={
                "user_id": str(user.id),
                "email": user.email,
                "username": user.username,
                "next_step": "Onboarding survey → Plan selection"
            }
        )
        
        return user
    
    @staticmethod
    async def resend_verification_code(email: str, db: Session):
        """
        Resend verification code to email
        ASYNC - handles multiple resend requests simultaneously
        
        Use if user didn't receive original code or code expired.
        
        Args:
            email: Email to resend code to
            db: Database session
            
        Returns:
            Dict with message and expiry time
        """
        # Check if user already exists and is verified
        existing_user = db.query(User).filter(User.email == email).first()
        if existing_user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email already registered and verified"
            )
        
        # Find the most recent unverified code for this email
        verification = db.query(VerificationCode).filter(
            VerificationCode.email == email,
            VerificationCode.is_verified == False,
            VerificationCode.is_used == False
        ).order_by(VerificationCode.created_at.desc()).first()
        
        if not verification:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No pending verification found for this email. Please sign up again."
            )
        
        # Generate new verification code
        new_code = AuthService.generate_verification_code(6)
        
        # Update verification record with new code and expiry
        verification.code = new_code
        verification.created_at = datetime.now(timezone.utc)
        verification.expires_at = datetime.now(timezone.utc) + timedelta(minutes=10)
        
        db.commit()
        
        # Send new verification email - ASYNC operation
        email_sent = await EmailService.send_verification_code(
            to_email=email,
            code=new_code,
            username=verification.username
        )
        
        if not email_sent:
            logger.warning(f"Failed to resend verification email to {email}")
        
        logger.info(f"Verification code resent", extra={"email": email})
        
        return {
            "message": "Verification code resent to your email",
            "email": email,
            "expires_in_minutes": 10
        }
    
    @staticmethod
    def login_user_form(
        form_data: OAuth2PasswordRequestForm,
        db: Session
    ):
        """
        Login user and create session with JWT token
        
        ✅ UPDATED: Removed free tier credit reset logic
        - ❌ REMOVED: Free tier credit reset on login (no free plan exists)
        - ✅ WORKS: With or without subscription (user can skip plan selection)
        - ✅ TRACKS: Subscription status (may be None if user hasn't chosen plan)
        
        Args:
            form_data: OAuth2 login credentials (username/email + password)
            db: Database session
            
        Returns:
            Dict with access_token, token_type, csrf_token
        """
        # Find user by username OR email
        user = db.query(User).filter(
            or_(
                User.email == form_data.username,
                User.username == form_data.username
            )
        ).first()
        
        if not user:
            logger.warning(
                f"Login failed - user not found",
                extra={"username_or_email": form_data.username}
            )
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User does not exist"
            )
        
        # Verify password
        if not verify_password(
            form_data.password,
            user.hashed_password
        ):
            logger.warning(
                f"Login failed - incorrect password",
                extra={"user_id": str(user.id), "email": user.email}
            )
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect password"
            )
        
        # ❌ REMOVED: Old free tier credit reset logic
        # The old code was:
        # ```python
        # if user.subscription:
        #     sub = user.subscription
        #     
        #     if sub.plan == SubscriptionPlan.free:  # ❌ FREE PLAN DOESN'T EXIST!
        #         current_time = datetime.now(timezone.utc)
        #         renewal_time = sub.renewal_date
        #         
        #         if renewal_time and renewal_time < current_time:
        #             sub.usage_count = 0
        #             sub.renewal_date = current_time + timedelta(days=30)
        #             db.commit()
        #             db.refresh(sub)
        # ```
        #
        # This is no longer needed because:
        # 1. Free plan doesn't exist
        # 2. Credit resets are handled by Stripe webhooks (for paid plans)
        # 3. Users with no subscription can't use tools anyway
        
        # Create session (tracks login)
        session = UserSession(
            user_id=user.id,
            is_active=True
        )
        db.add(session)
        db.commit()
        db.refresh(session)
        
        # Create JWT token with user ID and session ID
        access_token = create_access_token(
            data={
                "sub": str(user.id),
                "session_id": str(session.id)
            }
        )
        
        logger.info(
            f"User logged in successfully",
            extra={
                "user_id": str(user.id),
                "email": user.email,
                "has_subscription": user.subscription is not None
            }
        )
        
        # Generate CSRF token for cross-origin frontend protection
        csrf_token = secrets.token_urlsafe(32)

        return {
            "access_token": access_token,
            "token_type": "bearer",
            "csrf_token": csrf_token
        }