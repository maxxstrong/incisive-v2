"""
AI layer for IncisiveHQ.

Portable replacement for the Emergent-hosted `emergentintegrations` package.
Talks directly to the official Anthropic and OpenAI SDKs, and degrades to a
deterministic local heuristic when no API keys are configured, so the app is
always runnable end-to-end.

Env vars (all optional):
  ANTHROPIC_API_KEY   enables real Claude grading
  ANTHROPIC_MODEL     default: claude-sonnet-4-5-20250929
  ANTHROPIC_BASE_URL  optional gateway/proxy override
  OPENAI_API_KEY      enables Whisper voice transcription
  OPENAI_BASE_URL     optional gateway/proxy override
  WHISPER_MODEL       default: whisper-1
"""

from __future__ import annotations

import json
import logging
import os
import re
from typing import Any, Dict, List

logger = logging.getLogger(__name__)

ANTHROPIC_API_KEY = os.environ.get("ANTHROPIC_API_KEY", "").strip()
ANTHROPIC_MODEL = os.environ.get("ANTHROPIC_MODEL", "claude-sonnet-4-5-20250929").strip()
ANTHROPIC_BASE_URL = os.environ.get("ANTHROPIC_BASE_URL", "").strip() or None

OPENAI_API_KEY = os.environ.get("OPENAI_API_KEY", "").strip()
OPENAI_BASE_URL = os.environ.get("OPENAI_BASE_URL", "").strip() or None
WHISPER_MODEL = os.environ.get("WHISPER_MODEL", "whisper-1").strip()

SCORE_FIELDS = ("score", "structure_score", "clarity_score", "confidence_score")


class TranscriptionUnavailable(RuntimeError):
    """Raised when voice transcription is requested but no OpenAI key is set."""


def grading_provider() -> str:
    return "claude" if ANTHROPIC_API_KEY else "heuristic"


def transcription_available() -> bool:
    return bool(OPENAI_API_KEY)


# --------------------------------------------------------------------------
# Prompt
# --------------------------------------------------------------------------
SYSTEM_MSG = (
    "You are an elite communication coach for top-tier business schools (Wharton, INSEAD, IIM-A). "
    "You evaluate student answers to high-stakes corporate placement interview questions. "
    "Your tone is institutional, incisive, candid, and never sycophantic. "
    "You always reply with STRICT, MINIFIED JSON only - no preamble, no markdown fences."
)

RUBRIC = (
    "Evaluate the candidate on three axes (each 0-100): "
    "structure_score (logical flow, MECE-ness), "
    "clarity_score (conciseness, precision of language), "
    "confidence_score (assertiveness inferred from phrasing). "
    "Compute score = round(0.4*structure + 0.35*clarity + 0.25*confidence). "
    "Provide overall_feedback (2-3 sentences, partner-level critique), "
    "strengths (list of 2-3 short bullet phrases, no fluff), "
    "improvements (list of 2-3 concrete, actionable bullets)."
)

OUTPUT_SCHEMA = (
    '{"score":int,"structure_score":int,"clarity_score":int,"confidence_score":int,'
    '"overall_feedback":"...","strengths":["...","..."],"improvements":["...","..."]}'
)


def _build_prompt(question_type: str, question: str, answer: str) -> str:
    return (
        f"{RUBRIC}\n\n"
        f"Question Type: {question_type}\n"
        f"Question: {question}\n\n"
        f'Candidate Answer (transcript):\n"""\n{answer}\n"""\n\n'
        f"Reply with ONLY this JSON shape: {OUTPUT_SCHEMA}"
    )


# --------------------------------------------------------------------------
# Response normalisation
# --------------------------------------------------------------------------
def _extract_json(raw: str) -> Dict[str, Any]:
    cleaned = raw.strip()
    cleaned = re.sub(r"^```(?:json)?", "", cleaned).strip()
    cleaned = re.sub(r"```$", "", cleaned).strip()
    match = re.search(r"\{.*\}", cleaned, re.DOTALL)
    if match:
        cleaned = match.group(0)
    return json.loads(cleaned)


def _clamp(value: Any, default: int = 0) -> int:
    try:
        return max(0, min(100, int(round(float(value)))))
    except (TypeError, ValueError):
        return default


def _normalise(data: Dict[str, Any]) -> Dict[str, Any]:
    out: Dict[str, Any] = {}
    for key in ("structure_score", "clarity_score", "confidence_score"):
        out[key] = _clamp(data.get(key))

    # Recompute the composite server-side rather than trusting the model's arithmetic.
    computed = round(
        0.40 * out["structure_score"]
        + 0.35 * out["clarity_score"]
        + 0.25 * out["confidence_score"]
    )
    reported = _clamp(data.get("score"), default=computed)
    out["score"] = reported if abs(reported - computed) <= 5 else computed

    out["overall_feedback"] = str(data.get("overall_feedback", "")).strip()[:1000]
    out["strengths"] = [str(x).strip()[:200] for x in (data.get("strengths") or [])][:5]
    out["improvements"] = [str(x).strip()[:200] for x in (data.get("improvements") or [])][:5]
    return out


# --------------------------------------------------------------------------
# Heuristic fallback grader (no API key required)
# --------------------------------------------------------------------------
FILLERS = {
    "um", "uh", "like", "basically", "actually", "literally",
    "kind", "sort", "stuff", "things", "whatever",
}
HEDGES = {
    "maybe", "perhaps", "probably", "possibly", "guess", "suppose",
    "might", "somewhat", "hopefully", "unsure", "try",
}
STRUCTURE_MARKERS = {
    "first", "second", "third", "finally", "next", "therefore", "however",
    "because", "framework", "hypothesis", "overall", "in summary", "recommend",
    "step", "driver", "segment", "conclude", "primarily",
}
QUANT_RE = re.compile(r"\b\d[\d,.]*\s*(%|percent|million|bn|billion|crore|lakh|x)?\b", re.I)


