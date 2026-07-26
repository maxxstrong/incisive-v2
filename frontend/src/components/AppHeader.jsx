import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

const formatToday = () =>
  new Date().toLocaleDateString("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

export const AppHeader = ({ rightSlot = null }) => {
  const [today, setToday] = useState(formatToday);

  useEffect(() => {
    // Refresh on mount, then schedule a tick at the next midnight,
    // and every 60s thereafter so the date always reflects "now".
    setToday(formatToday());

    const minuteTick = setInterval(() => setToday(formatToday()), 60_000);

    const now = new Date();
    const msToMidnight =
      new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() -
      now.getTime();
    const midnightTimer = setTimeout(() => setToday(formatToday()), msToMidnight + 1000);

    return () => {
      clearInterval(minuteTick);
      clearTimeout(midnightTimer);
    };
  }, []);

  return (
    <header
      data-testid="app-header"
      className="sticky top-0 z-30 backdrop-blur-xl bg-white/85 border-b border-slate-200"
    >
      <div className="max-w-7xl mx-auto px-6 md:px-12 lg:px-16 py-5 flex items-center justify-between">
        <Link
          to="/"
          data-testid="brand-link"
          className="flex items-center gap-3 group"
        >
          <div className="w-9 h-9 bg-slate-950 flex items-center justify-center">
            <span className="text-white font-serif-display text-xl leading-none -mt-0.5">I</span>
          </div>
          <div className="leading-tight">
            <div className="font-serif-display text-xl text-slate-950 tracking-tight">
              Incisive<span className="font-medium">HQ</span>
            </div>
            <div className="text-[10px] tracking-institutional uppercase text-slate-500 font-mono-fine">
              Placement Communication Suite
            </div>
          </div>
        </Link>

        <div className="hidden md:flex items-center gap-8">
          <div className="text-right leading-tight">
            <div className="text-[10px] tracking-institutional uppercase text-slate-500 font-mono-fine">
              Cohort
            </div>
            <div className="text-sm text-slate-800">MBA · Class of 2026</div>
          </div>
          <div className="h-8 w-px bg-slate-200" />
          <div className="text-right leading-tight">
            <div className="text-[10px] tracking-institutional uppercase text-slate-500 font-mono-fine">
              Today
            </div>
            <div className="text-sm text-slate-800 font-mono-fine">{today}</div>
          </div>
          {rightSlot}
        </div>
      </div>
    </header>
  );
};

export default AppHeader;
