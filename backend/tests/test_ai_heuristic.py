"""Unit tests for the offline heuristic grader. No server or API key required."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import ai  # noqa: E402

STRONG = (
    "First, I would segment the premium customer base by tenure and product holding. "
    "Second, I would look at the 15% decline against the three main drivers: pricing, "
    "service quality, and competitive switching. My hypothesis is that roughly 60% of the "
    "churn sits in the 2-to-5 year tenure band. Therefore I recommend a targeted retention "
    "offer for that segment, which should recover about 8 percentage points within 2 quarters."
)
WEAK = "Um, I guess maybe I would like, basically look at stuff and things and perhaps see."


def test_scores_are_in_range():
    r = ai.heuristic_grade("Case Interview", "Diagnose the churn.", STRONG)
    for key in ("score", "structure_score", "clarity_score", "confidence_score"):
        assert 0 <= r[key] <= 100, key


def test_strong_answer_beats_weak_answer():
    strong = ai.heuristic_grade("Case Interview", "Diagnose the churn.", STRONG)
    weak = ai.heuristic_grade("Case Interview", "Diagnose the churn.", WEAK)
    assert strong["score"] > weak["score"]
    assert strong["structure_score"] > weak["structure_score"]


def test_composite_score_matches_weighted_formula():
    r = ai.heuristic_grade("Behavioral", "Tell me about a conflict.", STRONG)
    expected = round(
        0.40 * r["structure_score"] + 0.35 * r["clarity_score"] + 0.25 * r["confidence_score"]
    )
    assert r["score"] == expected


def test_shape_is_complete():
    r = ai.heuristic_grade("Technical", "Explain EBITDA.", STRONG)
    assert isinstance(r["overall_feedback"], str) and r["overall_feedback"]
    assert 1 <= len(r["strengths"]) <= 5
    assert 1 <= len(r["improvements"]) <= 5


def test_deterministic():
    a = ai.heuristic_grade("Guesstimate", "How many pianos?", STRONG)
    b = ai.heuristic_grade("Guesstimate", "How many pianos?", STRONG)
    assert a == b


def test_normalise_clamps_out_of_range_model_output():
    r = ai._normalise({
        "structure_score": 250, "clarity_score": -40, "confidence_score": "77",
        "score": 999, "overall_feedback": "x", "strengths": ["a"], "improvements": ["b"],
    })
    assert r["structure_score"] == 100
    assert r["clarity_score"] == 0
    assert r["confidence_score"] == 77
    # model's absurd score is discarded in favour of the recomputed composite
    assert r["score"] == round(0.40 * 100 + 0.35 * 0 + 0.25 * 77)


def test_extract_json_survives_markdown_fences():
    raw = '```json\n{"score": 70, "structure_score": 70, "clarity_score": 70, "confidence_score": 70}\n```'
    assert ai._extract_json(raw)["score"] == 70
