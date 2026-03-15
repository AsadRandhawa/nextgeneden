import secrets
import logging
from fastapi import Request, HTTPException, status

logger = logging.getLogger(__name__)

# =========================================================
# CUSTOM CSRF VALIDATION DEPENDENCY
# =========================================================
# This replaces starlette-csrf entirely.
# Flow:
#   1. Login → backend generates csrf_token → sets csrftoken cookie + returns in body
#   2. Frontend stores token in memory, sends as x-csrftoken header on every POST
#   3. This dependency compares cookie value vs header value
#   4. Match → request proceeds | Mismatch → 403

def verify_csrf(request: Request):
    # Skip CSRF for safe methods — only protect state-changing requests
    if request.method in ("GET", "HEAD", "OPTIONS", "TRACE"):
        return

    # If user is not logged in, no CSRF protection needed
    if "access_token" not in request.cookies:
        return

    csrf_cookie = request.cookies.get("csrftoken", "")
    csrf_header = request.headers.get("x-csrftoken", "")

    # Log and reject if either is missing or they don't match
    if not csrf_cookie or not csrf_header or not secrets.compare_digest(csrf_cookie, csrf_header):
        logger.warning(
            f"CSRF verification failed | "
            f"method={request.method} | "
            f"url={request.url.path} | "
            f"ip={request.client.host if request.client else 'unknown'} | "
            f"has_csrf_cookie={bool(csrf_cookie)} | "
            f"has_csrf_header={bool(csrf_header)}"
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="CSRF token verification failed"
        )