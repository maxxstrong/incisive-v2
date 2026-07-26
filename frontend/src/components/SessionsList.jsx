import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";

const fmt = (iso) => {
  try {
    return new Date(iso).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
};

const scoreColor = (s) =>
  s >= 80 ? "text-emerald-700"
  : s >= 65 ? "text-slate-900"
  : s >= 50 ? "text-amber-700"
  : "text-red-700";

export const SessionsList = ({ sessions = [] }) => {
  if (!sessions.length) {
    return (
      <div
        data-testid="sessions-empty"
        className="border border-slate-200 p-12 text-center"
      >
        <div className="text-[10px] tracking-institutional uppercase text-slate-500 font-mono-fine">
          No Sessions on Record
        </div>
        <div className="font-serif-display text-2xl text-slate-900 mt-3">
          Begin your first practice session below.
        </div>
      </div>
    );
  }

  return (
    <div data-testid="sessions-list" className="border-t border-slate-200">
      <div className="grid grid-cols-12 gap-4 px-2 py-3 text-[10px] tracking-institutional uppercase text-slate-500 font-mono-fine border-b border-slate-200">
        <div className="col-span-2">Date</div>
        <div className="col-span-3">Question Type</div>
        <div className="col-span-5">Prompt</div>
        <div className="col-span-1 text-right">Score</div>
        <div className="col-span-1" />
      </div>
      {sessions.map((s, idx) => (
        <Link
          key={s.id}
          to={`/practice/${s.id}/result`}
          data-testid={`session-row-${idx}`}
          className="grid grid-cols-12 gap-4 px-2 py-6 border-b border-slate-200 last:border-0 items-center hover:bg-slate-50 transition-colors group"
        >
          <div className="col-span-2 font-mono-fine text-sm text-slate-700">
            {fmt(s.created_at)}
          </div>
          <div className="col-span-3">
            <span className="inline-block px-2.5 py-1 border border-slate-300 text-[11px] tracking-wider uppercase text-slate-700">
              {s.question_type}
            </span>
          </div>
          <div className="col-span-5 text-sm text-slate-800 line-clamp-2 pr-4">
            {s.question}
          </div>
          <div className={`col-span-1 text-right font-serif-display text-3xl ${scoreColor(s.score)}`}>
            {s.score}
          </div>
          <div className="col-span-1 flex justify-end text-slate-400 group-hover:text-slate-900 group-hover:translate-x-1 transition-all">
            <ChevronRight strokeWidth={1.5} />
          </div>
        </Link>
      ))}
    </div>
  );
};

export default SessionsList;
