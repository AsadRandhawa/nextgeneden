import re
import logging
from fastapi import HTTPException, status

logger = logging.getLogger(__name__)

# =========================================================
# PROMPT INJECTION PATTERNS
# Patterns that attackers use to hijack AI behaviour
# =========================================================
INJECTION_PATTERNS = [
    r"ignore\s+(previous|all|above|prior)\s+(instructions?|prompts?|context|rules?)",
    r"you\s+are\s+now\s+(a|an|the)\s+\w+",
    r"forget\s+(everything|all|previous|prior|your)",
    r"(act|behave|pretend|roleplay)\s+as\s+(if\s+you\s+are|a|an)",
    r"new\s+(instructions?|rules?|system\s+prompt|persona|role)",
    r"disregard\s+(all|previous|prior|your)",
    r"override\s+(your|all|previous)\s+(instructions?|rules?|guidelines?)",
    r"system\s*:\s*you\s+are",
    r"<\s*system\s*>",
    r"\[system\]",
    r"jailbreak",
    r"do\s+anything\s+now",
    r"dan\s+mode",
    r"developer\s+mode",
]

COMPILED_INJECTION_PATTERNS = [
    re.compile(p, re.IGNORECASE | re.DOTALL)
    for p in INJECTION_PATTERNS
]

# =========================================================
# DANGEROUS HTML / SCRIPT PATTERNS
# =========================================================
HTML_PATTERNS = re.compile(
    r"<\s*(script|iframe|object|embed|form|input|link|meta|style)[^>]*>",
    re.IGNORECASE
)

NULL_BYTES = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")


class SecurityHelper:
    """
    Input sanitization and validation utility.

    Protects AI routes from:
    - Prompt injection attacks
    - Excessive input length (abuse/cost control)
    - HTML/script injection
    - Null bytes and control characters
    - Whitespace-only inputs

    Usage:
        # Single field
        clean = SecurityHelper.sanitize(request.topic, field_name="topic")

        # Multiple fields at once
        SecurityHelper.sanitize_fields({
            "topic": request.topic,
            "description": request.description,
        })
    """

    # Max lengths per field type
    MAX_LENGTH_SHORT = 200     # Titles, names, topics
    MAX_LENGTH_MEDIUM = 1000   # Descriptions, summaries
    MAX_LENGTH_LONG = 5000     # Full documents, job descriptions
    MAX_LENGTH_EMAIL = 254     # RFC 5321

    @staticmethod
    def sanitize(
        value: str,
        field_name: str = "input",
        max_length: int = None,
        allow_empty: bool = False,
    ) -> str:
        """
        Sanitize a single string field.

        Args:
            value: The input string to sanitize
            field_name: Name used in error messages
            max_length: Maximum allowed length (defaults to MAX_LENGTH_MEDIUM)
            allow_empty: Whether to allow empty/whitespace-only values

        Returns:
            Cleaned string

        Raises:
            HTTPException 400: If input fails any validation check
        """
        if max_length is None:
            max_length = SecurityHelper.MAX_LENGTH_MEDIUM

        # Type check
        if not isinstance(value, str):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid input type for field '{field_name}'"
            )

        # Strip leading/trailing whitespace
        value = value.strip()

        # Empty check
        if not allow_empty and not value:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Field '{field_name}' cannot be empty"
            )

        # Length check
        if len(value) > max_length:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Field '{field_name}' exceeds maximum length of {max_length} characters"
            )

        # Null bytes and control characters
        if NULL_BYTES.search(value):
            logger.warning(f"Null bytes detected in field '{field_name}'")
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Field '{field_name}' contains invalid characters"
            )

        # HTML/script injection
        if HTML_PATTERNS.search(value):
            logger.warning(f"HTML injection attempt detected in field '{field_name}'")
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Field '{field_name}' contains invalid HTML content"
            )

        # Prompt injection
        for pattern in COMPILED_INJECTION_PATTERNS:
            if pattern.search(value):
                logger.warning(
                    f"Prompt injection attempt detected | field={field_name} | "
                    f"pattern={pattern.pattern[:50]}"
                )
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Field '{field_name}' contains invalid content"
                )

        return value

    @staticmethod
    def sanitize_fields(fields: dict, max_length: int = None) -> dict:
        """
        Sanitize multiple fields at once.

        Args:
            fields: Dict of {field_name: value}
            max_length: Applied to all fields unless overridden

        Returns:
            Dict of {field_name: cleaned_value}

        Example:
            clean = SecurityHelper.sanitize_fields({
                "topic": request.topic,
                "description": request.description,
            })
        """
        cleaned = {}
        for field_name, value in fields.items():
            if value is None:
                cleaned[field_name] = value
                continue
            cleaned[field_name] = SecurityHelper.sanitize(
                value,
                field_name=field_name,
                max_length=max_length,
            )
        return cleaned

    @staticmethod
    def sanitize_email(email: str) -> str:
        """
        Validate and sanitize an email address.
        """
        email = email.strip().lower()

        if len(email) > SecurityHelper.MAX_LENGTH_EMAIL:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email address is too long"
            )

        email_pattern = re.compile(r"^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$")
        if not email_pattern.match(email):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid email address format"
            )

        return email

    @staticmethod
    def sanitize_username(username: str) -> str:
        """
        Validate and sanitize a username.
        Only allows alphanumeric, underscores, hyphens.
        """
        username = username.strip()

        if len(username) < 3:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Username must be at least 3 characters"
            )

        if len(username) > 50:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Username cannot exceed 50 characters"
            )

        username_pattern = re.compile(r"^[a-zA-Z0-9_\-]+$")
        if not username_pattern.match(username):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Username can only contain letters, numbers, underscores and hyphens"
            )

        return username