"""
Integration tests against a running IncisiveHQ backend.

    uvicorn server:app --port 8000
    INCISIVE_BASE_URL=http://localhost:8000 pytest tests -v -m integration

Skips automatically when no server is reachable.
"""
import os

import pytest
import requests

BASE_URL = os.environ.get(
    "INCISIVE_BASE_URL", os.environ.get("REACT_APP_BACKEND_URL", "http://localhost:8000")
).rstrip("/")
API = f"{BASE_URL}/api"

pytestmark = pytest.mark.integration


@pytest.fixture(scope="module")
def s():
    session = requests.Session()
    try:
        session.get(f"{API}/", timeout=3)
    except requests.RequestException:
        pytest.skip(f"no backend reachable at {BASE_URL}")
    return session


def test_health(s):
    d = s.get(f"{API}/").json()
    assert d["status"] == "operational"
    assert d["app"] == "IncisiveHQ"
    assert d["grading_provider"] in ("claude", "heuristic")


def test_question_types(s):
    types = s.get(f"{API}/questions/types").json()["types"]
    for t in ["Behavioral", "Case Interview", "Guesstimate", "Personal Pitch", "Technical"]:
        assert t in types


def test_random_question_default(s):
    d = s.get(f"{API}/questions/random").json()
    assert d["question_type"] and d["question"]


def test_random_question_filtered(s):
    r = s.get(f"{API}/questions/random", params={"question_type": "Behavioral"})
    assert r.json()["question_type"] == "Behavioral"


def test_dashboard(s):
    d = s.get(f"{API}/dashboard").json()
    for k in ["readiness_score", "sessions_completed", "avg_clarity",
              "avg_structure", "avg_confidence", "recent_sessions"]:
        assert k in d
    assert d["sessions_completed"] >= 4
    assert len(d["recent_sessions"]) > 0
    assert 0 <= d["readiness_score"] <= 100


def test_session_short_rejected(s):
    r = s.post(f"{API}/sessions", json={
        "question_type": "Behavioral", "question": "Tell me about a conflict.",
        "answer_transcript": "no",
    })
    assert r.status_code == 400


def test_session_roundtrip(s):
    answer = (
        "First, I would segment the premium base by tenure. Second, I would test three "
        "drivers of the 15% decline: pricing, service, and competitive switching. My "
        "hypothesis is that 60% of churn sits in the 2-5 year band, so I recommend a "
        "targeted retention offer recovering roughly 8 points over 2 quarters."
    )
    r = s.post(f"{API}/sessions", json={
        "question_type": "Case Interview",
        "question": "A retail bank is losing premium customers. Diagnose it.",
        "answer_transcript": answer,
    }, timeout=120)
    assert r.status_code == 200, r.text
    created = r.json()
    for k in ["id", "score", "structure_score", "clarity_score", "confidence_score",
              "overall_feedback", "strengths", "improvements"]:
        assert k in created
    assert 0 <= created["score"] <= 100

    fetched = s.get(f"{API}/sessions/{created['id']}").json()
    assert fetched["id"] == created["id"]
    assert fetched["answer_transcript"] == answer


def test_session_not_found(s):
    assert s.get(f"{API}/sessions/does-not-exist").status_code == 404


def test_transcribe_rejects_empty_file(s):
    r = s.post(f"{API}/transcribe", files={"file": ("empty.webm", b"", "audio/webm")})
    assert r.status_code in (400, 503)
