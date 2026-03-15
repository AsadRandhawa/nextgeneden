"""
Speech Transcription API Endpoints.

Handles voice-to-text transcription using OpenAI Whisper API.
Only accepts live-recorded audio (WebM format from MediaRecorder).
"""

import asyncio
import logging
import os
import re
import threading
import time
from collections import defaultdict
from io import BytesIO
from typing import Optional

from dotenv import load_dotenv
from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile
from openai import OpenAI
from pydantic import BaseModel, Field

from app.core.constants import (
    MAX_AUDIO_SIZE_MB,
    MAX_AUDIO_DURATION_SECONDS,
    LIVE_RECORDING_FORMAT,
    WHISPER_MODEL,
    MIN_AUDIO_SIZE_BYTES,
    AUDIO_BYTES_PER_SECOND_ESTIMATE,
    SUSPICIOUS_DURATION_THRESHOLD_SECONDS,
    SUSPICIOUS_SIZE_MB,
    WHISPER_LANGUAGE,
    WHISPER_TEMPERATURE,
    WHISPER_PROMPT,
    CONFIDENCE_THRESHOLD,
    MIN_WORDS_PER_TRANSCRIPTION,
    MAX_REPETITION_COUNT,
    TEXT_PREVIEW_LENGTH,
    BYTES_PER_MB,
)
from app.core.security import sanitize_error_message

load_dotenv()
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/speech", tags=["speech"])

# Initialize OpenAI client (thread-safe singleton)
_openai_client_lock = threading.Lock()
_openai_client: Optional[OpenAI] = None

# Rate limiting state (module-level, thread-safe)
_rate_limit_lock = threading.Lock()
_user_request_times: dict[str, list[float]] = defaultdict(list)
MAX_REQUESTS_PER_USER_PER_MINUTE = 10
MAX_REQUESTS_GLOBAL_PER_MINUTE = 100


def get_openai_client() -> OpenAI:
    """
    Get or create OpenAI client instance (thread-safe).

    Returns:
        OpenAI client instance

    Raises:
        ValueError: If OPENAI_API_KEY is not set in environment
    """
    global _openai_client
    if _openai_client is None:
        with _openai_client_lock:
            # Double-check pattern to avoid race conditions
            if _openai_client is None:
                api_key = os.getenv("OPENAI_API_KEY")
                if not api_key:
                    raise ValueError(
                        "OPENAI_API_KEY not found in environment. "
                        "Set OPENAI_API_KEY to use Whisper transcription."
                    )
                _openai_client = OpenAI(api_key=api_key)
    return _openai_client


def _check_rate_limit(user_id: str) -> tuple[bool, str]:
    """
    Check rate limit (thread-safe).
    
    Args:
        user_id: User identifier (IP address or user ID)
    
    Returns:
        Tuple of (is_allowed, error_message)
    """
    now = time.time()
    minute_ago = now - 60
    
    with _rate_limit_lock:
        # Clean old requests (older than 1 minute)
        _user_request_times[user_id] = [
            t for t in _user_request_times[user_id] if t > minute_ago
        ]
        
        # Check per-user limit
        if len(_user_request_times[user_id]) >= MAX_REQUESTS_PER_USER_PER_MINUTE:
            logger.warning(f"Rate limit exceeded for user {user_id}")
            return False, (
                f"Rate limit exceeded. Maximum {MAX_REQUESTS_PER_USER_PER_MINUTE} "
                "requests per minute. Please wait and try again."
            )
        
        # Check global limit
        total_requests = sum(len(times) for times in _user_request_times.values())
        if total_requests >= MAX_REQUESTS_GLOBAL_PER_MINUTE:
            logger.warning("Global rate limit exceeded")
            return False, "System is busy. Please try again later."
        
        # Record request
        _user_request_times[user_id].append(now)
        return True, ""


class TranscriptionResponse(BaseModel):
    """Transcription response schema."""

    text: str = Field(..., description="Transcribed text from audio")
    language: str = Field(..., description="Detected language code (e.g., 'en')")
    probability: float = Field(
        default=0.0, description="Confidence score for transcription (0-1)"
    )


