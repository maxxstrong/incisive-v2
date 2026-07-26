import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, AlertCircle } from "lucide-react";
import AppHeader from "@/components/AppHeader";
import ScoreRing from "@/components/ScoreRing";
import { fetchSession } from "@/lib/api";

const fmt = (iso) => {
  try {
    return new Date(iso).toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
};

const MetricBar = ({ label, value }) => (
  <div data-testid={`metric-${label.toLowerCase()}`}>
    <div className="flex justify-between items-baseline">
      <div className="text-[10px] tracking-institutional uppercase text-slate-500 font-mono-fine">
        {label}
      </div>
      <div className="font-serif-display text-2xl text-slate-950">{value}<span className="text-sm text-slate-500">/100</span></div>
    </div>
    <div className="mt-2 h-1 bg-slate-200">
      <div
        className="h-full bg-slate-950"
        style={{ width: `${value}%`, transition: "width 1s cubic-bezier(.65,0,.35,1)" }}
      />
    </div>
  </div>
);

export default function SessionResult() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [err, setErr] = useState(null);

  useEffect(() => {
    fetchSession(sessionId)
      .then(setSession)
      .catch((e) => setErr(e?.response?.data?.detail || "Could not load session."));
  }, [sessionId]);

  if (err) {
    return (
      <div className="min-h-screen bg-white">
        <AppHeader />
        <main className="max-w-3xl mx-auto px-6 py-24 text-center">
          <div className="text-red-700 font-mono-fine">{err}</div>
          <button
            onClick={() => navigate("/")}
            className="mt-6 px-6 py-3 bg-slate-950 text-white"
          >
            Back to Dashboard
          </button>
        </main>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-white">
        <AppHeader />
        <main className="max-w-3xl mx-auto px-6 py-24 text-center text-slate-500 font-mono-fine">
          Loading critique…
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white surface-grain">
      <AppHeader />
      <main className="max-w-6xl mx-auto px-6 md:px-12 lg:px-16 pt-10 pb-24">
        <button
          data-testid="back-to-dashboard"
          onClick={() => navigate("/")}
          className="flex items-center gap-2 text-xs tracking-institutional uppercase text-slate-500 hover:text-slate-900 font-mono-fine"
        >
          <ArrowLeft size={14} strokeWidth={1.5} /> Dashboard
        </button>

        {/* HEADER */}
        <section className="mt-8 fade-up">
          <div className="flex items-center gap-3 mb-2">
            <span className="px-3 py-1 border border-slate-300 text-[11px] tracking-wider uppercase text-slate-700">
              {session.question_type}
            </span>
            <span className="text-xs text-slate-500 font-mono-fine">{fmt(session.created_at)}</span>
          </div>
          <h1 className="font-serif-display text-3xl sm:text-4xl lg:text-5xl text-slate-950 leading-tight max-w-4xl">
            “{session.question}”
          </h1>
        </section>

        {/* SCORE + METRICS */}
        <section className="mt-12 grid grid-cols-12 gap-10 fade-up delay-100">
          <div className="col-span-12 lg:col-span-5 flex justify-center">
            <ScoreRing value={session.score} label="Session Score" testId="session-score-ring" />
          </div>
          <div className="col-span-12 lg:col-span-7 flex flex-col justify-center gap-8">
            <MetricBar label="Structure" value={session.structure_score} />
            <MetricBar label="Clarity" value={session.clarity_score} />
            <MetricBar label="Confidence" value={session.confidence_score} />
          </div>
        </section>

        {/* OVERALL CRITIQUE */}
        <section className="mt-20 fade-up delay-200">
          <div className="text-[10px] tracking-institutional uppercase text-slate-500 font-mono-fine">
            Partner-Level Critique
          </div>
          <p
            data-testid="overall-feedback"
            className="font-serif-display text-2xl md:text-3xl text-slate-900 leading-snug mt-3 max-w-4xl italic"
          >
            “{session.overall_feedback}”
          </p>
        </section>

        {/* STRENGTHS / IMPROVEMENTS */}
        <section className="mt-16 grid grid-cols-12 gap-8 fade-up delay-300">
          <div className="col-span-12 md:col-span-6 border-t-2 border-slate-950 pt-6">
            <div className="flex items-center gap-2 text-[10px] tracking-institutional uppercase text-slate-700 font-mono-fine mb-5">
              <Check size={14} strokeWidth={2} /> Strengths Observed
            </div>
            <ul data-testid="strengths-list" className="space-y-4">
              {session.strengths.map((s, i) => (
                <li key={i} className="flex gap-3 text-base text-slate-800 leading-relaxed">
                  <span className="font-mono-fine text-slate-400 text-sm pt-1">0{i + 1}</span>
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="col-span-12 md:col-span-6 border-t-2 border-amber-700 pt-6">
            <div className="flex items-center gap-2 text-[10px] tracking-institutional uppercase text-amber-800 font-mono-fine mb-5">
              <AlertCircle size={14} strokeWidth={2} /> Areas for Refinement
            </div>
            <ul data-testid="improvements-list" className="space-y-4">
              {session.improvements.map((s, i) => (
                <li key={i} className="flex gap-3 text-base text-slate-800 leading-relaxed">
                  <span className="font-mono-fine text-slate-400 text-sm pt-1">0{i + 1}</span>
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* TRANSCRIPT */}
        <section className="mt-20 fade-up">
          <div className="text-[10px] tracking-institutional uppercase text-slate-500 font-mono-fine mb-3">
            Your Submitted Transcript
          </div>
          <div
            data-testid="answer-transcript"
            className="border border-slate-200 p-8 bg-slate-50 text-base text-slate-800 leading-relaxed font-mono-fine whitespace-pre-wrap"
          >
            {session.answer_transcript}
          </div>
        </section>

        {/* CTA */}
        <section className="mt-16">
          <button
            data-testid="next-session-button"
            onClick={() => navigate("/practice")}
            className="w-full bg-slate-950 text-white py-8 hover:bg-slate-800 flex items-center justify-between px-8 group"
          >
            <span className="font-serif-display text-2xl md:text-3xl">Take Another Session</span>
            <ArrowRight size={36} strokeWidth={1.25} className="group-hover:translate-x-2 transition-transform" />
          </button>
        </section>
      </main>
    </div>
  );
}
