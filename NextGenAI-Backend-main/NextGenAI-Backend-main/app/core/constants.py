"""
Core constants for V1 Safeguards and Speech API.

Centralized constants for:
- Forbidden verbs (capability contract enforcement)
- Timeout values
- Refusal templates
- Safe alternatives
- Speech/Audio transcription constants

Only constants listed in .env.example are loaded from environment variables.
All other constants are defined directly in this file.
"""

import os

# Agent execution timeout (10-15 seconds as per V1 requirements for most tasks)
AGENT_EXECUTION_TIMEOUT = 20.0

# Extended timeouts for complex tasks that generate large content
EMAIL_SEQUENCE_TIMEOUT = 60.0  # Email sequences: 3 variations × 5-7 emails each
EMAIL_MARKETER_TIMEOUT = 40.0  # Newsletters and subject lines

# Forbidden verbs that agents MUST NEVER claim they can execute
# These indicate execution capabilities, not drafting/suggesting
FORBIDDEN_VERBS = [
    "send",
    "update",
    "deploy",
    "integrate",
    "access",
    "modify",
    "push",
    "sync",
    "execute",
    "run",
    "install",
    "configure",
    "connect",
    "publish",
    "activate",
    "disable",
    "delete",
    "remove",
]

# Safe alternatives (verbs agents CAN use)
SAFE_VERBS = [
    "draft",
    "suggest",
    "analyse",  # British spelling
    "analyze",  # American spelling
    "recommend",
    "create",
    "generate",
    "write",
    "design",
    "plan",
    "prepare",
]

# Refusal response template
REFUSAL_TEMPLATE = (
    "I can't do {task} because I don't have the ability to {reason}. "
    "I can help with {alternative} instead."
)

# Timeout fallback response template
TIMEOUT_FALLBACK_MESSAGE = (
    "I'm not able to complete that request right now due to time constraints. "
    "I can still help by drafting suggestions or analysing the information instead. "
    "Would you like me to try a shorter version, or break this into smaller tasks?"
)

# Capability disclaimer to add to all system prompts
CAPABILITY_DISCLAIMER = (
    "IMPORTANT CAPABILITY LIMITATIONS:\n"
    "- You can ONLY: draft, suggest, analyse, recommend, create, generate, write, design, plan, prepare\n"
    "- You CANNOT: send emails/messages, access databases, modify systems, integrate platforms, execute actions, deploy, update, sync\n"
    "- Never claim you can execute actions. Always use: 'I've drafted...' or 'I've created...' not 'I will send...' or 'I can access...'\n"
    "- If user asks you to execute something, clarify: 'I can draft/prepare this for you, but I cannot actually send/modify/execute it.'\n"
)

# ============================================================================
# Speech/Audio Transcription Constants
# ============================================================================

# Audio file size limits
MAX_AUDIO_SIZE_MB = 25.0
MIN_AUDIO_SIZE_BYTES = 1000
BYTES_PER_MB = 1024 * 1024

# Audio duration limits
MAX_AUDIO_DURATION_SECONDS = 600  # 10 minutes
AUDIO_BYTES_PER_SECOND_ESTIMATE = 16000  # ~16KB/s for typical audio

# Suspicious audio detection thresholds
SUSPICIOUS_DURATION_THRESHOLD_SECONDS = 900  # 15 minutes
SUSPICIOUS_SIZE_MB = 50.0

# Audio format
LIVE_RECORDING_FORMAT = "webm"

# Whisper API configuration
# Only WHISPER_MODEL is loaded from .env (as per .env.example)
WHISPER_MODEL = os.getenv("WHISPER_MODEL", "whisper-1")
WHISPER_LANGUAGE = "en"
WHISPER_TEMPERATURE = 0.0
WHISPER_PROMPT = ""

# Transcription quality thresholds
CONFIDENCE_THRESHOLD = -0.5  # Negative value because logprobs are negative (good speech: > -0.5, noise: < -1.2)
MIN_WORDS_PER_TRANSCRIPTION = 1
MAX_REPETITION_COUNT = 10

# Text preview length for responses
TEXT_PREVIEW_LENGTH = 200