"""
Data Analyst Agent - Configuration.

Defines the configuration settings and constants for the Data Analyst Agent.
"""

from pydantic_settings import BaseSettings
from pydantic import Field


class DataAnalystConfig(BaseSettings):
    """Configuration settings for the Data Analyst Agent."""
    
    # Rate Limiting
    max_requests_per_minute: int = Field(60, env="DATA_ANALYST_MAX_REQUESTS_PER_MINUTE")
    max_requests_per_user_per_minute: int = Field(10, env="DATA_ANALYST_MAX_REQUESTS_PER_USER_PER_MINUTE")
    
    # Caching
    cache_ttl_hours: int = Field(1, env="DATA_ANALYST_CACHE_TTL_HOURS")
    max_cache_size: int = Field(1000, env="DATA_ANALYST_MAX_CACHE_SIZE")
    
    # Input Validation
    max_input_length: int = Field(10000, env="DATA_ANALYST_MAX_INPUT_LENGTH")
    max_extraction_length: int = Field(15000, env="DATA_ANALYST_MAX_EXTRACTION_LENGTH")
    prompt_injection_threshold: int = Field(2, env="DATA_ANALYST_PROMPT_INJECTION_THRESHOLD")
    
    # Security
    redacted_placeholder: str = "[REDACTED]"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        extra = "ignore"


config = DataAnalystConfig()
