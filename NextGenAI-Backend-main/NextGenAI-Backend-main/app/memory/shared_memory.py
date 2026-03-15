"""
Shared Memory Service - Centralized memory management for all NXTGENAI Employees.
"""

import threading
from typing import Optional
from langgraph.checkpoint.memory import MemorySaver

class SharedMemoryService:
    """
    Thread-safe singleton service to provide a shared MemorySaver checkpointer.
    
    This enables multiple agents to share the same conversation state
    by using the same thread_id across a shared checkpointer instance.
    """
    _instance: Optional['SharedMemoryService'] = None
    _memory: Optional[MemorySaver] = None
    _lock = threading.Lock()

    def __new__(cls):
        if cls._instance is None:
            with cls._lock:
                # Double-check pattern to avoid race conditions
                if cls._instance is None:
                    cls._instance = super(SharedMemoryService, cls).__new__(cls)
                    cls._memory = MemorySaver()
        return cls._instance

    def get_memory(self) -> MemorySaver:
        """Returns the shared MemorySaver instance."""
        return self._memory

def get_shared_memory() -> SharedMemoryService:
    """Utility function to get the SharedMemoryService singleton."""
    return SharedMemoryService()
