import { useEffect, useRef, useState, type CSSProperties } from "react";
import { OUTLINE_PATHS, OUTLINE_VIEWBOX } from "@/lib/turkey-outline";

const DURATION = 4200; // açılışın ekranda kaldığı süre (ms)
const EXIT = 800; // kapanış geçişi (ms), styles.css'teki .intro geçişiyle aynı
// İstanbul → Ankara → Van (sınır çizimiyle aynı koordinat sisteminde).
const ROUTE = "M159 75 Q 270 160 364 149 Q 660 90 924 247";
const PINS = [
  { x: 159, y: 75, color: "#dc2626", delay: 1.7 },
  { x: 364, y: 149, color: "#2563eb", delay: 2.1 },
  { x: 924, y: 247, color: "#16a34a", delay: 2.7 },
];
const delay = (s: number) => ({ animationDelay: `${s}s` }) as CSSProperties;

type Props = {
  title: string; tagline: string; skip: string; provinceLabel: string; placeLabel: string;
  places: number; locale: string; onLeave: () => void;
};

export default function Intro({ title, tagline, skip, provinceLabel, placeLabel, places, locale, onLeave }: Props) {
  const [progress, setProgress] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(false);
  const leave = useRef(onLeave);
  leave.current = onLeave;

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setLeaving(true); return; }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      setProgress(Math.min(1, Math.max(0, (now - start - 500) / 1900)));
      if (now - start < 2500) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const timer = window.setTimeout(() => setLeaving(true), DURATION);
    return () => { cancelAnimationFrame(frame); window.clearTimeout(timer); };
  }, []);

  useEffect(() => {
    if (!leaving) return;
    leave.current();
    const timer = window.setTimeout(() => setGone(true), EXIT);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  if (gone) return null;
  const eased = 1 - Math.pow(1 - progress, 3);
  const count = (n: number) => Math.round(n * eased).toLocaleString(locale);

  return (
    <div className={`intro ${leaving ? "intro-leave" : ""}`} onClick={() => setLeaving(true)}>
      <svg viewBox={OUTLINE_VIEWBOX} className="w-[min(640px,90vw,80vh)] overflow-visible" aria-hidden>
        {OUTLINE_PATHS.map((d) => <path key={d} d={d} pathLength={1} className="intro-border" />)}
        <path d={ROUTE} className="intro-route" />
        {PINS.map((p) => (
          <g key={p.x} className="intro-pin" style={delay(p.delay)}>
            <circle cx={p.x} cy={p.y} r="24" fill={p.color} opacity="0.2" />
            <circle cx={p.x} cy={p.y} r="12" fill={p.color} stroke="#fff" strokeWidth="4" />
          </g>
        ))}
      </svg>
      <h1 aria-label={title} className="mt-5 flex flex-wrap justify-center px-4 font-display text-4xl text-foreground sm:text-6xl">
        {title.split(" ").map((word, w, words) => (
          <span key={w} aria-hidden className={`flex ${w < words.length - 1 ? "mr-[0.3em]" : ""}`}>
            {[...word].map((ch, i) => (
              <span key={i} className="intro-letter" style={delay(0.2 + (words.slice(0, w).join("").length + i) * 0.055)}>{ch}</span>
            ))}
          </span>
        ))}
      </h1>
      <p className="intro-fade mt-3 px-6 text-center text-sm text-muted-foreground sm:text-base" style={delay(1)}>{tagline}</p>
      <div className="intro-fade mt-6 flex gap-10 text-center" style={delay(0.5)}>
        {([[81, provinceLabel], [places, placeLabel]] as const).map(([n, label]) => (
          <div key={label} className="min-w-20">
            <div className="text-3xl font-semibold tabular-nums text-primary">{count(n)}</div>
            <div className="text-xs uppercase tracking-[0.25em] text-muted-foreground">{label}</div>
          </div>
        ))}
      </div>
      <div className="mt-6 h-1 w-48 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className="intro-bar h-full rounded-full bg-primary" />
      </div>
      <button type="button" className="intro-fade mt-6 text-xs text-muted-foreground underline" style={delay(1.2)}>{skip}</button>
    </div>
  );
}
