"""
Copywriter Agent - NXTGENAI Employee

Writes marketing copy for different formats (ads, product descriptions, blog posts).
"""

from app.employees.copywriter.agent import CopywriterAgent
from app.employees.copywriter.schemas import (
    CopywriterInput,
    CopywriterState,
    TaskType,
    Status,
)

__all__ = [
    "CopywriterAgent",
    "CopywriterInput",
    "CopywriterState",
    "TaskType",
    "Status",
]

