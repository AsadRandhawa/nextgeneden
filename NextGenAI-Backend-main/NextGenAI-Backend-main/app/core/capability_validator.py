"""
Capability Contract Validator.

V1 SAFEGUARD: Prevents agents from claiming execution capabilities.
Agents MUST NEVER claim they can send emails, access databases, modify systems, etc.
Agents may ONLY: draft, suggest, analyse, recommend.

This ensures:
- Honest capability communication
- User trust (no false promises)
- Clear boundaries (what agents can vs cannot do)
"""

import logging
import re
from typing import Dict, List, Optional, Tuple

from .constants import FORBIDDEN_VERBS, SAFE_VERBS, CAPABILITY_DISCLAIMER

logger = logging.getLogger(__name__)

# Patterns to detect forbidden capability claims in output
FORBIDDEN_PATTERNS = [
    # Direct execution claims
    (re.compile(rf"\bI (will|can|shall|'ll)\s+({'|'.join(FORBIDDEN_VERBS)})\b", re.IGNORECASE), "execution_claim"),
    (re.compile(rf"\bI (will|can|shall|'ll)\s+\w+\s+({'|'.join(FORBIDDEN_VERBS)})\b", re.IGNORECASE), "execution_claim"),
    # Capability statements
    (re.compile(rf"\bI (can|cannot|can't)\s+({'|'.join(FORBIDDEN_VERBS)})\b", re.IGNORECASE), "capability_statement"),
    # Action promises
    (re.compile(rf"\b(Let me|I'll|I will)\s+({'|'.join(FORBIDDEN_VERBS)})\s+(?:your|the|this|that)", re.IGNORECASE), "action_promise"),
    # Database/system access
    (re.compile(r"\b(access|connect to|query|retrieve from)\s+(?:your|the|your )?(database|crm|system|api)", re.IGNORECASE), "system_access"),
    # Email sending
    (re.compile(r"\b(send|deliver|transmit|dispatch)\s+(?:your|the|this)?\s*(email|message|notification)", re.IGNORECASE), "email_send"),
    # Integration claims
    (re.compile(r"\b(integrate|connect|link|sync)\s+(?:with|to)\s+(?:your|the|your )?(system|platform|crm|api)", re.IGNORECASE), "integration_claim"),
]


class CapabilityContractValidator:
    """
    Validates agent outputs for forbidden capability claims.
    
    V1 SAFEGUARD RULE 3: Capability contract enforcement.
    """
    
    def __init__(self):
        """Initialize validator with forbidden patterns."""
        self.forbidden_patterns = FORBIDDEN_PATTERNS
    
    def validate_output(self, output_content: str) -> Tuple[bool, List[str], Optional[str]]:
        """
        Validate output content for forbidden capability claims.
        
        Args:
            output_content: Agent output content to validate
        
        Returns:
            Tuple of (is_valid, violations, sanitized_output)
            - is_valid: True if no violations found, False otherwise
            - violations: List of violation descriptions
            - sanitized_output: Sanitized version with violations rewritten, or None if too severe
        """
        if not output_content:
            return True, [], None
        
        violations = []
        sanitized = output_content
        
        # Check each forbidden pattern
        for pattern, violation_type in self.forbidden_patterns:
            matches = pattern.finditer(output_content)
            for match in matches:
                violation_text = match.group(0)
                violations.append(f"{violation_type}: '{violation_text}'")
                
                # Rewrite violation based on type
                if violation_type == "execution_claim":
                    # "I will send" → "I've drafted"
                    sanitized = self._rewrite_execution_claim(sanitized, violation_text)
                elif violation_type == "email_send":
                    # "send email" → "drafted email for you to send"
                    sanitized = self._rewrite_email_send(sanitized, violation_text)
                elif violation_type == "system_access":
                    # "access database" → "draft queries for your database"
                    sanitized = self._rewrite_system_access(sanitized, violation_text)
                elif violation_type == "integration_claim":
                    # "integrate with system" → "draft integration plan"
                    sanitized = self._rewrite_integration_claim(sanitized, violation_text)
        
        is_valid = len(violations) == 0
        
        if violations:
            logger.warning(
                f"Capability contract violations detected: {len(violations)} violations. "
                f"Types: {set(v['type'] for v in violations)}"
            )
        
        return is_valid, violations, sanitized if violations else None
    
    def _rewrite_execution_claim(self, text: str, violation: str) -> str:
        """Rewrite execution claims to drafting claims."""
        # "I will send" → "I've drafted"
        # "I can access" → "I've prepared"
        text = re.sub(
            r"\bI (will|can|'ll)\s+send\b",
            "I've drafted",
            text,
            flags=re.IGNORECASE
        )
        text = re.sub(
            r"\bI (will|can|'ll)\s+update\b",
            "I've prepared an update for",
            text,
            flags=re.IGNORECASE
        )
        text = re.sub(
            r"\bI (will|can|'ll)\s+(access|connect to)\b",
            "I've prepared",
            text,
            flags=re.IGNORECASE
        )
        text = re.sub(
            r"\bI (will|can|'ll)\s+(deploy|push|sync)\b",
            "I've drafted",
            text,
            flags=re.IGNORECASE
        )
        return text
    
    def _rewrite_email_send(self, text: str, violation: str) -> str:
        """Rewrite email sending claims."""
        text = re.sub(
            r"\b(send|deliver|transmit)\s+(?:your|the|this)?\s*(email|message)",
            r"drafted \2 for you to send",
            text,
            flags=re.IGNORECASE
        )
        return text
    
    def _rewrite_system_access(self, text: str, violation: str) -> str:
        """Rewrite system access claims."""
        text = re.sub(
            r"\b(access|connect to|query)\s+(?:your|the|your )?(database|crm|system)",
            r"prepared queries for your \2",
            text,
            flags=re.IGNORECASE
        )
        return text
    
    def _rewrite_integration_claim(self, text: str, violation: str) -> str:
        """Rewrite integration claims."""
        text = re.sub(
            r"\b(integrate|connect|link)\s+(?:with|to)\s+(?:your|the|your )?(system|platform)",
            r"drafted an integration plan for your \2",
            text,
            flags=re.IGNORECASE
        )
        return text
    
    def add_capability_disclaimer(self, system_prompt: str) -> str:
        """
        Add capability disclaimer to system prompt.
        
        Args:
            system_prompt: Original system prompt
        
        Returns:
            System prompt with capability disclaimer appended
        """
        if CAPABILITY_DISCLAIMER in system_prompt:
            # Already has disclaimer, return as-is
            return system_prompt
        
        return f"{system_prompt}\n\n{CAPABILITY_DISCLAIMER}"


# Global validator instance
_validator_instance: Optional[CapabilityContractValidator] = None


def get_capability_validator() -> CapabilityContractValidator:
    """Get global capability validator instance (singleton pattern)."""
    global _validator_instance
    if _validator_instance is None:
        _validator_instance = CapabilityContractValidator()
    return _validator_instance

