import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "maplibre-gl/dist/maplibre-gl.css";
import { PLACES, type Place } from "@/lib/places";

maplibregl.setWorkerUrl(workerUrl);
const CATS = ["Tümü", "Tarih", "Doğa", "Sahil", "Şehir"];

export default function WorldMap() {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("Tümü");
  const [active, setActive] = useState<Place | null>(null);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    if (!box.current) return;
    const m = new maplibregl.Map({
      container: box.current,
      style: "https://tiles.openfreemap.org/styles/liberty",
      center: [32, 39], zoom: 1.6, maxPitch: 75,
    });
    map.current = m;
    m.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-right");
    m.addControl(new maplibregl.GlobeControl(), "bottom-right");
    m.on("style.load", () => m.setProjection({ type: "globe" }));
    PLACES.forEach((p) => {
      const el = document.createElement("button");
      el.className = "place-pin"; el.title = p.name;
      el.onclick = (e) => { e.stopPropagation(); go(p); };
      new maplibregl.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(m);
    });
    return () => m.remove();
  }, []);

  function go(p: Place) {
    setActive(p);
    map.current?.flyTo({ center: [p.lng, p.lat], zoom: 15.5, pitch: 60, bearing: -20, speed: 1.2 });
    if (window.innerWidth < 768) setOpen(false);
  }
  function reset() {
    setActive(null);
    map.current?.flyTo({ center: [32, 39], zoom: 1.6, pitch: 0, bearing: 0 });
  }

  const list = PLACES.filter((p) => (cat === "Tümü" || p.category === cat) &&
    (p.name + p.country).toLocaleLowerCase("tr").includes(q.toLocaleLowerCase("tr")));

  return (
    <div className="relative h-screen w-full overflow-hidden bg-background">
      <div ref={box} className="absolute inset-0" />
      <button onClick={() => setOpen(!open)} className="panel absolute left-4 top-4 z-20 px-4 py-2 font-display text-sm md:hidden">
        {open ? "Haritayı göster" : "Yerler"}
      </button>
      <aside className={`panel absolute left-4 top-16 bottom-4 z-10 flex w-[min(340px,calc(100%-2rem))] flex-col md:top-4 ${open ? "" : "hidden md:flex"}`}>
        <div className="border-b border-border p-5">
          <h1 className="font-display text-2xl text-foreground">Küre Rehberi</h1>
          <p className="mt-1 text-sm text-muted-foreground">Bir yere tıkla, harita oraya uçsun.</p>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Yer ara…"
            className="mt-4 w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring" />
          <div className="mt-3 flex flex-wrap gap-1.5">
            {CATS.map((c) => (
              <button key={c} onClick={() => setCat(c)}
                className={`rounded-full px-3 py-1 text-xs transition ${cat === c ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground hover:bg-accent"}`}>{c}</button>
            ))}
          </div>
        </div>
        <ul className="flex-1 overflow-y-auto p-2">
          {list.map((p) => (
            <li key={p.name}>
              <button onClick={() => go(p)}
                className={`w-full rounded-md px-3 py-2.5 text-left transition hover:bg-accent ${active?.name === p.name ? "bg-accent" : ""}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-foreground">{p.name}</span>
                  <span className="text-[10px] uppercase tracking-wider text-primary">{p.category}</span>
                </div>
                <div className="text-xs text-muted-foreground">{p.country}</div>
              </button>
            </li>
          ))}
          {list.length === 0 && <li className="p-4 text-sm text-muted-foreground">Sonuç yok.</li>}
        </ul>
        <button onClick={reset} className="m-3 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">🌍 Dünyaya dön</button>
      </aside>
      {active && (
        <div className="panel absolute bottom-4 left-1/2 z-10 w-[min(420px,calc(100%-2rem))] -translate-x-1/2 p-4 md:left-auto md:right-16 md:translate-x-0">
          <div className="text-xs uppercase tracking-wider text-primary">{active.category} · {active.country}</div>
          <div className="font-display text-xl text-foreground">{active.name}</div>
          <p className="mt-1 text-sm text-muted-foreground">{active.note}</p>
          <p className="mt-2 text-xs text-muted-foreground">İpucu: sağ tık + sürükle ile döndür / eğ.</p>
        </div>
      )}
    </div>
  );
}
