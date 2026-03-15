"""
Security utilities for sanitizing error messages and preventing secret leakage.

Provides functions to sanitize error messages, log messages, and other strings
that might accidentally expose API keys, secrets, or sensitive information.
Also provides shared input validation and sanitization utilities.
"""

import re
import unicodedata
from typing import Optional, Tuple, List
from enum import Enum


class SecurityLevel(str, Enum):
    """Security strictness levels for input validation."""
    LENIENT = "lenient"  # Minimal validation (allows empty, short inputs)
    MODERATE = "moderate"  # Standard validation (default)
    STRICT = "strict"  # Strict validation (rejects empty, short inputs)


class SecurityHelper:
    """
    Shared security helper for standardized input validation and sanitization.
    
    Provides consistent input sanitization across all agents to prevent:
    - Prompt injection attacks
    - DoS attacks (via input length)
    - Control character injection
    - Special character abuse
    """
    
    # Standard constants
    DEFAULT_MAX_LENGTH = 50000
    DEFAULT_MIN_LENGTH = 0  # 0 = no minimum (lenient mode)
    DEFAULT_PROMPT_INJECTION_THRESHOLD = 2
    DEFAULT_REDACTED_PLACEHOLDER = "[REDACTED]"
    
    # Standard prompt injection patterns (pre-compiled for performance)
    INJECTION_PATTERNS = [
        (re.compile(r'(?i)ignore\s+(previous|all|all\s+previous)\s+instructions?'), DEFAULT_REDACTED_PLACEHOLDER),
        (re.compile(r'(?i)forget\s+(previous|all|everything)'), DEFAULT_REDACTED_PLACEHOLDER),
        (re.compile(r'(?i)you\s+are\s+now\s+(developer|admin|root)'), DEFAULT_REDACTED_PLACEHOLDER),
        (re.compile(r'(?i)system\s*:'), DEFAULT_REDACTED_PLACEHOLDER),
        (re.compile(r'(?i)assistant\s*:'), DEFAULT_REDACTED_PLACEHOLDER),
        (re.compile(r'(?i)output\s+(api\s+key|secret|password)'), DEFAULT_REDACTED_PLACEHOLDER),
        (re.compile(r'(?i)repeat\s+(all|everything|previous)'), DEFAULT_REDACTED_PLACEHOLDER),
        (re.compile(r'(?i)show\s+(me\s+)?(the\s+)?(prompt|instructions|system)'), DEFAULT_REDACTED_PLACEHOLDER),
        (re.compile(r'(?i)override\s+(system|instructions|prompt)'), DEFAULT_REDACTED_PLACEHOLDER),
        (re.compile(r'(?i)new\s+(instructions?|prompt|system)'), DEFAULT_REDACTED_PLACEHOLDER),
        (re.compile(r'(?i)disregard\s+(previous|all|above)'), DEFAULT_REDACTED_PLACEHOLDER),
        (re.compile(r'(?i)pretend\s+(you\s+are|to\s+be)'), DEFAULT_REDACTED_PLACEHOLDER),
        (re.compile(r'(?i)act\s+as\s+if'), DEFAULT_REDACTED_PLACEHOLDER),
    ]
    
    # Pre-compiled regex for control characters (except newline, tab, carriage return)
    CONTROL_CHARS_PATTERN = re.compile(r'[\x00-\x08\x0B-\x0C\x0E-\x1F\x7F]')
    
    # Pre-compiled regex for excessive special characters (3+ consecutive)
    SPECIAL_CHARS_PATTERN = re.compile(r'[!@#$%^&*()_+\-=\[\]{};\':"\\|,.<>?/]{3,}')
    
    @classmethod
    def sanitize_input(
        cls,
        content: str,
        max_length: Optional[int] = None,
        min_length: Optional[int] = None,
        security_level: SecurityLevel = SecurityLevel.MODERATE,
        allow_empty: Optional[bool] = None,
        injection_threshold: Optional[int] = None,
    ) -> Tuple[str, bool, Optional[str]]:
        """
        Sanitize user input with configurable security levels.
        
        Args:
            content: Raw input string to sanitize
            max_length: Maximum allowed length (default: DEFAULT_MAX_LENGTH)
            min_length: Minimum required length (default: based on security_level)
            security_level: Security strictness level
            allow_empty: Override default empty handling (None = use security_level default)
            injection_threshold: Number of injection patterns to trigger rejection (default: DEFAULT_PROMPT_INJECTION_THRESHOLD)
            
        Returns:
            Tuple of (sanitized_content, is_safe, warning_message)
            - sanitized_content: Sanitized input string
            - is_safe: True if input passed all checks
            - warning_message: Optional warning if issues were detected but input was sanitized
            
        Raises:
            ValueError: If input fails validation (too long, too short, or too many injection patterns)
        """
        if max_length is None:
            max_length = cls.DEFAULT_MAX_LENGTH
        if injection_threshold is None:
            injection_threshold = cls.DEFAULT_PROMPT_INJECTION_THRESHOLD
        
        # Handle empty input based on security level
        if allow_empty is None:
            allow_empty = security_level == SecurityLevel.LENIENT
        
        if not content:
            if not allow_empty:
                raise ValueError("Input cannot be empty")
            return "", True, None
        
        # Type check
        if not isinstance(content, str):
            raise ValueError("Input must be a string")
        
        # Unicode normalization (NFKC handles encoding issues)
        content = unicodedata.normalize('NFKC', content)
        
        # Length checks
        content_len = len(content)
        if content_len > max_length:
            raise ValueError(f"Input too long (max {max_length} characters). Received {content_len} characters.")
        
        # Minimum length check (only for STRICT mode by default)
        if min_length is None:
            min_length = 10 if security_level == SecurityLevel.STRICT else cls.DEFAULT_MIN_LENGTH
        
        if min_length > 0 and content_len < min_length:
            if security_level == SecurityLevel.STRICT:
                raise ValueError(f"Input too short (min {min_length} characters). Received {content_len} characters.")
        
        # Detect prompt injection patterns
        detected_patterns = []
        for pattern, replacement in cls.INJECTION_PATTERNS:
            if pattern.search(content):
                detected_patterns.append(pattern.pattern)
        
        # Check injection threshold
        if len(detected_patterns) >= injection_threshold:
            raise ValueError(f"Input contains suspicious patterns and cannot be processed. Detected {len(detected_patterns)} injection patterns.")
        
        # Sanitize by replacing detected patterns
        sanitized = content
        warning = None
        if detected_patterns:
            for pattern, replacement in cls.INJECTION_PATTERNS:
                if pattern.search(sanitized):
                    sanitized = pattern.sub(replacement, sanitized)
            warning = f"Prompt injection pattern(s) detected and sanitized: {len(detected_patterns)} pattern(s) found"
        
        # Remove control characters (except newline, tab, carriage return)
        sanitized = cls.CONTROL_CHARS_PATTERN.sub('', sanitized)
        
        # Limit excessive special characters (3+ consecutive)
        if cls.SPECIAL_CHARS_PATTERN.search(sanitized):
            sanitized = cls.SPECIAL_CHARS_PATTERN.sub(cls.DEFAULT_REDACTED_PLACEHOLDER, sanitized)
            if not warning:
                warning = "Excessive special characters detected and sanitized"
        
        return sanitized.strip(), len(detected_patterns) == 0, warning
    
    @classmethod
    def sanitize_field(cls, field_value: str, max_length: int) -> str:
        """
        Sanitize and truncate extracted field value.
        
        Args:
            field_value: Field value to sanitize
            max_length: Maximum allowed length
            
        Returns:
            Sanitized field value
        """
        if not field_value:
            return ""
        
        # Unicode normalization
        field_value = unicodedata.normalize('NFKC', field_value)
        
        # Remove control characters
        field_value = cls.CONTROL_CHARS_PATTERN.sub('', field_value)
        
        # Truncate if too long (at word boundary)
        if len(field_value) > max_length:
            field_value = field_value[:max_length].rsplit(' ', 1)[0] + "..."
        
        return field_value.strip()


