# IncisiveHQ — Product Requirements Document

## Original Problem Statement
Functional prototype for "IncisiveHQ" — an enterprise B2B AI-driven communication coach for business school students preparing for high-stakes corporate placements. Look and feel: expensive, institutional SaaS (not a colorful consumer app).

The Landing Experience: Executive Dashboard with
1. Large circular indicator showing "Overall Placement Readiness Score"
2. Clean list of recent practice sessions (date / question type / score)
3. Massive "Start Practice Session" CTA button at the bottom

## User Personas
- Primary: MBA student (Class of 2026) at a top-tier business school preparing for consulting / IB / product placements

## Core Requirements (Static)
- Executive Dashboard as landing
- AI-graded practice sessions (Claude Sonnet 4.5)
- Voice (Whisper) + text fallback input
- Institutional aesthetic — Cormorant Garamond + IBM Plex Sans, monochrome slate/white, sharp edges, generous spacing

## Architecture
- Backend: FastAPI (`/app/backend/server.py`) + MongoDB (collection: `sessions`)
- AI: Emergent Universal LLM Key — Claude Sonnet 4.5 for grading, Whisper for transcription (via `emergentintegrations`)
- Frontend: React + React Router v7 + Tailwind + shadcn primitives + sonner toasts

## API Surface (`/api`)
- `GET /` — health
- `GET /dashboard` — readiness aggregate + recent sessions (auto-seeds 4 demo sessions on first call)
- `GET /questions/types` — 5 types
- `GET /questions/random?question_type=...` — random prompt
- `POST /transcribe` — multipart audio → Whisper transcript
- `POST /sessions` — submit answer → Claude grades (score + 3 sub-metrics + feedback + strengths/improvements)
- `GET /sessions/{id}` — single session detail

## What's Been Implemented (Feb 2026)
- ✅ Executive Dashboard with animated SVG ScoreRing, ledger-style sessions list, massive CTA
- ✅ Practice flow: question card with type chips, voice recording (MediaRecorder webm) + text fallback, transcript review/edit
- ✅ Result page: session ScoreRing, structure/clarity/confidence MetricBars, partner-level critique quote, strengths/improvements columns, transcript display
- ✅ Real Claude Sonnet 4.5 analysis via Emergent LLM key (verified end-to-end)
- ✅ Whisper transcription endpoint wired
- ✅ 4 seeded demo sessions on cold-start
- ✅ Tested 100% backend (12/12 pytest) and frontend (e2e Playwright through text-mode submit)

## Prioritized Backlog
- P1: Real-time waveform visualisation during voice recording
- P1: Filter/search the sessions ledger; export-to-PDF for a session critique
- P2: Multi-question "round" sessions (3 questions back-to-back) with composite report
- P2: Cohort benchmarking (compare to anonymized peer band)
- P2: Auth + per-user isolation (currently single-user prototype)
- P3: Recruiter-share read-only links to a critique
