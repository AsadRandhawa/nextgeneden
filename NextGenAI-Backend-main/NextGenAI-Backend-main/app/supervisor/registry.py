"""
Supervisor Agent - Agent Registry

Centralized registry for all NXTGENAI Employee agents.
Provides lazy instantiation and caching of agent instances.
Thread-safe implementation.
"""

import logging
import threading
from typing import Optional, Dict, Type, List, Protocol, Any

from cachetools import TTLCache
from app.memory import get_shared_memory


class AgentProtocol(Protocol):
    """Protocol defining the interface for all NXTGENAI Employee agents."""

    def process(self, inputs: Dict[str, Any]) -> Dict[str, Any]:
        """
        Process a request and return a response.

        Args:
            inputs: Dictionary containing input data (format varies by agent)

        Returns:
            Dictionary containing status, output, and any errors/clarifications
        """
        ...

# Import all available agents
from app.employees.copywriter.agent import CopywriterAgent
from app.employees.seo_specialist.agent import SEOSpecialistAgent
from app.employees.recruiter.agent import RecruiterAgent
from app.employees.business_strategist.agent import BusinessStrategistAgent
from app.employees.sales_strategist.agent import SalesStrategistAgent
from app.employees.email_marketer.agent import EmailMarketerAgent
from app.employees.ecommerce_specialist.agent import EcommerceSpecialistAgent
from app.employees.personal_growth_coach.agent import PersonalGrowthCoachAgent
from app.employees.virtual_assistant.agent import VirtualAssistantAgent
from app.employees.social_media_manager.agent import SocialMediaManagerAgent
from app.employees.customer_support_assistant.agent import CustomerSupportAssistantAgent
from app.employees.data_analyst.agent import DataAnalystAgent

logger = logging.getLogger(__name__)

# Agent registry mapping agent names to agent classes
AGENT_REGISTRY: Dict[str, Type] = {
    "copywriter": CopywriterAgent,
    "seo_specialist": SEOSpecialistAgent,
    "recruiter": RecruiterAgent,
    "business_strategist": BusinessStrategistAgent,
    "sales_strategist": SalesStrategistAgent,
    "email_marketer": EmailMarketerAgent,
    "ecommerce_specialist": EcommerceSpecialistAgent,
    "personal_growth_coach": PersonalGrowthCoachAgent,
    "virtual_assistant": VirtualAssistantAgent,
    "social_media_manager": SocialMediaManagerAgent,
    "customer_support_assistant": CustomerSupportAssistantAgent,
    "data_analyst": DataAnalystAgent,
}

# Thread-safe TTL cache for instantiated agents (lazy loading)
# Cache size and TTL are configurable via SupervisorConfig
# Defaults: maxsize=100, ttl=3600 (1 hour)
_agent_cache: Optional[TTLCache[str, AgentProtocol]] = None
_cache_lock = threading.RLock()  # Reentrant lock for thread safety


def _get_cache() -> TTLCache[str, AgentProtocol]:
    """
    Get or initialize the agent cache with configurable settings.
    
    Returns:
        TTLCache instance for agent instances
    """
    global _agent_cache
    if _agent_cache is None:
        from app.supervisor.config import get_config
        config = get_config()
        _agent_cache = TTLCache(maxsize=config.agent_cache_maxsize, ttl=config.agent_cache_ttl)
        logger.info(
            f"[registry] Initialized agent cache: maxsize={config.agent_cache_maxsize}, "
            f"ttl={config.agent_cache_ttl}s"
        )
    return _agent_cache


def get_agent(agent_name: str) -> Optional[AgentProtocol]:
    """
    Get agent instance from registry with lazy instantiation and caching.

    Thread-safe implementation with TTL cache for automatic expiration.

    Args:
        agent_name: Name of the agent (e.g., "copywriter", "seo_specialist")

    Returns:
        Agent instance implementing AgentProtocol, or None if agent not found
    """
    agent_name = agent_name.lower().strip()

    # Thread-safe cache check
    cache = _get_cache()
    with _cache_lock:
        # Check cache first (double-check pattern)
        if agent_name in cache:
            return cache[agent_name]

        # Check if agent exists in registry
        if agent_name not in AGENT_REGISTRY:
            logger.warning(
                f"[registry] Agent '{agent_name}' not found in registry. "
                f"Available agents: {list(AGENT_REGISTRY.keys())}"
            )
            return None

        try:
            # Lazy instantiation
            agent_class = AGENT_REGISTRY[agent_name]
            
            # Special handling for agents that require client injection
            if agent_name in ["social_media_manager", "customer_support_assistant", "data_analyst", "business_strategist"]:
                if agent_name == "social_media_manager":
                    from app.employees.social_media_manager.llm_chat import GPTClient
                elif agent_name == "customer_support_assistant":
                    from app.employees.customer_support_assistant.llm_chat import GPTClient
                elif agent_name == "data_analyst":
                    from app.employees.data_analyst.llm_chat import GPTClient
                elif agent_name == "business_strategist":
                    from app.employees.business_strategist.llm_chat import GPTClient
                agent_instance = agent_class(client=GPTClient())
            else:
                agent_instance = agent_class()
            
            # Cache the instance
            cache[agent_name] = agent_instance
            logger.info(f"[registry] Instantiated and cached agent: {agent_name}")
            return agent_instance
        except Exception as e:
            logger.error(
                f"[registry] Failed to instantiate agent '{agent_name}': {str(e)}",
                exc_info=True,
            )
            return None


def get_available_agents() -> List[str]:
    """
    Get list of all available agent names from the registry.

    Returns:
        List of agent name strings (e.g., ["copywriter", "seo_specialist", ...])
    """
    return list(AGENT_REGISTRY.keys())


def is_agent_available(agent_name: str) -> bool:
    """
    Check if an agent is available in the registry.

    Args:
        agent_name: Name of the agent to check (case-insensitive)

    Returns:
        True if agent is available in the registry, False otherwise
    """
    return agent_name.lower().strip() in AGENT_REGISTRY


def get_agent_capabilities() -> Dict[str, str]:
    """
    Get brief description of each agent's capabilities.

    Returns:
        Dictionary mapping agent names to their capability descriptions.
        Example: {"copywriter": "ads, product descriptions, blog posts", ...}
    """
    return {
        "copywriter": "ads, product descriptions, blog posts",
        "seo_specialist": "keywords, SEO optimization, content planning",
        "recruiter": "job postings, screening, interview questions",
        "business_strategist": "strategic plans, SWOT, market analysis",
        "sales_strategist": "sales scripts, pitch decks, frameworks",
        "email_marketer": "email campaigns, sequences",
        "ecommerce_specialist": "product listings, store optimization",
        "personal_growth_coach": "daily plans, checklists, routines",
        "virtual_assistant": "summaries, task lists, drafts",
        "social_media_manager": "social posts, captions, calendars",
        "customer_support_assistant": "support replies, FAQs",
        "data_analyst": "data analysis, insights",
    }

