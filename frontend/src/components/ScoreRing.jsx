import { useEffect, useState } from "react";

/**
 * Massive monochrome circular indicator.
 * Animates from 0 -> target on mount. Cormorant Garamond numerals.
 */
export const ScoreRing = ({ value = 0, label = "Placement Readiness", size = 320, stroke = 14, testId = "readiness-ring" }) => {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let raf;
    const start = performance.now();
    const dur = 1400;
    const tick = (t) => {
      const p = Math.min(1, (t - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(eased * value));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - display / 100);

  const tier =
    value >= 85 ? "Exceptional"
    : value >= 70 ? "Placement Ready"
    : value >= 55 ? "Building Momentum"
    : value > 0 ? "Foundational"
    : "Awaiting Data";

  return (
    <div
      data-testid={testId}
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#E2E8F0"
          strokeWidth={stroke}
          fill="none"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#0F172A"
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="butt"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 80ms linear" }}
        />
        {/* Tick marks */}
        {[0, 25, 50, 75].map((t) => {
          const angle = (t / 100) * 2 * Math.PI;
          const x1 = size / 2 + Math.cos(angle) * (radius + stroke / 2 + 2);
          const y1 = size / 2 + Math.sin(angle) * (radius + stroke / 2 + 2);
          const x2 = size / 2 + Math.cos(angle) * (radius + stroke / 2 + 10);
          const y2 = size / 2 + Math.sin(angle) * (radius + stroke / 2 + 10);
          return <line key={t} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#CBD5E1" strokeWidth={1} />;
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div className="text-[10px] tracking-institutional uppercase text-slate-500 font-mono-fine mb-2">
          {label}
        </div>
        <div
          className="font-serif-display text-slate-950 leading-none"
          style={{ fontSize: size * 0.32 }}
          data-testid="readiness-score-value"
        >
          {display}
        </div>
        <div className="text-xs text-slate-500 mt-2 font-mono-fine">
          out of 100
        </div>
        <div className="mt-4 px-4 py-1.5 border border-slate-300 text-[10px] tracking-institutional uppercase text-slate-700">
          {tier}
        </div>
      </div>
    </div>
  );
};

export default ScoreRing;
