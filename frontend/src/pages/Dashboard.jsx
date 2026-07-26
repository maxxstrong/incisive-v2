import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppHeader from "@/components/AppHeader";
import ScoreRing from "@/components/ScoreRing";
import SessionsList from "@/components/SessionsList";
import { fetchDashboard } from "@/lib/api";
import { ArrowRight } from "lucide-react";

const StatCell = ({ label, value, suffix = "" }) => (
  <div className="border-l border-slate-200 pl-6 py-2">
    <div className="text-[10px] tracking-institutional uppercase text-slate-500 font-mono-fine">
      {label}
    </div>
    <div className="font-serif-display text-3xl text-slate-950 mt-1">
      {value}
      <span className="text-base text-slate-500 ml-1">{suffix}</span>
    </div>
  </div>
);

export default function Dashboard() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);

  useEffect(() => {
    fetchDashboard()
      .then(setData)
      .catch((e) => setErr(e.message || "Failed to load dashboard"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-white surface-grain">
      <AppHeader />

      <main className="max-w-7xl mx-auto px-6 md:px-12 lg:px-16 pt-12 pb-24">
        {/* HERO */}
        <section className="fade-up">
          <div className="flex items-center gap-3 mb-4">
            <div className="h-px w-12 bg-slate-900" />
            <span className="text-[10px] tracking-institutional uppercase text-slate-700 font-mono-fine">
              Executive Dashboard
            </span>
          </div>
          <h1 className="font-serif-display text-4xl sm:text-5xl lg:text-6xl text-slate-950 leading-[1.05] tracking-tight max-w-4xl">
            Your placement candidacy,
            <br />
            <span className="italic text-slate-700">measured with precision.</span>
          </h1>
          <p className="mt-6 text-base text-slate-600 max-w-2xl leading-relaxed">
            A continuous read of how you communicate under pressure — synthesized from every
            practice session you record. Calibrated against the standards of top-tier
            consulting, banking, and product placement panels.
          </p>
        </section>

        {/* SCORE + STATS */}
        <section className="mt-16 grid grid-cols-12 gap-8 lg:gap-12 fade-up delay-100">
          <div className="col-span-12 lg:col-span-5 flex justify-center">
            <ScoreRing value={data?.readiness_score ?? 0} testId="score-ring" />
          </div>

          <div className="col-span-12 lg:col-span-7 flex flex-col justify-center">
            <div className="text-[10px] tracking-institutional uppercase text-slate-500 font-mono-fine">
              Aggregate Performance Metrics
            </div>
            <div className="font-serif-display text-3xl text-slate-950 mt-2">
              {loading ? "Loading…" : err ? "—" : `${data?.sessions_completed ?? 0} sessions on record.`}
            </div>
            <div className="divider-rule mt-6 mb-8" />
            <div className="grid grid-cols-3 gap-2">
              <StatCell label="Structure" value={data?.avg_structure ?? 0} suffix="/100" />
              <StatCell label="Clarity" value={data?.avg_clarity ?? 0} suffix="/100" />
              <StatCell label="Confidence" value={data?.avg_confidence ?? 0} suffix="/100" />
            </div>
            <div className="mt-10 text-sm text-slate-600 leading-relaxed max-w-lg">
              <span className="font-mono-fine text-slate-500 text-[10px] tracking-institutional uppercase">
                Methodology ·
              </span>{" "}
              Each session is graded by an institutional rubric covering logical structure,
              linguistic precision, and assertive delivery. Scores are weighted 40 / 35 / 25.
            </div>
          </div>
        </section>

        {/* RECENT SESSIONS */}
        <section className="mt-24 fade-up delay-200">
          <div className="flex items-end justify-between mb-6">
            <div>
              <div className="text-[10px] tracking-institutional uppercase text-slate-500 font-mono-fine">
                Ledger
              </div>
              <h2 className="font-serif-display text-3xl sm:text-4xl text-slate-950 mt-1">
                Recent Practice Sessions
              </h2>
            </div>
            <div className="hidden md:block text-xs text-slate-500 font-mono-fine">
              Most recent first · click a row for the full critique
            </div>
          </div>

          {loading ? (
            <div data-testid="sessions-loading" className="border border-slate-200 p-12 text-center text-slate-500 font-mono-fine text-sm">
              Loading session ledger…
            </div>
          ) : err ? (
            <div data-testid="sessions-error" className="border border-red-200 p-12 text-center text-red-700 font-mono-fine text-sm">
              {err}
            </div>
          ) : (
            <SessionsList sessions={data?.recent_sessions ?? []} />
          )}
        </section>

        {/* MASSIVE CTA */}
        <section className="mt-24 fade-up delay-300">
          <button
            data-testid="start-session-button"
            onClick={() => navigate("/practice")}
            className="group w-full bg-slate-950 text-white py-10 md:py-14 px-8 flex items-center justify-between hover:bg-slate-900 transition-all hover:-translate-y-0.5 shadow-[0_30px_60px_-30px_rgba(15,23,42,0.5)]"
          >
            <div className="text-left">
              <div className="text-[11px] tracking-institutional uppercase text-slate-400 font-mono-fine mb-3">
                Begin Evaluation
              </div>
              <div className="font-serif-display text-3xl md:text-5xl tracking-tight">
                Start Practice Session
              </div>
              <div className="text-sm text-slate-300 mt-3 font-mono-fine max-w-xl">
                One question · one answer · partner-grade critique in under sixty seconds.
              </div>
            </div>
            <ArrowRight
              size={56}
              strokeWidth={1.25}
              className="hidden sm:block transition-transform group-hover:translate-x-2"
            />
          </button>
        </section>

        <footer className="mt-24 pt-8 border-t border-slate-200 flex flex-col md:flex-row justify-between gap-4 text-xs text-slate-500 font-mono-fine">
          <div>© 2026 IncisiveHQ · Confidential — for enrolled candidates only.</div>
          <div className="tracking-institutional uppercase">v 0.9 · institutional preview</div>
        </footer>
      </main>
    </div>
  );
}
