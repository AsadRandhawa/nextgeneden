"""
Supervisor Agent - Custom Exceptions

Typed, domain-specific exceptions for better error handling.
"""

from typing import Optional


class SupervisorError(Exception):
    """Base exception for all Supervisor Agent errors."""

    pass


class AgentNotFoundError(SupervisorError):
    """Raised when a requested agent is not found in the registry."""

    def __init__(self, agent_name: str):
        self.agent_name = agent_name
        super().__init__(f"Agent '{agent_name}' not found in registry")


class RoutingError(SupervisorError):
    """Raised when routing fails."""

    def __init__(self, message: str, user_input: Optional[str] = None):
        self.user_input = user_input
        super().__init__(message)


class ValidationError(SupervisorError):
    """Raised when input validation fails."""

    def __init__(self, message: str, field: Optional[str] = None):
        self.field = field
        super().__init__(message)


class LLMCallError(SupervisorError):
    """Raised when LLM call fails after retries."""

    def __init__(self, message: str, retry_count: int = 0):
        self.retry_count = retry_count
        super().__init__(message)


class ConfigurationError(SupervisorError):
    """Raised when configuration is invalid."""

    pass

