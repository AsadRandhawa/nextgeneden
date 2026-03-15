"""
Supervisor Agent for routing tasks to appropriate NXTGENAI Employees.
"""

# Lazy imports to avoid langgraph MRO issue on Python 3.10
# Import SupervisorAgent only when explicitly requested
from app.supervisor.config import SupervisorConfig, get_config
from app.supervisor.exceptions import (
    AgentNotFoundError,
    ConfigurationError,
    LLMCallError,
    RoutingError,
    SupervisorError,
    ValidationError,
)
from app.supervisor.schemas import (
    SupervisorInput,
    SupervisorState,
    Status,
)

__all__ = [
    "SupervisorAgent",
    "SupervisorConfig",
    "get_config",
    "SupervisorInput",
    "SupervisorState",
    "Status",
    "SupervisorError",
    "AgentNotFoundError",
    "RoutingError",
    "ValidationError",
    "LLMCallError",
    "ConfigurationError",
]


def __getattr__(name):
    """Lazy import for SupervisorAgent to avoid langgraph import issues."""
    if name == "SupervisorAgent":
        from app.supervisor.agent import SupervisorAgent
        return SupervisorAgent
    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")