def heuristic_grade(question_type: str, question: str, answer: str) -> Dict[str, Any]:
    """Deterministic offline grader. Rough, but honest about being rough."""
    text = answer.strip()
    words = re.findall(r"[A-Za-z']+", text.lower())
    n_words = len(words)
    sentences = [s for s in re.split(r"[.!?]+", text) if s.strip()]
    n_sent = max(1, len(sentences))
    avg_sent_len = n_words / n_sent

    marker_hits = sum(1 for m in STRUCTURE_MARKERS if m in text.lower())
    filler_hits = sum(1 for w in words if w in FILLERS)
    hedge_hits = sum(1 for w in words if w in HEDGES)
    quant_hits = len(QUANT_RE.findall(text))
    unique_ratio = len(set(words)) / n_words if n_words else 0.0

    # Structure: rewarded for signposting, penalised for rambling sentences.
    structure = 45 + min(28, marker_hits * 5) + min(12, quant_hits * 2)
    if avg_sent_len > 32:
        structure -= 12
    elif avg_sent_len < 6:
        structure -= 8
    if n_words < 40:
        structure -= 15

    # Clarity: lexical variety, sentence economy, absence of filler.
    clarity = 50 + int(unique_ratio * 30) - min(20, filler_hits * 3)
    if 10 <= avg_sent_len <= 24:
        clarity += 10
    if n_words < 40:
        clarity -= 12

    # Confidence: assertive phrasing, few hedges.
    confidence = 62 - min(24, hedge_hits * 5) + min(10, quant_hits * 2)
    if "i recommend" in text.lower() or "i would recommend" in text.lower():
        confidence += 8
    if n_words < 40:
        confidence -= 10

    structure, clarity, confidence = (_clamp(structure), _clamp(clarity), _clamp(confidence))

    strengths: List[str] = []
    improvements: List[str] = []

    if marker_hits >= 3:
        strengths.append("Clear signposting between sections")
    if quant_hits >= 2:
        strengths.append("Anchored the argument in numbers")
    if unique_ratio > 0.55:
        strengths.append("Varied, precise vocabulary")
    if n_words >= 120:
        strengths.append("Sustained a substantive answer")
    if not strengths:
        strengths.append("Answered the question directly")

    if marker_hits < 3:
        improvements.append("Signpost your structure explicitly ('First... second... therefore...')")
    if filler_hits > 2:
        improvements.append(f"Cut filler words - {filler_hits} detected in this answer")
    if hedge_hits > 2:
        improvements.append("Replace hedging language with committed claims")
    if quant_hits < 2:
        improvements.append("Support the argument with at least two concrete numbers")
    if avg_sent_len > 32:
        improvements.append("Break up long sentences; aim for 15-25 words")
    if n_words < 40:
        improvements.append("Develop the answer further - it is too short to assess properly")
    if not improvements:
        improvements.append("Tighten the closing recommendation into a single sentence")

    feedback = (
        f"Offline heuristic assessment of a {n_words}-word answer to a "
        f"{question_type.lower()} question: {marker_hits} structural signposts, "
        f"{quant_hits} quantitative anchors, {filler_hits} filler and {hedge_hits} hedging terms. "
        "Set ANTHROPIC_API_KEY to replace this with a substantive Claude critique."
    )

    return _normalise(
        {
            "structure_score": structure,
            "clarity_score": clarity,
            "confidence_score": confidence,
            "overall_feedback": feedback,
            "strengths": strengths[:3],
            "improvements": improvements[:3],
        }
    )


# --------------------------------------------------------------------------
# Public API
# --------------------------------------------------------------------------
async def grade_answer(question_type: str, question: str, answer: str) -> Dict[str, Any]:
    """Grade an answer. Uses Claude when configured, otherwise the local heuristic."""
    if not ANTHROPIC_API_KEY:
        logger.warning("ANTHROPIC_API_KEY not set - falling back to heuristic grading")
        result = heuristic_grade(question_type, question, answer)
        result["graded_by"] = "heuristic"
        return result

    from anthropic import AsyncAnthropic  # imported lazily so the app boots without the dep

    kwargs: Dict[str, Any] = {"api_key": ANTHROPIC_API_KEY}
    if ANTHROPIC_BASE_URL:
        kwargs["base_url"] = ANTHROPIC_BASE_URL
    client = AsyncAnthropic(**kwargs)

    message = await client.messages.create(
        model=ANTHROPIC_MODEL,
        max_tokens=1024,
        system=SYSTEM_MSG,
        messages=[{"role": "user", "content": _build_prompt(question_type, question, answer)}],
    )
    raw = "".join(block.text for block in message.content if getattr(block, "type", None) == "text")

    result = _normalise(_extract_json(raw))
    result["graded_by"] = "claude"
    return result


async def transcribe(audio_bytes: bytes, filename: str = "recording.webm") -> str:
    """Transcribe audio via Whisper. Raises TranscriptionUnavailable without a key."""
    if not OPENAI_API_KEY:
        raise TranscriptionUnavailable(
            "Voice transcription requires OPENAI_API_KEY. "
            "Set it in backend/.env, or use text mode instead."
        )

    from openai import AsyncOpenAI  # imported lazily

    kwargs: Dict[str, Any] = {"api_key": OPENAI_API_KEY}
    if OPENAI_BASE_URL:
        kwargs["base_url"] = OPENAI_BASE_URL
    client = AsyncOpenAI(**kwargs)

    response = await client.audio.transcriptions.create(
        model=WHISPER_MODEL,
        file=(filename, audio_bytes),
        language="en",
    )
    return (getattr(response, "text", "") or "").strip()
