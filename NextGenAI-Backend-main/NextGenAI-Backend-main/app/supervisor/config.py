"""
Supervisor Agent - Configuration Management

Centralized configuration with typed settings and environment variable support.
"""

import os
from dataclasses import dataclass, field
from typing import Optional
from dotenv import load_dotenv

load_dotenv()


def _parse_bool_env(key: str, default: bool = True) -> bool:
    """
    Parse boolean value from environment variable.
    
    Args:
        key: Environment variable key
        default: Default value if key is not set
        
    Returns:
        Boolean value parsed from environment
    """
    val = os.getenv(key)
    if val is None:
        return default
    
    val_lower = val.lower().strip()
    # Accept various true/false representations
    if val_lower in ("true", "1", "yes", "on", "enabled"):
        return True
    elif val_lower in ("false", "0", "no", "off", "disabled"):
        return False
    else:
        # Invalid value - log warning and return default
        import logging
        logger = logging.getLogger(__name__)
        logger.warning(
            f"Invalid boolean value for {key}: '{val}'. Using default: {default}"
        )
        return default


@dataclass
class SupervisorConfig:
    """Configuration for Supervisor Agent."""

    # Routing thresholds
    keyword_confidence_threshold: float = float(
        os.getenv("SUPERVISOR_KEYWORD_THRESHOLD", "0.8")
    )
    routing_confidence_threshold: float = float(
        os.getenv("SUPERVISOR_ROUTING_THRESHOLD", "0.7")
    )
    keyword_min_confidence: float = float(
        os.getenv("SUPERVISOR_KEYWORD_MIN", "0.5")
    )

    # LLM settings
    capability_check_max_tokens: int = int(
        os.getenv("SUPERVISOR_CAPABILITY_MAX_TOKENS", "20")
    )
    validation_max_tokens: int = int(
        os.getenv("SUPERVISOR_VALIDATION_MAX_TOKENS", "20")
    )
    classification_max_tokens: int = int(
        os.getenv("SUPERVISOR_CLASSIFICATION_MAX_TOKENS", "50")
    )

    # Retry settings
    max_retries: int = int(os.getenv("SUPERVISOR_MAX_RETRIES", "3"))
    retry_backoff_factor: float = float(
        os.getenv("SUPERVISOR_RETRY_BACKOFF", "2.0")
    )
    retry_initial_delay: float = float(
        os.getenv("SUPERVISOR_RETRY_DELAY", "1.0")
    )

    # Timeout settings
    llm_timeout: int = int(os.getenv("SUPERVISOR_LLM_TIMEOUT", "30"))

    # Input validation
    max_input_length: int = int(os.getenv("SUPERVISOR_MAX_INPUT_LENGTH", "10000"))
    min_input_length: int = int(os.getenv("SUPERVISOR_MIN_INPUT_LENGTH", "1"))

    # Observability
    enable_token_tracking: bool = field(
        default_factory=lambda: _parse_bool_env("SUPERVISOR_ENABLE_TOKEN_TRACKING", True)
    )
    enable_metrics: bool = field(
        default_factory=lambda: _parse_bool_env("SUPERVISOR_ENABLE_METRICS", True)
    )

    # Confidence calculation weights (for keyword matching)
    keyword_dominance_weight: float = 0.6  # Weight for dominance ratio in confidence calculation
    keyword_coverage_weight: float = 0.4  # Weight for coverage ratio in confidence calculation

    # LLM classification confidence values
    classification_confidence_direct_match: float = 0.85  # High confidence for direct agent match
    classification_confidence_fuzzy_match: float = 0.70  # Lower confidence for fuzzy-matched agent

    # Cache configuration
    agent_cache_maxsize: int = int(os.getenv("SUPERVISOR_AGENT_CACHE_MAXSIZE", "100"))
    agent_cache_ttl: int = int(os.getenv("SUPERVISOR_AGENT_CACHE_TTL", "3600"))  # 1 hour

    def __post_init__(self) -> None:
        """Validate configuration values after initialization."""
        self.validate()

    @classmethod
    def from_env(cls) -> "SupervisorConfig":
        """Create config from environment variables."""
        return cls()

    def validate(self) -> None:
        """Validate configuration values."""
        if not 0.0 <= self.keyword_confidence_threshold <= 1.0:
            raise ValueError(
                f"keyword_confidence_threshold must be between 0.0 and 1.0, got {self.keyword_confidence_threshold}"
            )
        if not 0.0 <= self.routing_confidence_threshold <= 1.0:
            raise ValueError(
                f"routing_confidence_threshold must be between 0.0 and 1.0, got {self.routing_confidence_threshold}"
            )
        if self.max_retries < 0:
            raise ValueError(f"max_retries must be >= 0, got {self.max_retries}")
        if self.retry_backoff_factor <= 0:
            raise ValueError(
                f"retry_backoff_factor must be > 0, got {self.retry_backoff_factor}"
            )
        # Validate confidence calculation weights
        if not 0.0 <= self.keyword_dominance_weight <= 1.0:
            raise ValueError(
                f"keyword_dominance_weight must be between 0.0 and 1.0, got {self.keyword_dominance_weight}"
            )
        if not 0.0 <= self.keyword_coverage_weight <= 1.0:
            raise ValueError(
                f"keyword_coverage_weight must be between 0.0 and 1.0, got {self.keyword_coverage_weight}"
            )
        # Validate classification confidence values
        if not 0.0 <= self.classification_confidence_direct_match <= 1.0:
            raise ValueError(
                f"classification_confidence_direct_match must be between 0.0 and 1.0, "
                f"got {self.classification_confidence_direct_match}"
            )
        if not 0.0 <= self.classification_confidence_fuzzy_match <= 1.0:
            raise ValueError(
                f"classification_confidence_fuzzy_match must be between 0.0 and 1.0, "
                f"got {self.classification_confidence_fuzzy_match}"
            )
        # Validate cache configuration
        if self.agent_cache_maxsize < 1:
            raise ValueError(
                f"agent_cache_maxsize must be >= 1, got {self.agent_cache_maxsize}"
            )
        if self.agent_cache_ttl < 1:
            raise ValueError(
                f"agent_cache_ttl must be >= 1, got {self.agent_cache_ttl}"
            )


# Global default config instance (thread-safe)
import threading

_default_config: Optional[SupervisorConfig] = None
_config_lock = threading.Lock()


def get_config() -> SupervisorConfig:
    """Get the default supervisor configuration. Thread-safe singleton."""
    global _default_config
    if _default_config is None:
        with _config_lock:
            # Double-check pattern
            if _default_config is None:
                _default_config = SupervisorConfig.from_env()
                _default_config.validate()
    return _default_config

