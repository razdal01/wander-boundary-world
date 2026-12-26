import { useState } from "react";

type Data = {
  current: { temperature_2m: number; weather_code: number; wind_speed_10m: number };
  daily: { time: string[]; weather_code: number[]; temperature_2m_max: number[]; temperature_2m_min: number[]; precipitation_probability_max: (number | null)[] };
};
const icon = (c: number) =>
  c === 0 ? "☀️" : c <= 2 ? "🌤️" : c === 3 ? "☁️" : c <= 48 ? "🌫️" : c <= 67 ? "🌧️" : c <= 77 ? "❄️" : c <= 82 ? "🌦️" : c <= 86 ? "🌨️" : "⛈️";

// Yalnızca istenince sorgulanır; veri Open-Meteo'dan gelir (CC BY 4.0, ticari olmayan kullanım).
export default function Weather({ lat, lng, locale, label, loading, error, wind }: { lat: number; lng: number; locale: string; label: string; loading: string; error: string; wind: string }) {
  const [state, setState] = useState<Data | "idle" | "loading" | "error">("idle");
  async function show() {
    setState("loading");
    try {
      const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lng.toFixed(3)}&current=temperature_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=4`);
      if (!res.ok) throw new Error();
      const data = (await res.json()) as Data;
      if (!data.current || !data.daily) throw new Error();
      setState(data);
    } catch { setState("error"); }
  }
  if (typeof state === "string") {
    return (
      <button onClick={show} disabled={state === "loading"} className="mt-2 w-full rounded-md border border-border bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground hover:bg-accent">
        {state === "loading" ? loading : state === "error" ? error : `🌤️ ${label}`}
      </button>
    );
  }
  const { current: c, daily: d } = state;
  return (
    <div className="mt-2 rounded-md border border-border bg-background/60 p-2 text-xs">
      <div className="font-semibold text-foreground">{icon(c.weather_code)} {Math.round(c.temperature_2m)}°C · {wind} {Math.round(c.wind_speed_10m)} {locale === "en-GB" ? "km/h" : "km/sa"}</div>
      <div className="mt-1 grid grid-cols-4 gap-1 text-center text-muted-foreground">
        {d.time.map((day, i) => (
          <div key={day}>
            <div>{new Date(`${day}T12:00`).toLocaleDateString(locale, { weekday: "short" })}</div>
            <div className="text-base">{icon(d.weather_code[i]!)}</div>
            <div className="text-foreground">{Math.round(d.temperature_2m_max[i]!)}° / {Math.round(d.temperature_2m_min[i]!)}°</div>
            {d.precipitation_probability_max[i] != null && <div>💧%{d.precipitation_probability_max[i]}</div>}
          </div>
        ))}
      </div>
      <a className="mt-1 block text-[10px] text-muted-foreground underline" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo (CC BY 4.0)</a>
    </div>
  );
}