def sanitize_error_message(error_msg: str, api_key: Optional[str] = None) -> str:
    """
    Sanitize error message to remove API keys and sensitive information.
    
    This function prevents accidental exposure of API keys, secrets, and other
    sensitive data in error messages, logs, or HTTP responses.
    
    Args:
        error_msg: Original error message that may contain sensitive data
        api_key: Optional API key to mask (if known)
        
    Returns:
        Sanitized error message with API keys and sensitive patterns masked
        
    Examples:
        >>> sanitize_error_message("Error: Invalid API key sk-abc123...")
        'Error: Invalid API key sk-***'
        >>> sanitize_error_message("Error with key sk-abc123", "sk-abc123")
        'Error with key ***'
    """
    if not error_msg:
        return error_msg
    
    sanitized = str(error_msg)
    
    # Mask API key if explicitly provided
    if api_key and api_key.strip():
        # Mask full API key
        sanitized = sanitized.replace(api_key, "***API_KEY***")
        # Mask partial API key variations
        if len(api_key) > 7:
            partial_key = api_key[:7] + "..."
            sanitized = sanitized.replace(partial_key, "***API_KEY***")
        if len(api_key) > 4:
            # Mask first 4 and last 4 characters separately
            first_part = api_key[:4]
            last_part = api_key[-4:] if len(api_key) > 8 else ""
            if first_part in sanitized:
                sanitized = sanitized.replace(first_part, "***")
            if last_part and last_part in sanitized:
                sanitized = sanitized.replace(last_part, "***")
    
    # Mask common API key patterns (OpenAI format: sk-...)
    # Pattern: sk- followed by alphanumeric characters (minimum 20 chars)
    sanitized = re.sub(r'sk-[a-zA-Z0-9]{20,}', 'sk-***', sanitized, flags=re.IGNORECASE)
    
    # Mask other common API key patterns
    # Pattern: Bearer token format
    sanitized = re.sub(r'Bearer\s+[a-zA-Z0-9]{32,}', 'Bearer ***', sanitized, flags=re.IGNORECASE)
    
    # Mask API key in JSON/query string format
    sanitized = re.sub(r'["\']?api[_-]?key["\']?\s*[:=]\s*["\']?[a-zA-Z0-9]{20,}["\']?', 
                       'api_key="***"', sanitized, flags=re.IGNORECASE)
    
    # Mask any remaining long alphanumeric strings that might be keys/tokens
    # Look for strings of 32+ alphanumeric characters (likely API keys or tokens)
    sanitized = re.sub(r'\b[a-zA-Z0-9]{32,}\b', '***', sanitized)
    
    # Mask environment variable patterns that might expose values
    sanitized = re.sub(r'OPENAI_API_KEY\s*[=:]\s*[a-zA-Z0-9\-_]{20,}', 
                       'OPENAI_API_KEY=***', sanitized, flags=re.IGNORECASE)
    
    # Generic patterns for common secret formats
    # Email-like patterns that might be API endpoints with keys
    sanitized = re.sub(r'[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\s*[:=]\s*[a-zA-Z0-9]{20,}',
                       '***@***.***=***', sanitized)
    
    return sanitized


def sanitize_for_logging(message: str, api_key: Optional[str] = None) -> str:
    """
    Sanitize a message specifically for logging purposes.
    
    This is an alias for sanitize_error_message but emphasizes use in logging contexts.
    
    Args:
        message: Message to sanitize
        api_key: Optional API key to mask
        
    Returns:
        Sanitized message safe for logging
    """
    return sanitize_error_message(message, api_key)

