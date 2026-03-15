"""
Sales Strategist Agent - NXTGENAI Employee

Designs sales scripts, objection handling guides, sales funnels,
pitch decks, and sales frameworks.
"""

from app.employees.sales_strategist.agent import SalesStrategistAgent
from app.employees.sales_strategist.schemas import (
    SalesStrategistInput,
    SalesStrategistState,
    TaskType,
    Status,
)

__all__ = [
    "SalesStrategistAgent",
    "SalesStrategistInput",
    "SalesStrategistState",
    "TaskType",
    "Status",
]