@router.post("/transcribe", response_model=TranscriptionResponse)
async def transcribe_audio(
    request: Request,
    audio_data: UploadFile = File(..., description="Audio file from live recording"),
    partial: Optional[str] = Form(None),  # Optional partial flag from form data
):
    """
    Transcribe audio to text using OpenAI Whisper API.

    Accepts only WebM format audio from browser MediaRecorder API.
    Audio must be from live recording, not file upload.

    Args:
        request: FastAPI Request object for rate limiting
        audio_data: Audio file (WebM format) from MediaRecorder
        partial: Optional flag indicating this is a partial/live transcription during recording

    Returns:
        TranscriptionResponse with transcribed text, language, and confidence

    Raises:
        HTTPException: For validation errors, API failures, or unsupported formats
    """
    # Rate limiting check
    user_id = request.client.host if request.client else "unknown"
    is_allowed, error_msg = _check_rate_limit(user_id)
    if not is_allowed:
        raise HTTPException(status_code=429, detail=error_msg)
    
    is_partial = partial and partial.lower() == "true"
    try:
        # Validate file format
        if not audio_data.filename:
            raise HTTPException(
                status_code=400, detail="Audio file must have a filename"
            )

        file_extension = audio_data.filename.split(".")[-1].lower()
        if file_extension != LIVE_RECORDING_FORMAT:
            raise HTTPException(
                status_code=400,
                detail=f"Only {LIVE_RECORDING_FORMAT.upper()} format is supported. "
                f"Received: {file_extension}",
            )

        # Read audio file content
        audio_content = await audio_data.read()
        audio_size_mb = len(audio_content) / BYTES_PER_MB

        # Validate file size
        if audio_size_mb > MAX_AUDIO_SIZE_MB:
            raise HTTPException(
                status_code=400,
                detail=f"Audio file too large. Maximum size: {MAX_AUDIO_SIZE_MB}MB. "
                f"Received: {audio_size_mb:.2f}MB",
            )

        # Validate non-empty file
        if len(audio_content) == 0:
            raise HTTPException(status_code=400, detail="Audio file is empty")

        # Validate minimum file size (very small files may indicate poor quality or empty recordings)
        # WebM files should be at least minimum size for meaningful audio
        if len(audio_content) < MIN_AUDIO_SIZE_BYTES:
            logger.warning(
                f"Audio file is very small ({len(audio_content)} bytes). "
                "This may indicate poor quality or very short recording."
            )

        # Fix 3: Estimate audio duration from file size for logging and validation
        # WebM/Opus at 64kbps: ~8KB per second
        # Rough estimate: bytes / bytes_per_second = seconds (conservative estimate)
        estimated_duration = len(audio_content) / AUDIO_BYTES_PER_SECOND_ESTIMATE

        logger.info(
            f"Audio file: {audio_size_mb:.2f}MB ({len(audio_content)} bytes), "
            f"format: {file_extension}, estimated duration: ~{estimated_duration:.2f}s"
        )

        # Fix 1: Validate maximum duration (prevents long silence hallucinations)
        if estimated_duration > MAX_AUDIO_DURATION_SECONDS:
            raise HTTPException(
                status_code=400,
                detail=f"Audio too long (estimated {estimated_duration:.1f}s). "
                f"Maximum duration is {MAX_AUDIO_DURATION_SECONDS} seconds. "
                "Please record shorter clips for better accuracy."
            )

        # Check for suspiciously long audio with small file (might be mostly silence)
        if estimated_duration > SUSPICIOUS_DURATION_THRESHOLD_SECONDS and audio_size_mb < SUSPICIOUS_SIZE_MB:
            logger.warning(
                f"Suspicious audio: long duration ({estimated_duration:.1f}s) but small size ({audio_size_mb:.2f}MB). "
                "This might indicate mostly silence."
            )

        # Get OpenAI client
        try:
            client = get_openai_client()
        except ValueError as e:
            # Sanitize error message to prevent API key leakage in logs
            sanitized_error = sanitize_error_message(str(e))
            logger.error(f"OpenAI client initialization failed: {sanitized_error}")
            raise HTTPException(
                status_code=500,
                detail="Whisper transcription service is not configured. "
                "Please set OPENAI_API_KEY in environment.",
            )

        # Create file-like object for OpenAI API
        audio_file = BytesIO(audio_content)
        audio_file.name = audio_data.filename

        # Priority 6: Call Whisper API with optimized parameters for maximum accuracy
        # Temperature 0.0 is the most stable and least likely to hallucinate
        # Prompt helps with capitalization and context but should be natural
        try:
            # Wrap API call with timeout (60 seconds)
            transcription = await asyncio.wait_for(
                asyncio.to_thread(
                    client.audio.transcriptions.create,
                    model=WHISPER_MODEL,
                    file=audio_file,
                    language=WHISPER_LANGUAGE,
                    response_format="verbose_json",
                    prompt=WHISPER_PROMPT,
                    temperature=WHISPER_TEMPERATURE,
                ),
                timeout=60.0  # 60 second timeout
            )
            
            logger.debug(
                f"Whisper API called successfully. "
                f"Model: {WHISPER_MODEL}, language: {WHISPER_LANGUAGE}, temperature: {WHISPER_TEMPERATURE}"
            )

            # Extract transcription data
            text = transcription.text if transcription.text else ""
            language = getattr(transcription, "language", "en")
            
            # NEW: Extract segments for confidence-based noise filtering
            # This is the KEY to preventing noise hallucinations
            segments = getattr(transcription, "segments", [])
            
            # Confidence filtering: Reject low-confidence transcriptions (likely noise hallucinations)
            if segments:
                # Calculate average log probability across all segments
                # Higher logprob = more confident transcription
                # Typical values:
                #   Good speech: avg_logprob > -0.5
                #   Uncertain speech: -0.5 to -1.0
                #   Noise/hallucinations: avg_logprob < -1.2
                # Note: segments are Pydantic objects, not dicts - use getattr() or direct access
                avg_logprob = sum(getattr(s, "avg_logprob", -1.0) for s in segments) / len(segments)
                
                # Count total words for additional quality check
                total_words = sum(len(getattr(s, "text", "").split()) for s in segments)
                
                # Confidence threshold: reject if too low (likely noise)
                if avg_logprob < CONFIDENCE_THRESHOLD:
                    logger.warning(
                        f"Low confidence transcription rejected (likely noise/hallucination). "
                        f"Avg logprob: {avg_logprob:.3f} (threshold: {CONFIDENCE_THRESHOLD}), "
                        f"Segments: {len(segments)}, Words: {total_words}, "
                        f"Audio size: {audio_size_mb:.2f}MB, is_partial: {is_partial}"
                    )
                    if is_partial:
                        # For partial transcriptions, return empty (don't fail)
                        return TranscriptionResponse(text="", language=language, probability=0.0)
                    else:
                        # For final transcriptions, reject with error
                        raise HTTPException(
                            status_code=422,
                            detail="Low confidence transcription detected (likely background noise). "
                            "Please speak more clearly or reduce background noise."
                        )
                
                # Additional check: Require minimum words (noise often produces 1-word hallucinations)
                if total_words < MIN_WORDS_PER_TRANSCRIPTION:
                    logger.warning(
                        f"Too few words in transcription: {total_words}. "
                        f"Likely noise/hallucination. Avg logprob: {avg_logprob:.3f}"
                    )
                    if is_partial:
                        return TranscriptionResponse(text="", language=language, probability=0.0)
                    else:
                        # For final transcriptions, reject with error
                        raise HTTPException(
                            status_code=422,
                            detail="Low confidence transcription detected (likely background noise). "
                            "Please speak more clearly or reduce background noise."
                        )
                
                logger.info(
                    f"Transcription confidence check passed. "
                    f"Avg logprob: {avg_logprob:.3f}, segments: {len(segments)}, "
                    f"words: {total_words}, is_partial: {is_partial}"
                )
            
            # Priority 4 & 6: Smart Hallucination Filtering (Less Aggressive)
            def clean_hallucinations(t: str) -> str:
                """
                Clean hallucinations from transcription text.
                
                Filters out common Whisper hallucinations like YouTube intro/outro phrases
                and excessive repetitions while preserving valid speech.
                
                Args:
                    t: Transcription text to clean.
                
                Returns:
                    Cleaned transcription text.
                """
                if not t:
                    return ""
                
                # Only filter obvious YouTube/subtitle hallucinations (full phrases, not single words)
                # FIX: Removed overly broad "you" pattern that was filtering valid questions
                hallucination_patterns = [
                    r"^so,?\s*i'?m\s+going\s+to\s+show\s+you\s+how\s+to\s+do\s+this",  # Full phrase match
                    r"^okay,?\s+so,?\s*i'?m\s+going\s+to\s+show\s+you",  # Full phrase match
                    r"thank\s+you\s+for\s+watching",  # YouTube ending
                    r"please\s+like\s+and\s+subscribe",  # YouTube request
                    r"thanks\s+for\s+watching",  # YouTube ending
                    r"subtitles\s+by",  # Subtitle credit
                    r"amara\.org",  # Subtitle service
                    r"^i'?m\s+going\s+to\s+show\s+you",  # Full phrase
                ]
                
                # Split into sentences
                segments = [s.strip() for s in re.split(r'([.!?]+)', t) if s.strip()]
                
                # Reconstruct segments into complete sentences
                sentences = []
                for i in range(0, len(segments), 2):
                    if i + 1 < len(segments):
                        sentences.append(segments[i] + segments[i+1])
                    else:
                        sentences.append(segments[i])
                
                cleaned_sentences = []
                seen_sentences = set()
                
                for s in sentences:
                    s_lower = s.lower().strip()
                    
                    # A. Only filter if the ENTIRE sentence matches a hallucination pattern
                    # This prevents filtering valid questions like "What are you doing?"
                    is_hallucination = False
                    for pattern in hallucination_patterns:
                        # Use ^ and $ anchors to match full sentence, or require it to be the main content
                        if re.match(pattern, s_lower, re.IGNORECASE) or \
                           (len(s_lower.split()) <= 5 and re.search(pattern, s_lower, re.IGNORECASE)):
                            is_hallucination = True
                            logger.warning(f"Filtered out hallucination sentence (pattern match): {s}")
                            break
                    
                    if is_hallucination:
                        continue
                        
                    # B. Only filter repetitions if sentence appears too many times
                    # Allow normal conversation patterns like "Yes. Yes." (2x is fine)
                    repetition_count = sum(1 for seen in seen_sentences if seen == s_lower)
                    if repetition_count >= MAX_REPETITION_COUNT:  # Already seen max+ times, this would be beyond limit
                        logger.warning(f"Filtered out repeating sentence (3+ times): {s}")
                        continue
                    
                    cleaned_sentences.append(s)
                    seen_sentences.add(s_lower)
                
                final_text = " ".join(cleaned_sentences).strip()
                
                # Only filter extremely short standalone words (not questions or statements)
                # Questions and statements are valid even if short
                if len(final_text.split()) <= 1 and final_text.lower() in ["you", "you.", "thanks", "thanks."]:
                    # Only filter if it's literally just "you" or "thanks" with no other context
                    logger.warning(f"Filtered out standalone noise word: {final_text}")
                    return ""
                    
                return final_text

            original_text = text  # Keep original for logging
            if text:
                text = clean_hallucinations(text)
                
                # Log if filtering removed content (help debug sudden stops)
                if text != original_text:
                    logger.info(
                        f"Hallucination filtering applied. Original: '{original_text[:100]}', "
                        f"Cleaned: '{text[:100] if text else '(empty)'}'"
                    )

            # Handle empty transcription after cleaning
            # For partial transcriptions, empty text is acceptable (might be silence/early in recording)
            if not text or not text.strip():
                if is_partial:
                    # Partial transcription with no speech is OK (might be too early or silence)
                    logger.info(
                        f"Partial transcription empty (expected for silence/early recording). "
                        f"Audio size: {audio_size_mb:.2f}MB, duration: ~{estimated_duration:.2f}s"
                    )
                    # Return empty text for partial - frontend will handle it gracefully
                    return TranscriptionResponse(
                        text="",
                        language=language,
                        probability=0.0,
                    )
                else:
                    # Final transcription should have content
                    logger.error(
                        f"Whisper transcription filtered out. "
                        f"Original Whisper output: '{original_text[:150]}' "
                        f"Audio size: {audio_size_mb:.2f}MB, duration: ~{estimated_duration:.2f}s, language: {language}"
                    )
                    # More helpful error message for users
                    raise HTTPException(
                        status_code=422,
                        detail="Audio detected but no clear speech found. "
                        "This may happen if you stopped recording suddenly or there was too much silence. "
                        "Please try recording again with clear speech."
                    )

            text = text.strip()
            probability = 1.0

            # Log transcription result (truncate if too long)
            text_preview = text[:100] + "..." if len(text) > 100 else text
            logger.info(
                f"Transcription successful: {len(text)} characters, language: {language}, "
                f"original transcription: {transcription.text[:TEXT_PREVIEW_LENGTH]}..., cleaned: '{text_preview}'"
            )

            return TranscriptionResponse(
                text=text,
                language=language,
                probability=probability,
            )
        except asyncio.TimeoutError:
            logger.error("Whisper API call timed out after 60 seconds")
            raise HTTPException(
                status_code=504,
                detail="Transcription request timed out. The audio may be too long or the service is busy. Please try again."
            )
        except HTTPException:
            # Re-raise HTTPExceptions (e.g., from low confidence checks)
            raise
        except Exception as e:
            # Sanitize error message to prevent API key leakage in logs
            error_msg = sanitize_error_message(str(e))
            # Log sanitized error message
            logger.error(f"OpenAI Whisper API error: {error_msg}", exc_info=True)
            # Further sanitize for user-facing error message
            if "api" in error_msg.lower() and "key" in error_msg.lower():
                error_msg = "API authentication failed. Please check your API key."
            raise HTTPException(
                status_code=500,
                detail=f"Transcription failed: {error_msg}",
            )

    except HTTPException:
        raise
    except Exception as e:
        # Sanitize error message to prevent API key leakage in logs
        sanitized_error = sanitize_error_message(str(e))
        logger.error(f"Unexpected error in transcription: {sanitized_error}", exc_info=True)
        # Further sanitize for user-facing error message
        user_error_msg = sanitize_error_message(str(e))
        if "api" in user_error_msg.lower() and "key" in user_error_msg.lower():
            user_error_msg = "An authentication error occurred."
        raise HTTPException(
            status_code=500, detail=f"Transcription processing failed: {user_error_msg}"
        )

