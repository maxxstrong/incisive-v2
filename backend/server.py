from contextlib import asynccontextmanager
from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File
from fastapi.responses import FileResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
import os
import logging
import random
from pathlib import Path
import asyncio
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# these must be imported AFTER load_dotenv so they see the configured values
import ai     # noqa: E402
import store as store_module  # noqa: E402

logging.basicConfig(
    level=os.environ.get("LOG_LEVEL", "INFO").upper(),
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Storage - MongoDB when available, otherwise a local JSON file so the
# prototype runs with nothing else installed.
mongo_url = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
db_name = os.environ.get('DB_NAME', 'incisivehq')
storage_mode = os.environ.get('STORAGE', 'auto')
storage_file = ROOT_DIR / 'data' / 'sessions.json'

store = None
_store_lock = asyncio.Lock()


async def get_store():
    """Lazily build the store so routes work even if startup hooks are skipped."""
    global store
    if store is None:
        async with _store_lock:
            if store is None:
                store = await store_module.create_store(
                    mongo_url, db_name, storage_mode, storage_file
                )
                logger.info("storage: %s", store.describe())
    return store


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await get_store()
    logger.info("grading provider: %s | voice transcription: %s",
                ai.grading_provider(),
                "enabled" if ai.transcription_available() else "disabled (no OPENAI_API_KEY)")
    yield


app = FastAPI(title="IncisiveHQ", lifespan=lifespan)
api_router = APIRouter(prefix="/api")


# ============= QUESTION CATALOG =============
QUESTION_CATALOG = {
    "Behavioral": [
        "Tell me about a time you led a team through a significant conflict. What was the outcome?",
        "Describe a situation where you had to make a decision with incomplete information.",
        "Walk me through a time you failed. What did you learn from the experience?",
    ],
    "Case Interview": [
        "A leading retail bank is seeing a 15% decline in customer retention in its premium segment. How would you diagnose the issue and what would you recommend?",
        "Our client, a pharmaceutical company, is considering entering the Indian generics market. Should they? Walk me through your framework.",
        "An e-commerce platform's gross margins have dropped from 28% to 19% over two years. How would you investigate?",
    ],
    "Guesstimate": [
        "Estimate the number of cups of coffee consumed in Mumbai every morning between 7am and 10am.",
        "How many pianos are tuned each year in New York City?",
        "Estimate the annual revenue of a single petrol pump in Tier-1 Indian city.",
    ],
    "Personal Pitch": [
        "Walk me through your resume in 90 seconds.",
        "Why investment banking, and why our firm specifically?",
        "What makes you uniquely suited for a strategy consulting role?",
    ],
    "Technical": [
        "Explain the difference between EBITDA and operating cash flow. When does each matter more?",
        "How would you value a pre-revenue B2B SaaS company?",
        "Walk me through the impact of a $100 increase in depreciation on the three financial statements.",
    ],
}


# ============= MODELS =============
class Session(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    question_type: str
    question: str
    answer_transcript: str
    score: int
    overall_feedback: str
    strengths: List[str]
    improvements: List[str]
    structure_score: int
    clarity_score: int
    confidence_score: int
    graded_by: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class CreateSessionRequest(BaseModel):
    question_type: str
    question: str
    answer_transcript: str


class QuestionResponse(BaseModel):
    question_type: str
    question: str


class TranscribeResponse(BaseModel):
    transcript: str


class DashboardResponse(BaseModel):
    readiness_score: int
    sessions_completed: int
    avg_clarity: int
    avg_structure: int
    avg_confidence: int
    recent_sessions: List[Session]


# ============= HELPERS =============
async def seed_demo_sessions():
    """Seed a few realistic sample sessions if the collection is empty."""
    st = await get_store()
    if await st.count() > 0:
        return

    now = datetime.now(timezone.utc)
    samples = [
        {
            "question_type": "Case Interview",
            "question": "A leading retail bank is seeing a 15% decline in customer retention. How would you diagnose?",
            "answer_transcript": "I would start by segmenting the customers by tenure and product holding...",
            "score": 78,
            "overall_feedback": "Strong structural framework. Lacks numerical anchoring at key inflection points.",
            "strengths": ["Clear MECE breakdown", "Engaged interviewer with hypotheses"],
            "improvements": ["Quantify market sizing earlier", "Tighten the recommendation in 30 seconds"],
            "structure_score": 82, "clarity_score": 76, "confidence_score": 75,
            "created_at": (now - timedelta(days=1, hours=4)).isoformat(),
        },
        {
            "question_type": "Behavioral",
            "question": "Tell me about a time you led a team through a significant conflict.",
            "answer_transcript": "During my summer internship at the consultancy...",
            "score": 84,
            "overall_feedback": "Excellent STAR structure. Self-awareness shines through.",
            "strengths": ["Vivid situational detail", "Quantified business impact"],
            "improvements": ["Compress the situation by 20 seconds", "End with a forward-looking insight"],
            "structure_score": 88, "clarity_score": 84, "confidence_score": 80,
            "created_at": (now - timedelta(days=2, hours=10)).isoformat(),
        },
        {
            "question_type": "Guesstimate",
            "question": "Estimate the number of cups of coffee consumed in Mumbai every morning.",
            "answer_transcript": "Mumbai population is approximately 21 million...",
            "score": 71,
            "overall_feedback": "Reasonable assumptions but pace was rushed in the second half.",
            "strengths": ["Clean top-down structure", "Sanity-checked the final number"],
            "improvements": ["Slow down on assumption justification", "State your final answer with conviction"],
            "structure_score": 74, "clarity_score": 70, "confidence_score": 69,
            "created_at": (now - timedelta(days=4, hours=2)).isoformat(),
        },
        {
            "question_type": "Personal Pitch",
            "question": "Walk me through your resume in 90 seconds.",
            "answer_transcript": "My academic journey began at IIT Bombay...",
            "score": 66,
            "overall_feedback": "Content is solid; delivery is monotonic. Needs energy and a clear narrative thread.",
            "strengths": ["Logical chronology", "Highlighted leadership in extracurriculars"],
            "improvements": ["Open with a hook, not a date", "Vary vocal pace and add emphasis on key wins"],
            "structure_score": 70, "clarity_score": 68, "confidence_score": 60,
            "created_at": (now - timedelta(days=6, hours=8)).isoformat(),
        },
    ]
    for s in samples:
        s["id"] = str(uuid.uuid4())
        s["graded_by"] = "seed"
        await st.insert(s)


# ============= ROUTES =============
@api_router.get("/")
async def root():
    return {
        "app": "IncisiveHQ",
        "status": "operational",
        "grading_provider": ai.grading_provider(),
        "transcription_enabled": ai.transcription_available(),
        "storage": (await get_store()).describe(),
    }


@api_router.get("/dashboard", response_model=DashboardResponse)
async def get_dashboard():
    await seed_demo_sessions()
    docs = await (await get_store()).list_recent(50)

    sessions = [Session(**d) for d in docs]
    if sessions:
        recent = sessions[:5]
        readiness = round(sum(s.score for s in sessions) / len(sessions))
        avg_clarity = round(sum(s.clarity_score for s in sessions) / len(sessions))
        avg_structure = round(sum(s.structure_score for s in sessions) / len(sessions))
        avg_confidence = round(sum(s.confidence_score for s in sessions) / len(sessions))
    else:
        recent, readiness, avg_clarity, avg_structure, avg_confidence = [], 0, 0, 0, 0

    return DashboardResponse(
        readiness_score=readiness,
        sessions_completed=len(sessions),
        avg_clarity=avg_clarity,
        avg_structure=avg_structure,
        avg_confidence=avg_confidence,
        recent_sessions=recent,
    )


@api_router.get("/questions/types")
async def list_question_types():
    return {"types": list(QUESTION_CATALOG.keys())}


@api_router.get("/questions/random", response_model=QuestionResponse)
async def random_question(question_type: Optional[str] = None):
    if question_type and question_type in QUESTION_CATALOG:
        qtype = question_type
    else:
        qtype = random.choice(list(QUESTION_CATALOG.keys()))
    q = random.choice(QUESTION_CATALOG[qtype])
    return QuestionResponse(question_type=qtype, question=q)


@api_router.post("/transcribe", response_model=TranscribeResponse)
async def transcribe_audio(file: UploadFile = File(...)):
    contents = await file.read()
    if not contents:
        raise HTTPException(status_code=400, detail="Empty audio file")

    try:
        text = await ai.transcribe(contents, file.filename or "recording.webm")
    except ai.TranscriptionUnavailable as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        logger.exception("transcription failure")
        raise HTTPException(status_code=502, detail=f"Transcription failed: {e}")

    return TranscribeResponse(transcript=text or "")


@api_router.post("/sessions", response_model=Session)
async def create_session(payload: CreateSessionRequest):
    if not payload.answer_transcript or len(payload.answer_transcript.strip()) < 5:
        raise HTTPException(status_code=400, detail="Answer transcript is too short to evaluate.")

    try:
        feedback = await ai.grade_answer(
            payload.question_type, payload.question, payload.answer_transcript
        )
    except Exception as e:
        logger.exception("analysis failure")
        raise HTTPException(status_code=502, detail=f"AI analysis failed: {e}")

    session = Session(
        question_type=payload.question_type,
        question=payload.question,
        answer_transcript=payload.answer_transcript,
        score=feedback["score"],
        structure_score=feedback["structure_score"],
        clarity_score=feedback["clarity_score"],
        confidence_score=feedback["confidence_score"],
        overall_feedback=feedback["overall_feedback"],
        strengths=feedback["strengths"],
        improvements=feedback["improvements"],
        graded_by=feedback.get("graded_by"),
    )
    await (await get_store()).insert(session.model_dump())
    return session


@api_router.get("/sessions/{session_id}", response_model=Session)
async def get_session(session_id: str):
    doc = await (await get_store()).get(session_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Session not found")
    return Session(**doc)


# Zero-build UI: a single self-contained HTML page served at "/", so the
# prototype is usable without Node.js. The React app in ../frontend remains
# the primary UI when a Node toolchain is available.
UI_FILE = ROOT_DIR / "ui.html"


@app.get("/", include_in_schema=False)
async def serve_ui():
    if UI_FILE.exists():
        return FileResponse(UI_FILE, media_type="text/html")
    raise HTTPException(status_code=404, detail="ui.html not found; the API is at /api/")


# Mount router & middleware
app.include_router(api_router)

# CORS: browsers reject `Access-Control-Allow-Origin: *` together with
# credentials, so only enable credentials when explicit origins are listed.
_origins = [o.strip() for o in os.environ.get('CORS_ORIGINS', '*').split(',') if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_credentials="*" not in _origins,
    allow_methods=["*"],
    allow_headers=["*"],
)
