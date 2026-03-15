"""
Virtual Assistant Agent - NXTGENAI Employee

Provides general administrative support including summaries, task lists,
email/message drafts, and basic scheduling suggestions.
"""

from app.employees.virtual_assistant.agent import VirtualAssistantAgent
from app.employees.virtual_assistant.schemas import (
    VirtualAssistantInput,
    VirtualAssistantState,
    TaskType,
    Status,
)

__all__ = [
    "VirtualAssistantAgent",
    "VirtualAssistantInput",
    "VirtualAssistantState",
    "TaskType",
    "Status",
]