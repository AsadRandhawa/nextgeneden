"""
Configuration management for the Customer Support Assistant agent.
"""

from typing import Optional, List
from pydantic import Field
from pydantic_settings import BaseSettings


class CustomerSupportAssistantConfig(BaseSettings):
    """Configuration settings for the Customer Support Assistant agent."""
    
    # LLM Settings
    openai_api_key: str = Field(..., env="OPENAI_API_KEY")
    llm_model: str = Field("gpt-4.1", env="LLM_MODEL")
    llm_temperature: float = Field(0.7, env="LLM_TEMPERATURE")
    llm_max_tokens: int = Field(1500, env="LLM_MAX_TOKENS")
    llm_timeout: int = Field(60, env="LLM_TIMEOUT")
    
    # Agent Settings
    max_input_length: int = 10000
    max_extraction_length: int = 10000
    max_extracted_field_length: int = 500
    prompt_injection_threshold: int = 2
    
    # Rate Limiting
    max_requests_per_user_per_minute: int = 10
    max_requests_per_minute: int = 60
    
    # Caching
    cache_ttl_hours: int = 1
    max_cache_size: int = 100
    
    # Redaction
    redacted_placeholder: str = "[REDACTED]"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        extra = "ignore"


# Global config instance
config = CustomerSupportAssistantConfig()
