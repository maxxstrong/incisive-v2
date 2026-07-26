# IncisiveHQ

> **Prototype.** Runs with **no API keys and no database** — answers are graded by a
> built-in offline rubric and stored in a local JSON file. Add an Anthropic key later
> if you want real Claude critiques; nothing here requires one.

An AI-driven communication coach for business school students preparing for high-stakes
corporate placements. Record or type an answer to a placement-style interview question and
get a partner-level critique scored on structure, clarity and confidence.

FastAPI + MongoDB backend, React (CRA/craco) + Tailwind + shadcn frontend.

> **Note:** this project was originally generated on emergent.sh and depended on the
> private `emergentintegrations` package and an Emergent-hosted LLM key. It has since been
> ported to the official Anthropic and OpenAI SDKs and runs anywhere.

---

## Quick start

### 1. MongoDB

```bash
docker compose up -d          # starts mongo:7 on localhost:27017
```

Or point `MONGO_URL` at any existing MongoDB (including a free Atlas cluster).

### 2. Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                  # then edit if you have API keys
uvicorn server:app --reload --port 8000
```

Check it: <http://localhost:8000/api/> should return
`{"app":"IncisiveHQ","status":"operational", ...}`.

### 3. Frontend

```bash
cd frontend
yarn install        # or: npm install
cp .env.example .env
yarn start          # http://localhost:3000
```

The dashboard seeds four demo sessions on first load.

---

## API keys — all optional

| Variable | Enables | Without it |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | Claude critique of your answers | Falls back to a deterministic **offline heuristic grader** — the app still works end-to-end |
| `OPENAI_API_KEY` | Whisper voice transcription | `/api/transcribe` returns 503; use the **Type instead** toggle in the practice screen |

`GET /api/` reports which mode you are in via `grading_provider` and `transcription_enabled`.

The heuristic grader scores on signposting, quantitative anchoring, lexical variety,
filler-word and hedging density, and sentence length. It is a rough stand-in, not a
substitute for the model — but it means a fresh clone runs with zero API spend.

---

## Configuration

All backend settings live in `backend/.env` (see `backend/.env.example`):

| Variable | Default | Notes |
| --- | --- | --- |
| `MONGO_URL` | `mongodb://localhost:27017` | |
| `DB_NAME` | `incisivehq` | |
| `CORS_ORIGINS` | `*` | Comma-separated. Credentialed CORS is enabled only when explicit origins are listed. |
| `ANTHROPIC_MODEL` | `claude-sonnet-4-5-20250929` | |
| `WHISPER_MODEL` | `whisper-1` | |
| `ANTHROPIC_BASE_URL` / `OPENAI_BASE_URL` | unset | For gateways/proxies |

Frontend: `REACT_APP_BACKEND_URL` (default `http://localhost:8000`).

---

## API

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/` | Health + active provider info |
| `GET` | `/api/dashboard` | Readiness aggregate + recent sessions (seeds demo data when empty) |
| `GET` | `/api/questions/types` | The five question types |
| `GET` | `/api/questions/random?question_type=` | Random prompt |
| `POST` | `/api/transcribe` | multipart audio → Whisper transcript |
| `POST` | `/api/sessions` | Submit an answer → graded session |
| `GET` | `/api/sessions/{id}` | Single session detail |

Interactive docs at <http://localhost:8000/docs>.

---

## Tests

```bash
cd backend
pip install -r requirements-dev.txt
pytest tests -v                 # unit tests, no server needed

# integration tests against a running backend:
INCISIVE_BASE_URL=http://localhost:8000 pytest tests -v -m integration
```

Integration tests skip themselves automatically if no server is reachable.

---

## Project layout

```
backend/
  server.py          FastAPI app, routes, Mongo access
  ai.py              Anthropic/OpenAI clients + offline heuristic grader
  tests/
frontend/
  src/pages/         Dashboard, PracticeSession, SessionResult
  src/components/    AppHeader, ScoreRing, SessionsList, ui/ (shadcn)
  src/lib/api.js     axios client
docker-compose.yml   local MongoDB
```

---

## Running without Node or Python

`IncisiveHQ-Preview.html` is a standalone build: double-click it and the whole prototype
runs in the browser with no server, no installs and no network. It carries the same three
screens and a JS port of `backend/ai.py`'s heuristic grader (verified to produce identical
scores). Sessions are kept in that browser's local storage.

The same zero-build page is also served by FastAPI at `http://localhost:8000/`
(`backend/ui.html`) once Python is available, so you get the UI without a Node toolchain.

**Voice capture is simulated.** The microphone on the practice screen animates a waveform
and a timer, but records nothing and performs no transcription — it is a visual stand-in
for the finished voice flow, labelled as such in the interface. Real transcription requires
`OPENAI_API_KEY` and the React frontend's `MediaRecorder` path.

---

## Deploying to Vercel

The live site is the **static prototype** in `public/` — it runs entirely in the
visitor's browser, so there is no server, no database and no environment variable
to configure. Import the repo at [vercel.com/new](https://vercel.com/new) and deploy;
`vercel.json` already sets `outputDirectory` to `public` and disables framework
detection, so there is no build step to fail.

`.vercelignore` keeps `backend/` and `frontend/` out of the upload. They remain in
the repo as the blueprint — Vercel just doesn't try to build them.

**What the deployed site does:** the full dashboard, practice and critique flow.
Answers are graded by a JavaScript port of `backend/ai.py`'s rubric (verified to
produce identical scores), and each visitor's sessions are saved in their own
browser via `localStorage`. Nothing is sent anywhere.

**What it does not do:** run the FastAPI backend. Vercel's filesystem is read-only
apart from an ephemeral temp directory, so `store.py`'s JSON file cannot persist
there. To deploy the real backend you would move it to a serverless function and
point `MONGO_URL` at a hosted MongoDB — at which point you are managing a
credential, which this prototype deliberately avoids.

To run the genuine FastAPI stack, do it locally: see **Quick start** above, or
double-click `START-INCISIVEHQ.bat` on Windows.
