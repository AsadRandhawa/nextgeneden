import logging
import sentry_sdk
from fastapi import FastAPI, Depends, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager
from apscheduler.schedulers.background import BackgroundScheduler
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from sentry_sdk.integrations.fastapi import FastApiIntegration
from sentry_sdk.integrations.sqlalchemy import SqlalchemyIntegration
from starlette.exceptions import HTTPException as StarletteHTTPException
from datetime import datetime, timezone

from app.core.config import settings
from app.core.csrf import verify_csrf
from app.core.logging import setup_logging
from app.core.cache import init_redis, close_redis
from app.database import engine, Base, SessionLocal
from app.seed_admin import seed_admin

# Route imports
from app.routes.auth import router as auth_router
from app.routes.payment import router as payment_router
from app.routes.admin import router as admin_router
from app.routes.caption import router as caption_router
from app.routes.hashtag import router as hashtag_router
from app.routes.content_ideas import router as content_ideas_router
from app.routes.blog_seo import router as blog_seo_router
from app.routes.email_reply import router as email_reply_router
from app.routes.onboarding_survey import router as onboarding_survey_router
from app.routes.cv_agent import router as cv_agent_router
from app.routes.paid.social_calendar import router as social_calendar_router
from app.routes.paid.product_description import router as product_description_router
from app.routes.paid.real_estate_listing import router as real_state_listing_router
from app.routes.paid.market_research import router as market_research_router
from app.routes.paid.video_script import router as video_script_router
from app.apis.agents import router as agents_router
from app.apis.chat import router as agent_chat_router

logger = logging.getLogger("uvicorn.info")


# =========================================================
# SENTRY INITIALIZATION
# =========================================================

if settings.SENTRY_DSN:
    sentry_sdk.init(
        dsn=settings.SENTRY_DSN,
        environment=settings.ENVIRONMENT,
        traces_sample_rate=0.2,
        profiles_sample_rate=0.1,
        integrations=[
            FastApiIntegration(),
            SqlalchemyIntegration(),
        ],
        send_default_pii=False,
    )
    logger.info(f"Sentry initialized | environment={settings.ENVIRONMENT}")


# =========================================================
# RATE LIMITER (Must be before app creation)
# =========================================================

limiter = Limiter(key_func=get_remote_address)


# ============================================================================
# DATABASE INITIALIZATION
# ============================================================================

Base.metadata.create_all(bind=engine)
logger.info("✅ Database tables created/verified")


# ============================================================================
# BACKGROUND SCHEDULER (APScheduler)
# ============================================================================

class BackgroundTasks:
    """Background scheduled tasks for production system"""

    scheduler: BackgroundScheduler = None

    @staticmethod
    def monthly_credit_reset_job():
        """
        Daily job: Check all annual subscriptions and reset credits if needed.
        Runs at 2 AM UTC every day.
        Ensures users with annual plans receive fresh credits every month.
        """
        from app.services.credit_service import CreditService

        db = SessionLocal()

        try:
            logger.info("=" * 80)
            logger.info("🔄 MONTHLY CREDIT RESET JOB STARTED")
            logger.info(f"   Time: {datetime.now(timezone.utc).isoformat()}")
            logger.info("=" * 80)

            result = CreditService.check_and_reset_all_annual_subscriptions(db)

            logger.info("=" * 80)
            logger.info("✅ MONTHLY CREDIT RESET JOB COMPLETED")
            logger.info(f"   Total checked: {result['total_checked']}")
            logger.info(f"   Reset: {result['reset_count']}")
            logger.info(f"   Skipped: {result['skipped_count']}")
            logger.info(f"   Failed: {result['failed_count']}")
            logger.info("=" * 80)

            return result

        except Exception as e:
            logger.error(
                "❌ MONTHLY CREDIT RESET JOB FAILED",
                extra={"error": str(e)},
                exc_info=True
            )

        finally:
            db.close()

    @staticmethod
    def start_scheduler():
        """Start background scheduler with all jobs"""
        if BackgroundTasks.scheduler is not None:
            return

        BackgroundTasks.scheduler = BackgroundScheduler()

        BackgroundTasks.scheduler.add_job(
            BackgroundTasks.monthly_credit_reset_job,
            'cron',
            hour=2,    # 2 AM UTC
            minute=0,
            id='monthly_credit_reset',
            name='Monthly Credit Reset for Annual Plans',
            misfire_grace_time=10,
            coalesce=True
        )

        BackgroundTasks.scheduler.start()

        logger.info("=" * 80)
        logger.info("✅ BACKGROUND SCHEDULER STARTED")
        logger.info("   Job: Monthly Credit Reset")
        logger.info("   Schedule: Daily at 2:00 AM UTC")
        logger.info("   Next run: " + str(BackgroundTasks.scheduler.get_job('monthly_credit_reset').next_run_time))
        logger.info("=" * 80)

    @staticmethod
    def stop_scheduler():
        """Stop background scheduler gracefully"""
        if BackgroundTasks.scheduler is not None:
            BackgroundTasks.scheduler.shutdown()
            BackgroundTasks.scheduler = None
            logger.info("✅ Background scheduler stopped")


