import json
import logging
import redis.asyncio as aioredis
import redis as syncredis
from typing import Optional, Any
from app.core.config import settings

logger = logging.getLogger(__name__)

# =========================================================
# REDIS CLIENT INSTANCES
# Sync client — used in regular FastAPI route dependencies
# =========================================================
_redis_client: Optional[syncredis.Redis] = None


def get_redis() -> Optional[syncredis.Redis]:
    """
    Returns the Redis client instance.
    Returns None if Redis is not configured or unavailable.
    All cache operations fail silently when Redis is down —
    the app continues working, just without caching.
    """
    return _redis_client


def init_redis() -> None:
    """
    Initialize Redis connection on app startup.
    Called once from main.py lifespan.
    Safe to call even if REDIS_URL is not set — caching simply disabled.
    """
    global _redis_client

    if not settings.REDIS_URL:
        logger.info("REDIS_URL not set — caching disabled. App will work without cache.")
        return

    try:
        _redis_client = syncredis.from_url(
            settings.REDIS_URL,
            encoding="utf-8",
            decode_responses=True,
            socket_connect_timeout=2,   # Fail fast if Redis is down
            socket_timeout=2,
        )
        # Test connection
        _redis_client.ping()
        logger.info("Redis connected successfully", extra={"url": settings.REDIS_URL})
    except Exception as e:
        logger.warning(
            f"Redis connection failed — caching disabled | error={str(e)}"
        )
        _redis_client = None


def close_redis() -> None:
    """Close Redis connection on app shutdown."""
    global _redis_client
    if _redis_client:
        _redis_client.close()
        _redis_client = None
        logger.info("Redis connection closed")


# =========================================================
# CACHE HELPER FUNCTIONS
# All operations are safe — they never raise exceptions.
# If Redis is down, the app continues without cache.
# =========================================================

def cache_get(key: str) -> Optional[Any]:
    """
    Get a value from cache.

    Returns:
        Deserialized Python object, or None if key not found / Redis unavailable
    """
    client = get_redis()
    if not client:
        return None

    try:
        value = client.get(key)
        if value is None:
            return None
        return json.loads(value)
    except Exception as e:
        logger.warning(f"Cache GET failed | key={key} | error={str(e)}")
        return None


def cache_set(key: str, value: Any, ttl: int) -> None:
    """
    Set a value in cache with TTL (seconds).

    Args:
        key: Cache key
        value: Any JSON-serializable Python object
        ttl: Time-to-live in seconds
    """
    client = get_redis()
    if not client:
        return

    try:
        client.setex(key, ttl, json.dumps(value, default=str))
    except Exception as e:
        logger.warning(f"Cache SET failed | key={key} | error={str(e)}")


def cache_delete(key: str) -> None:
    """
    Delete a key from cache (cache invalidation).

    Called after writes — credits deducted, subscription updated, etc.
    """
    client = get_redis()
    if not client:
        return

    try:
        client.delete(key)
        logger.info(f"Cache invalidated | key={key}")
    except Exception as e:
        logger.warning(f"Cache DELETE failed | key={key} | error={str(e)}")


def cache_delete_pattern(pattern: str) -> None:
    """
    Delete all keys matching a pattern.
    Example: cache_delete_pattern("user:abc123:*")
    """
    client = get_redis()
    if not client:
        return

    try:
        keys = client.keys(pattern)
        if keys:
            client.delete(*keys)
            logger.info(f"Cache pattern invalidated | pattern={pattern} | count={len(keys)}")
    except Exception as e:
        logger.warning(f"Cache PATTERN DELETE failed | pattern={pattern} | error={str(e)}")


# =========================================================
# CACHE KEY CONSTANTS
# Centralised so keys never get out of sync between files
# =========================================================
class CacheKeys:
    # User session — expires every 60s
    # Invalidated on logout
    SESSION = "session:{session_id}"
    SESSION_TTL = 60

    # User + subscription data — expires every 120s
    # Invalidated after any credit deduction or plan change
    USER_SUBSCRIPTION = "subscription:{user_id}"
    USER_SUBSCRIPTION_TTL = 120

    # Admin dashboard stats — expires every 5 minutes
    # No manual invalidation — TTL expiry is accurate enough
    ADMIN_STATS = "admin:dashboard_stats"
    ADMIN_STATS_TTL = 300

    @staticmethod
    def session(session_id: str) -> str:
        return f"session:{session_id}"

    @staticmethod
    def user_subscription(user_id: str) -> str:
        return f"subscription:{user_id}"