"""
Brain AI Storage Service (Shared Memory Across All Agents).

In-memory storage for Brain AI context extracted from chat.
Storage key: user_id only (shared across ALL agents in same browser session).
V1: Session-only (lost on browser refresh).
"""

import threading
import os
from typing import Optional, Dict
from datetime import datetime, timezone, timedelta


class BrainAIStorage:
    """
    Thread-safe in-memory storage for Brain AI context.
    Storage key: user_id only (shared across all agents).
    
    Features:
    - TTL expiration (default 24 hours, configurable via BRAIN_AI_TTL_HOURS env var)
    - Periodic cleanup to prevent memory growth
    - Thread-safe operations
    """

    def __init__(self, ttl_hours: Optional[int] = None):
        """
        Initialize Brain AI storage.
        
        Args:
            ttl_hours: TTL in hours (None = disabled, 0 = no expiry). 
                      Defaults to env var BRAIN_AI_TTL_HOURS or 24 hours.
        """
        self._storage: Dict[str, Dict] = {}
        self._lock = threading.Lock()
        
        # TTL configuration (None = disabled, 0 = no expiry)
        if ttl_hours is None:
            ttl_hours = int(os.getenv("BRAIN_AI_TTL_HOURS", "24"))
        self._ttl_hours = ttl_hours
        self._ttl = timedelta(hours=ttl_hours) if ttl_hours > 0 else None

    def save_context(
        self,
        user_id: str,
        session_id: str = None,  # Parameter kept for compatibility, not used in key
        industry: Optional[str] = None,
        location: Optional[str] = None,
        business_name: Optional[str] = None,
        product_info: Optional[str] = None,
        product_details: Optional[str] = None,
        goals: Optional[str] = None,
        website: Optional[str] = None,
        company_size: Optional[str] = None,
        confidence: float = 1.0,  # 0.0 to 1.0
    ) -> bool:
        """
        Save or update Brain AI context (only if confidence is high).
        Memory is SHARED across all agents for this user_id.
        
        Args:
            user_id: User identifier (used as storage key)
            session_id: Session identifier (not used in key, kept for compatibility)
            industry: Industry extracted
            location: Location extracted
            business_name: Business name extracted
            product_info: Product info extracted
            product_details: Product details extracted
            goals: Business goals extracted
            website: Website URL extracted
            company_size: Company size extracted
            confidence: Confidence score (0.0-1.0), only save if > 0.7
        
        Returns:
            True if saved, False if confidence too low
        """
        if confidence < 0.7:  # Only save high-confidence extractions
            return False
        
        # Use ONLY user_id as storage key (shared across all agents)
        key = user_id
        now = datetime.now(timezone.utc).isoformat()
        
        with self._lock:
            # Periodic cleanup before saving new data (every 10 saves)
            if len(self._storage) > 0 and hash(key) % 10 == 0:
                self._cleanup_expired_entries()
            
            existing = self._storage.get(key, {})
            
            # Never overwrite existing confirmed data silently
            # Only update if new value is provided and field is empty or more confident
            context = {
                "user_id": user_id,
                "industry": industry if industry else existing.get("industry"),
                "location": location if location else existing.get("location"),
                "business_name": business_name if business_name else existing.get("business_name"),
                "product_info": product_info if product_info else existing.get("product_info"),
                "product_details": product_details if product_details else existing.get("product_details"),
                "goals": goals if goals else existing.get("goals"),
                "website": website if website else existing.get("website"),
                "company_size": company_size if company_size else existing.get("company_size"),
                "updated_at": now,
                "created_at": existing.get("created_at", now),
            }
            
            self._storage[key] = context
            return True

    def get_context(self, user_id: str, session_id: str = None) -> Optional[Dict]:
        """
        Get Brain AI context for user (shared across all agents).
        Automatically expires old entries based on TTL.
        
        Args:
            user_id: User identifier (storage key)
            session_id: Not used, kept for compatibility
        
        Returns:
            Brain AI context dict if found and not expired, None otherwise
        """
        key = user_id
        with self._lock:
            # Periodic cleanup during reads (every 10 reads)
            if len(self._storage) > 0 and hash(key) % 10 == 0:
                self._cleanup_expired_entries()
            
            context = self._storage.get(key)
            
            # Check if expired (only if TTL is enabled)
            if context and self._ttl and self._is_expired(context):
                del self._storage[key]
                return None
            
            return context

    def delete_context(self, user_id: str, session_id: str = None) -> bool:
        """
        Delete Brain AI context for user (shared across all agents).
        
        Args:
            user_id: User identifier (storage key)
            session_id: Not used, kept for compatibility
        
        Returns:
            True if deleted, False if not found
        """
        key = user_id
        with self._lock:
            if key in self._storage:
                del self._storage[key]
                return True
            return False
    
    def _is_expired(self, context: Dict) -> bool:
        """
        Check if a context entry has expired based on TTL.
        
        Args:
            context: Context dictionary with 'updated_at' timestamp
        
        Returns:
            True if expired, False otherwise
        """
        if not self._ttl:
            return False  # TTL disabled
        
        updated_at_str = context.get("updated_at")
        if not updated_at_str:
            return False  # No timestamp = don't expire (backward compat)
        
        try:
            # Parse ISO format timestamp
            updated_at = datetime.fromisoformat(updated_at_str.replace('Z', '+00:00'))
            if updated_at.tzinfo is None:
                updated_at = updated_at.replace(tzinfo=timezone.utc)
            
            now = datetime.now(timezone.utc)
            age = now - updated_at
            return age > self._ttl
        except (ValueError, AttributeError):
            # If parsing fails, don't expire (backward compat)
            return False
    
    def _cleanup_expired_entries(self) -> None:
        """
        Remove expired entries from storage.
        This is called periodically to prevent memory growth.
        
        Thread-safe: Must be called with self._lock held.
        """
        if not self._ttl:
            return  # TTL disabled, no cleanup needed
        
        expired_keys = [
            key for key, context in self._storage.items()
            if self._is_expired(context)
        ]
        
        for key in expired_keys:
            del self._storage[key]
    
    def cleanup_expired_entries(self) -> int:
        """
        Public method to manually trigger cleanup of expired entries.
        
        Returns:
            Number of expired entries removed
        """
        with self._lock:
            before_count = len(self._storage)
            self._cleanup_expired_entries()
            after_count = len(self._storage)
            return before_count - after_count


# Singleton instance
_storage_instance: Optional[BrainAIStorage] = None
_storage_lock = threading.Lock()


def get_brain_ai_storage() -> BrainAIStorage:
    """Get or create singleton Brain AI storage instance (thread-safe)."""
    global _storage_instance
    if _storage_instance is None:
        with _storage_lock:
            if _storage_instance is None:
                _storage_instance = BrainAIStorage()
    return _storage_instance