# ============================================================================
# LIFESPAN CONTEXT MANAGER
# ============================================================================

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Handles startup and shutdown events."""

    # --- STARTUP ---
    setup_logging(log_level=settings.LOG_LEVEL)
    init_redis()

    # Seed admin user
    db = SessionLocal()
    try:
        seed_admin(db)
        db.commit()
        logger.info("Admin user seeded successfully.")
    except Exception as e:
        db.rollback()
        logger.error(f"Failed to seed admin user: {str(e)}")
        raise
    finally:
        db.close()

    # Start APScheduler
    BackgroundTasks.start_scheduler()

    logger.info("\n" + "=" * 80)
    logger.info("🚀 APPLICATION STARTUP")
    logger.info("=" * 80)
    logger.info(f"Environment: {settings.ENVIRONMENT}")
    logger.info(f"Database: {settings.DATABASE_URL[:50]}...")
    logger.info(f"Stripe Mode: {'LIVE' if settings.STRIPE_SECRET_KEY.startswith('sk_live') else 'TEST'}")
    logger.info("=" * 80)
    logger.info("✅ APPLICATION READY FOR REQUESTS")
    logger.info("=" * 80 + "\n")

    yield

    # --- SHUTDOWN ---
    logger.info("\n" + "=" * 80)
    logger.info("🛑 APPLICATION SHUTDOWN")
    logger.info("=" * 80)

    BackgroundTasks.stop_scheduler()
    close_redis()

    logger.info("✅ APPLICATION STOPPED GRACEFULLY")
    logger.info("=" * 80 + "\n")


# ============================================================================
# CREATE FASTAPI APP
# ============================================================================

app = FastAPI(
    title="NXTGENAI Backend",
    version="2.0.0",
    description="Production-ready API for NXTGENAI AI tools",
    lifespan=lifespan,
)

logger.info("✅ FastAPI application created")


# =========================================================
# REGISTER RATE LIMITER
# =========================================================

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)


# ============================================================================
# MIDDLEWARE SETUP
# ============================================================================

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        settings.FRONTEND_URL,
        settings.FRONTEND_URL_LOCAL,
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Set-Cookie", "X-CSRFToken"],
)
logger.info("✅ CORS middleware added")

# Gzip compression
app.add_middleware(GZipMiddleware, minimum_size=1000)
logger.info("✅ Gzip middleware added")



# ============================================================================
# SECURITY HEADERS MIDDLEWARE
# ============================================================================

@app.middleware("http")
async def add_security_headers(request: Request, call_next) -> Response:
    """Adds security headers to every response automatically."""
    response = await call_next(request)

    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = (
        "geolocation=(), microphone=(), camera=(), "
        "payment=(), usb=(), magnetometer=(), gyroscope=()"
    )

    if settings.ENVIRONMENT == "production":
        response.headers["Content-Security-Policy"] = (
            "default-src 'none'; "
            "frame-ancestors 'none';"
        )
        response.headers["Strict-Transport-Security"] = (
            "max-age=31536000; includeSubDomains"
        )
    else:
        # Relaxed for Swagger UI in development
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; "
            "script-src 'self' 'unsafe-inline' cdn.jsdelivr.net; "
            "style-src 'self' 'unsafe-inline' cdn.jsdelivr.net; "
            "img-src 'self' data:; "
            "frame-ancestors 'none';"
        )

    return response


# ============================================================================
# ROUTE REGISTRATION
# ============================================================================

# Auth — NO CSRF (public endpoints, login bootstraps session)
app.include_router(auth_router)
logger.info("✅ Auth routes included")

# Payment — NO CSRF on webhook (Stripe has its own signature verification)
app.include_router(payment_router)
logger.info("✅ Payment routes included")

# Admin
app.include_router(admin_router, dependencies=[Depends(verify_csrf)])
logger.info("✅ Admin routes included")

# Free tools — CSRF protected
app.include_router(caption_router,             dependencies=[Depends(verify_csrf)])
app.include_router(hashtag_router,             dependencies=[Depends(verify_csrf)])
app.include_router(content_ideas_router,       dependencies=[Depends(verify_csrf)])
app.include_router(blog_seo_router,            dependencies=[Depends(verify_csrf)])
app.include_router(email_reply_router,         dependencies=[Depends(verify_csrf)])
app.include_router(cv_agent_router,            dependencies=[Depends(verify_csrf)])
app.include_router(agents_router,              dependencies=[Depends(verify_csrf)])
app.include_router(agent_chat_router,          dependencies=[Depends(verify_csrf)])
app.include_router(onboarding_survey_router,   dependencies=[Depends(verify_csrf)])
logger.info("✅ Free tool routes included")

# Paid tools — CSRF protected
app.include_router(social_calendar_router,     dependencies=[Depends(verify_csrf)])
app.include_router(product_description_router, dependencies=[Depends(verify_csrf)])
app.include_router(real_state_listing_router,  dependencies=[Depends(verify_csrf)])
app.include_router(market_research_router,     dependencies=[Depends(verify_csrf)])
app.include_router(video_script_router,        dependencies=[Depends(verify_csrf)])
logger.info("✅ Paid tool routes included")


# ============================================================================
# HEALTH CHECK ENDPOINTS
# ============================================================================

@app.get("/", tags=["Root"])
def root():
    """Root endpoint — API is running."""
    return {
        "status": "API running",
        "service": "NXTGENAI",
        "docs": "/docs",
        "health": "/health"
    }


@app.get("/health", tags=["Health"])
def health_check():
    """
    Health check for Railway and monitoring tools.
    Verifies API is running AND database is reachable.
    Returns 200 if healthy, 503 if database is down.
    """
    db = SessionLocal()
    try:
        db.execute(__import__("sqlalchemy").text("SELECT 1"))
        db_status = "ok"
    except Exception as e:
        logger.error(f"Health check — database unreachable: {str(e)}")
        db_status = "unreachable"
    finally:
        db.close()

    healthy = db_status == "ok"

    return JSONResponse(
        status_code=200 if healthy else 503,
        content={
            "status": "ok" if healthy else "degraded",
            "service": "NXTGENAI",
            "database": db_status,
            "environment": settings.ENVIRONMENT,
            "scheduler_running": BackgroundTasks.scheduler is not None and BackgroundTasks.scheduler.running,
        }
    )


# ============================================================================
# ERROR HANDLERS
# ============================================================================

@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request, exc):
    """Handle HTTP exceptions with proper logging."""
    logger.warning(
        f"HTTP Exception: {exc.status_code}",
        extra={"detail": exc.detail, "path": request.url.path}
    )
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail},
    )


@app.exception_handler(Exception)
async def general_exception_handler(request, exc):
    """Handle unexpected exceptions."""
    logger.error(
        "Unhandled Exception",
        extra={"error": str(exc), "path": request.url.path},
        exc_info=True
    )
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error"},
    )