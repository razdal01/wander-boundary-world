import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "maplibre-gl/dist/maplibre-gl.css";
import { type Place } from "@/lib/places";
import { fetchCountrySpots, fetchRoute, haversine, bearing, fmtDur, fmtDist, type Mode, type Route } from "@/lib/geo";
import { TURKEY_PROVINCES } from "@/lib/turkey-places";
import { TIER_INFO, tierOf, type Tier } from "@/lib/tier";
import { PIN_LAYER } from "@/lib/pin-layer";
import { LANGS, makeT, type Lang, type Key } from "@/lib/i18n";
import { tripLegs, moveItem } from "@/lib/trip";

type AnyPlace = Place & { id?: string; wiki?: string; province?: string; plate?: string };
const SPEED: Record<Mode, Key> = { car: "car", bike: "bike", foot: "foot" };
const TIER_KEY: Record<Tier, Key> = { 1: "tier1", 2: "tier2", 3: "tier3" };
const pid = (p: AnyPlace) => p.id ?? p.name;

maplibregl.setWorkerUrl(workerUrl);
const CATS = ["Tümü", "Tarih", "Müze", "Doğa", "Sahil", "Şehir", "Gezi"];
const HOME = { center: [35.2, 39] as [number, number], zoom: 4.6 };
const TR_BOUNDS: [[number, number], [number, number]] = [[25.6, 35.8], [44.8, 42.1]];

function toFC(list: AnyPlace[]): any {
  return { type: "FeatureCollection", features: list.map((p, i) => ({ type: "Feature", properties: { i, t: tierOf(p) }, geometry: { type: "Point", coordinates: [p.lng, p.lat] } })) };
}

export default function WorldMap() {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const userDot = useRef<maplibregl.Marker | null>(null);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("Tümü");
  const [active, setActive] = useState<AnyPlace | null>(null);
  const [country, setCountry] = useState("");
  const [province, setProvince] = useState("");
  const [spots, setSpots] = useState<AnyPlace[]>([]);
  const [loadingC, setLoadingC] = useState(false);
  const [intro, setIntro] = useState(true);
  const [cErr, setCErr] = useState<string | null>(null);
  const pinData = useRef<AnyPlace[]>([]);
  function setPins(list: AnyPlace[]) {
    pinData.current = list;
    (map.current?.getSource("pins") as maplibregl.GeoJSONSource | undefined)?.setData(toFC([...list, ...customPinsRef.current]));
  }
  const [me, setMe] = useState<[number, number] | null>(null);
  const [mode, setMode] = useState<Mode>("car");
  const [route, setRoute] = useState<Route | null>(null);
  const routeRef = useRef<Route | null>(null);
  useEffect(() => { routeRef.current = route; }, [route]);
  const [routing, setRouting] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const [open, setOpen] = useState(true);
  const [locating, setLocating] = useState(false);
  const [geoErr, setGeoErr] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(60);
  const [visitedSet, setVisitedSet] = useState<Set<string>>(new Set());
  const [customPins, setCustomPins] = useState<AnyPlace[]>([]);
  const customPinsRef = useRef<AnyPlace[]>([]);
  useEffect(() => { customPinsRef.current = customPins; }, [customPins]);
  const [customPinMode, setCustomPinMode] = useState(false);
  const customPinModeRef = useRef(false);
  useEffect(() => { customPinModeRef.current = customPinMode; }, [customPinMode]);
  const [lang, setLangS] = useState<Lang>("tr");

  useEffect(() => {
    try {
      const v = localStorage.getItem("visited_places");
      if (v) setVisitedSet(new Set(JSON.parse(v)));
      const cp = localStorage.getItem("custom_pins");
      if (cp) {
        const parsed = JSON.parse(cp);
        setCustomPins(parsed);
        customPinsRef.current = parsed;
      }
    } catch {}
  }, []);

  function toggleVisited(p: AnyPlace) {
    const id = pid(p);
    setVisitedSet((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try { localStorage.setItem("visited_places", JSON.stringify(Array.from(next))); } catch {}
      return next;
    });
  }

  function addCustomPin(lng: number, lat: number) {
    setCustomPins((prev) => {
      const name = `Özel Nokta #${prev.length + 1}`;
      const p: AnyPlace = { name, country: `${lat.toFixed(4)}, ${lng.toFixed(4)}`, category: "Özel", lng, lat, note: "Kullanıcı tarafından haritaya eklendi." };
      const next = [...prev, p];
      try { localStorage.setItem("custom_pins", JSON.stringify(next)); } catch {}
      // go stable olduğu için güvenle çağrılabilir
      go(p, 14);
      return next;
    });
    setCustomPinMode(false);
  }

  // Custom pinler değiştiğinde haritayı güncelle
  useEffect(() => {
    const m = map.current;
    if (!m || !m.isStyleLoaded()) return;
    const src = m.getSource("pins") as maplibregl.GeoJSONSource | undefined;
    if (src) {
      src.setData(toFC([...pinData.current, ...customPins]));
    }
  }, [customPins]);
  const t = makeT(lang);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [dataSaver, setDataSaver] = useState(false);

  useEffect(() => { 
    const v = localStorage.getItem("lang"); if (v === "en" || v === "tr") setLangS(v);
    const savedTheme = localStorage.getItem("theme");
    if (savedTheme === "light" || savedTheme === "dark") {
      setTheme(savedTheme);
      if (savedTheme === "dark") document.documentElement.classList.add("dark");
      else document.documentElement.classList.remove("dark");
    } else {
      document.documentElement.classList.add("dark");
    }
    const savedSaver = localStorage.getItem("dataSaver");
    if (savedSaver === "true") setDataSaver(true);
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    localStorage.setItem("theme", next);
    if (next === "dark") document.documentElement.classList.add("dark");
    else document.documentElement.classList.remove("dark");
    const m = map.current;
    if (m) {
      m.setStyle(next === "dark" ? "https://tiles.openfreemap.org/styles/dark" : "https://tiles.openfreemap.org/styles/positron");
    }
  }

  function toggleDataSaver() {
    const next = !dataSaver;
    setDataSaver(next);
    localStorage.setItem("dataSaver", String(next));
    const visible = province ? spots.filter((p) => p.plate === province) : (next ? [] : spots);
    setPins(visible);
  }

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  function setLang(l: Lang) { setLangS(l); localStorage.setItem("lang", l); }
  const [trip, setTrip] = useState<AnyPlace[]>([]);
  const tripRef = useRef<AnyPlace[]>([]);
  useEffect(() => { tripRef.current = trip; }, [trip]);
  const [tripOpen, setTripOpen] = useState(false);
  useEffect(() => {
    const m = map.current; if (!m || !m.isStyleLoaded()) return;
    const data: any = { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: trip.map((p) => [p.lng, p.lat]) } };
    const src = m.getSource("trip") as maplibregl.GeoJSONSource | undefined;
    if (src) src.setData(data);
    else { m.addSource("trip", { type: "geojson", data }); m.addLayer({ id: "trip-line", type: "line", source: "trip", paint: { "line-color": "#7c3aed", "line-width": 4, "line-dasharray": [2, 1.5] }, layout: { "line-cap": "round", "line-join": "round" } }); }
  }, [trip]);
  function toggleTrip(p: AnyPlace) { setTrip((l) => l.some((x) => pid(x) === pid(p)) ? l.filter((x) => pid(x) !== pid(p)) : [...l, p]); setTripOpen(true); }
  useEffect(() => {
    if (!box.current) return;
    const m = new maplibregl.Map({
      container: box.current,
      style: theme === "light" ? "https://tiles.openfreemap.org/styles/positron" : "https://tiles.openfreemap.org/styles/dark",
      center: [10, 25], zoom: 1.1, maxPitch: 75,
      fadeDuration: 0, maxTileCacheSize: 400, attributionControl: { compact: true },
    });
    map.current = m;
    m.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-right");
    m.addControl(new maplibregl.GlobeControl(), "bottom-right");
    m.addControl(new maplibregl.GeolocateControl({
      positionOptions: { enableHighAccuracy: true, timeout: 12000 },
      fitBoundsOptions: { maxZoom: 15 },
      trackUserLocation: true,
      showUserLocation: true,
    }), "bottom-right");

    const setupLayers = () => {
      if (!m.getSource("pins")) {
        m.addSource("pins", { type: "geojson", data: toFC([...pinData.current, ...customPinsRef.current]) });
        m.addLayer(PIN_LAYER);
      }
      if (!m.getSource("route")) {
        m.addSource("route", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: routeRef.current?.coords ?? [] } } });
        m.addLayer({ id: "route-casing", type: "line", source: "route", paint: { "line-color": "#ffffff", "line-width": 9, "line-opacity": 0.9 }, layout: { "line-cap": "round", "line-join": "round" } });
        m.addLayer({ id: "route-line", type: "line", source: "route", paint: { "line-color": "#c2410c", "line-width": 5 }, layout: { "line-cap": "round", "line-join": "round" } });
        if (routeRef.current?.flight) m.setPaintProperty("route-line", "line-dasharray", [2, 2]);
      }
      if (!m.getSource("trip")) {
        m.addSource("trip", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: tripRef.current.map((p) => [p.lng, p.lat]) } } });
        m.addLayer({ id: "trip-line", type: "line", source: "trip", paint: { "line-color": "#7c3aed", "line-width": 4, "line-dasharray": [2, 1.5] }, layout: { "line-cap": "round", "line-join": "round" } });
      }
    };

    m.on("style.load", () => {
      m.setProjection({ type: "globe" });
      setupLayers();
    });

    m.on("load", () => {
      setupLayers();
      m.on("click", "pins", (e) => {
        const i = e.features?.[0]?.properties?.["i"];
        if (i != null) {
          const pl = [...pinData.current, ...customPins][i];
          if (pl) go(pl);
        }
      });
      m.on("click", (e) => {
        if (customPinModeRef.current) {
          addCustomPin(e.lngLat.lng, e.lngLat.lat);
        }
      });
      m.on("mouseenter", "pins", () => { m.getCanvas().style.cursor = "pointer"; });
      m.on("mouseleave", "pins", () => { m.getCanvas().style.cursor = ""; });
      m.fitBounds(TR_BOUNDS, { padding: { top: 60, bottom: 60, left: window.innerWidth >= 768 ? 380 : 20, right: 40 }, pitch: 20, bearing: 0, duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 4500, curve: 1.3, speed: 0.8, easing: (t) => 1 - Math.pow(1 - t, 3), essential: true });
      setTimeout(() => setIntro(false), 2600);
    });
    const onResize = () => m.resize();
    window.addEventListener("resize", onResize);
    pickCountry("TR", true);
    return () => { window.removeEventListener("resize", onResize); m.remove(); };
  }, []);

  async function pickCountry(code: string, first = false) {
    setCountry(code); setCErr(null); setSpots([]);
    setProvince("");
    setLoadingC(true);
    try {
      const list = await fetchCountrySpots(code);
      setSpots(list);
      if (!list.length) setCErr("Bu ülke için kayıtlı gezi noktası bulunamadı.");
      const m = map.current; if (!m) return;
      const visible = dataSaver ? [] : list;
      setPins(visible);
      if (!first) m.fitBounds(TR_BOUNDS, { padding: { top: 60, bottom: 60, left: window.innerWidth >= 768 ? 380 : 20, right: 40 }, pitch: 20 });
    } catch (e: any) { setCErr(e.message || "Yerler alınamadı, tekrar dene."); }
    finally { setLoadingC(false); }
  }

  function pickProvince(code: string) {
    setProvince(code); setQ(""); setCat("Tümü");
    setActive(null); setRoute(null); drawRoute(null);
    const visible = code ? spots.filter((p) => p.plate === code) : (dataSaver ? [] : spots);
    setPins(visible);
    const m = map.current; if (!m || !visible.length) return;
    const b = new maplibregl.LngLatBounds();
    visible.forEach((p) => b.extend([p.lng, p.lat]));
    m.fitBounds(b, { padding: 80, maxZoom: 11, pitch: 30 });
  }

  function stepProvince(offset: number) {
    const index = TURKEY_PROVINCES.findIndex((p) => p.code === province);
    const next = TURKEY_PROVINCES[index + offset];
    if (next) pickProvince(next.code);
  }

  function drawRoute(r: Route | null) {
    const m = map.current; if (!m) return;
    const data: any = { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: r?.coords ?? [] } };
    const src = m.getSource("route") as maplibregl.GeoJSONSource | undefined;
    if (src) src.setData(data);
    else {
      m.addSource("route", { type: "geojson", data });
      m.addLayer({ id: "route-casing", type: "line", source: "route", paint: { "line-color": "#ffffff", "line-width": 9, "line-opacity": 0.9 }, layout: { "line-cap": "round", "line-join": "round" } });
      m.addLayer({ id: "route-line", type: "line", source: "route", paint: { "line-color": "#c2410c", "line-width": 5 }, layout: { "line-cap": "round", "line-join": "round" } });
    }
    if (m.getLayer("route-line")) m.setPaintProperty("route-line", "line-dasharray", r?.flight ? [2, 2] : [1, 0]);
    if (r?.coords.length) {
      const b = new maplibregl.LngLatBounds();
      r.coords.forEach((c) => b.extend(c));
      m.fitBounds(b, { padding: { top: 80, bottom: 320, left: 380, right: 80 }, pitch: 0, bearing: 0, maxZoom: 15 });
    }
  }

  function getMe(): Promise<[number, number]> {
    if (me) return Promise.resolve(me);
    return new Promise((res, rej) => navigator.geolocation.getCurrentPosition(
      (p) => { const c: [number, number] = [p.coords.longitude, p.coords.latitude]; setMe(c); showUser(c[0], c[1]); res(c); },
      () => rej(new Error("Yol çizmek için konum izni gerekli.")), { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }));
  }

  async function routeTo(p: AnyPlace, md: Mode = mode) {
    setGeoErr(null); setRouting(true); setShowSteps(false);
    try {
      const from = await getMe();
      const r = await fetchRoute(from, [p.lng, p.lat], md);
      setRoute(r); drawRoute(r);
    } catch (e: any) { setGeoErr(e.message); }
    finally { setRouting(false); }
  }
  function clearRoute() { setRoute(null); drawRoute(null); }

  function go(p: AnyPlace, zoom = 15.5) {
    setActive(p); setRoute(null); drawRoute(null);
    map.current?.flyTo({ center: [p.lng, p.lat], zoom, pitch: 60, bearing: -20, speed: 1.2 });
    if (window.innerWidth < 768) setOpen(false);
  }
  function reset() {
    setActive(null);
    if (province) pickProvince("");
    map.current?.fitBounds(TR_BOUNDS, { padding: { top: 60, bottom: 60, left: window.innerWidth >= 768 ? 380 : 20, right: 40 }, pitch: 20, bearing: 0 });
  }

  function showUser(lng: number, lat: number) {
    if (!map.current) return;
    if (userDot.current) {
      userDot.current.setLngLat([lng, lat]);
    } else {
      const el = document.createElement("div");
      el.className = "user-dot";
      el.title = "Konumunuz";
      userDot.current = new maplibregl.Marker({ element: el }).setLngLat([lng, lat]).addTo(map.current);
    }
  }

  function whereAmI() {
    setGeoErr(null);
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeoErr("Tarayıcın konum servisi sunmuyor.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { longitude: lng, latitude: lat, accuracy } = pos.coords;
        setLocating(false);
        showUser(lng, lat); setMe([lng, lat]);
        go(
          {
            name: "Konumum", country: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
            category: "Konum", lng, lat,
            note: `Yaklaşık ${Math.round(accuracy)} metre doğrulukla buradasın.`,
          },
          14,
        );
      },
      (err) => {
        setLocating(false);
        setGeoErr(
          err.code === err.PERMISSION_DENIED
            ? "Konum izni verilmedi. Adres çubuğundaki konum iznini açıp tekrar dene."
            : err.code === err.TIMEOUT
              ? "Konum alınamadı, zaman aşımına uğradı. Tekrar dene."
              : "Konum alınamadı. Cihazının konum servisini aç ve tekrar dene.",
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  }

  const base: AnyPlace[] = spots.filter((p) => {
    if (!dataSaver) return true;
    // Veri Tasarrufu modu açıkken: il seçiliyse sadece o il, seçili değilse sadece o ilin yerlerini göstermek için kısıtla
    return province ? p.plate === province : false;
  });
  const provinceIndex = TURKEY_PROVINCES.findIndex((p) => p.code === province);
  const [tierF, setTierF] = useState<Tier | 0>(0);
  const list = base.filter((p) => !tierF || tierOf(p) === tierF).filter((p) => (country !== "TR" || !province || p.plate === province) &&
    (cat === "Tümü" || p.category === cat) &&
    (p.name + p.country).toLocaleLowerCase("tr").includes(q.toLocaleLowerCase("tr")))
    .map((p, i) => ({ p, i, t: tierOf(p) })).sort((a, b) => (province ? 0 : a.t - b.t) || (Number(a.p.plate ?? 0) - Number(b.p.plate ?? 0)) || a.t - b.t || a.i - b.i).map((x) => x.p);

  return (
    <div className="relative h-screen w-full overflow-hidden bg-background">
      <div aria-hidden className={`pointer-events-none absolute inset-0 z-50 flex flex-col items-center justify-center bg-background/55 backdrop-blur-[2px] transition-opacity duration-1000 ${intro ? "opacity-100" : "opacity-0"}`}>
        <div className="intro-rise rounded-3xl border border-white/10 bg-background/85 px-10 py-8 text-center shadow-2xl backdrop-blur-xl">
          <p className="text-xs font-semibold uppercase tracking-[0.5em] text-primary">Türkiye</p>
          <h1 className="mt-2 text-4xl font-black tracking-tight text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.8)] md:text-6xl">81 il · 3.000+ yer</h1>
          <div className="intro-line mx-auto mt-4 h-0.5 bg-primary" />
        </div>
      </div>
      <div ref={box} className="h-full w-full" style={{ position: "absolute", inset: 0 }} />
      {(
        <div className="panel absolute bottom-8 right-14 z-10 space-y-1 p-2 text-xs">
          {([1, 2, 3] as Tier[]).map((tt) => (
            <button key={tt} onClick={() => setTierF(tierF === tt ? 0 : tt)} className={`flex w-full items-center gap-2 rounded px-2 py-1 hover:bg-accent ${tierF === tt ? "bg-accent" : ""}`}>
              <span className="h-3 w-3 rounded-full" style={{ background: TIER_INFO[tt].color }} />{t(TIER_KEY[tt])}
            </button>
          ))}
        </div>
      )}
      <div className="panel absolute left-1/2 top-4 z-20 hidden -translate-x-1/2 items-center gap-2 px-4 py-2 text-sm md:flex">
        <span className="tr-flag" aria-hidden />
        <span className="font-semibold text-foreground">{province ? `${province} · ${TURKEY_PROVINCES[provinceIndex]?.name}` : t("allProvinces")}</span>
        <span className="text-muted-foreground">· {list.length} {t("place")}</span>
      </div>
      <div className="absolute right-4 top-4 z-40 flex items-center gap-1.5">
        <button onClick={toggleTheme} aria-label={t("theme")} title={t("theme")} className="panel px-2.5 py-1.5 text-xs font-medium hover:bg-accent">
          {theme === "dark" ? "☀️ " + t("light") : "🌙 " + t("dark")}
        </button>
        <button onClick={toggleDataSaver} aria-label={t("dataSaver")} title={t("dataSaverDesc")} className={`panel px-2.5 py-1.5 text-xs font-medium ${dataSaver ? "border-primary bg-primary/10 text-primary" : "hover:bg-accent"}`}>
          ⚡ {t("dataSaver")} {dataSaver ? "ON" : "OFF"}
        </button>
        <button onClick={() => setTripOpen(!tripOpen)} className="panel px-3 py-1.5 text-xs font-medium">🗺️ {t("trip")} · {trip.length}</button>
        <div className="panel flex p-0.5" role="group" aria-label="Language">
          {LANGS.map((l) => (
            <button key={l.code} onClick={() => setLang(l.code)} aria-pressed={lang === l.code}
              className={`rounded px-2 py-1 text-xs font-semibold ${lang === l.code ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent"}`}>{l.label}</button>
          ))}
        </div>
      </div>
      {tripOpen && (() => {
        const { legs, total } = tripLegs(trip);
        return (
          <div className="panel absolute right-4 top-16 z-30 flex max-h-[60vh] w-[min(320px,calc(100%-2rem))] flex-col p-4">
            <div className="font-display text-lg text-foreground">{t("trip")}</div>
            {trip.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">{t("tripEmpty")}</p> : (
              <>
                <ol className="mt-2 flex-1 space-y-1 overflow-y-auto text-sm">
                  {trip.map((p, i) => (
                    <li key={pid(p)}>
                      {i > 0 && <div className="pl-7 text-[11px] text-muted-foreground">↓ {fmtDist((legs[i - 1] ?? 0) * 1000)} · {t("straight")}</div>}
                      <div className="flex items-center gap-1">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground">{i + 1}</span>
                        <button onClick={() => go(p)} className="min-w-0 flex-1 truncate text-left text-foreground hover:underline">{p.name}</button>
                        <button aria-label={t("up")} title={t("up")} disabled={i === 0} onClick={() => setTrip((l) => moveItem(l, i, i - 1))} className="rounded px-1 hover:bg-accent disabled:opacity-30">↑</button>
                        <button aria-label={t("down")} title={t("down")} disabled={i === trip.length - 1} onClick={() => setTrip((l) => moveItem(l, i, i + 1))} className="rounded px-1 hover:bg-accent disabled:opacity-30">↓</button>
                        <button aria-label={t("remove")} title={t("remove")} onClick={() => setTrip((l) => l.filter((_, j) => j !== i))} className="rounded px-1 text-destructive hover:bg-accent">✕</button>
                      </div>
                    </li>
                  ))}
                </ol>
                <div className="mt-3 flex items-center justify-between border-t border-border pt-2 text-sm">
                  <span className="text-muted-foreground">{t("total")} · {trip.length} {t("stops")}</span>
                  <span className="font-semibold text-foreground">{fmtDist(total * 1000)}</span>
                </div>
                <button onClick={() => setTrip([])} className="mt-2 text-xs text-muted-foreground underline">{t("clearTrip")}</button>
              </>
            )}
          </div>
        );
      })()}
      <button onClick={() => setOpen(!open)} className="panel absolute left-4 top-4 z-20 px-4 py-2 font-display text-sm md:hidden">
        {open ? t("showMap") : t("places")}
      </button>
      <aside className={`panel absolute left-4 top-16 bottom-4 z-10 flex w-[min(340px,calc(100%-2rem))] flex-col md:top-4 ${open ? "" : "hidden md:flex"}`}>
        <div className="border-b border-border p-5">
          <h1 className="font-display text-2xl text-foreground">Türkiye Keşfi</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            {([1, 2, 3] as Tier[]).map((tt) => (
              <div key={tt} className="rounded-md border border-border bg-secondary/40 px-1 py-1.5">
                <div className="text-base font-semibold text-foreground">{list.filter((p) => tierOf(p) === tt).length}</div>
                <div className="flex items-center justify-center gap-1 text-[10px] text-muted-foreground"><span className="h-2 w-2 rounded-full" style={{ background: TIER_INFO[tt].color }} />{t(TIER_KEY[tt])}</div>
              </div>
            ))}
          </div>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchPlace")}
            className="mt-4 w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring" />
          {country === "TR" && !loadingC && (
            <div className="mt-3 rounded-md border border-border bg-secondary/50 p-2">
              <label htmlFor="turkey-province" className="text-xs font-medium text-muted-foreground">{t("provinceLabel")}</label>
              <select id="turkey-province" value={province} onChange={(e) => pickProvince(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                <option value="">{t("allProvinces")} · {spots.length} {t("place")}</option>
                {TURKEY_PROVINCES.map((p) => (
                  <option key={p.code} value={p.code}>{p.code} {p.name} · {spots.filter((s) => s.plate === p.code).length} {t("place")}</option>
                ))}
              </select>
              <div className="mt-2 flex gap-2">
                <button onClick={() => stepProvince(-1)} disabled={provinceIndex <= 0}
                  className="flex-1 rounded-md border border-border bg-background px-2 py-1.5 text-xs hover:bg-accent disabled:opacity-40">{t("prevProv")}</button>
                <button onClick={() => stepProvince(1)} disabled={provinceIndex < 0 || provinceIndex === 80}
                  className="flex-1 rounded-md border border-border bg-background px-2 py-1.5 text-xs hover:bg-accent disabled:opacity-40">{t("nextProv")}</button>
              </div>
            </div>
          )}
          {loadingC && <p className="mt-2 text-xs text-muted-foreground">{t("loading")}</p>}
          {cErr && <p className="mt-2 text-xs text-destructive">{cErr}</p>}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {CATS.map((c) => (
              <button key={c} onClick={() => setCat(c)}
                className={`rounded-full px-3 py-1 text-xs transition ${cat === c ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground hover:bg-accent"}`}>{t(`cat.${c}` as Key)}</button>
            ))}
          </div>
        </div>
        <ul className="flex-1 overflow-y-auto p-2">
          {list.slice(0, visibleCount).map((p) => (
            <li key={p.id ?? p.name}>
              <button onClick={() => go(p)}
                className={`w-full rounded-md px-3 py-2.5 text-left transition hover:bg-accent ${active?.name === p.name ? "bg-accent" : ""}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-medium text-foreground"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: TIER_INFO[tierOf(p)].color }} title={t(TIER_KEY[tierOf(p)])} />{p.name}</span>
                  <span className="text-[10px] uppercase tracking-wider text-primary">{t(`cat.${p.category}` as Key) ?? p.category}</span>
                </div>
                <div className="text-xs text-muted-foreground">{p.country}</div>
              </button>
            </li>
          ))}
          {list.length === 0 && <li className="p-4 text-sm text-muted-foreground">{t("none")}</li>}
          {list.length > visibleCount && (
            <li className="p-2">
              <button onClick={() => setVisibleCount((count) => count + 60)}
                className="w-full rounded-md border border-border bg-secondary px-3 py-2 text-sm text-secondary-foreground hover:bg-accent">
                {t("more")} · {list.length - visibleCount} {t("left")}
              </button>
            </li>
          )}
        </ul>
        <div className="border-t border-border p-3">
          <button onClick={() => setCustomPinMode(!customPinMode)}
            className={`mb-2 flex w-full items-center justify-center gap-2 rounded-md border border-border px-4 py-2 text-sm font-medium transition ${customPinMode ? "border-primary bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground hover:bg-accent"}`}>
            <span>{customPinMode ? "📍 Haritada bir yere tıkla…" : t("customPin")}</span>
          </button>
          {customPinMode && <p className="mb-2 text-center text-xs text-primary">{t("customPinPrompt")}</p>}
          <button onClick={whereAmI} disabled={locating}
            className="mb-2 flex w-full items-center justify-center gap-2 rounded-md border border-border bg-secondary px-4 py-2 text-sm font-medium text-secondary-foreground transition hover:bg-accent disabled:opacity-60">
            <span aria-hidden>📍</span>
            {locating ? t("locating") : t("myLoc")}
          </button>
          {geoErr && <p className="mb-2 text-xs text-destructive">{geoErr}</p>}
          <button onClick={reset} className="w-full rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">{t("backWorld")}</button>
        </div>
      </aside>
      {active && (
        <div className="panel absolute bottom-4 left-1/2 z-10 w-[min(420px,calc(100%-2rem))] -translate-x-1/2 p-4 md:left-auto md:right-16 md:translate-x-0">
          <div className="text-xs uppercase tracking-wider text-primary">{active.category} · {active.country}</div>
          <div className="font-display text-xl text-foreground">{active.name}</div>
          <div className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-xs"><span className="h-2 w-2 rounded-full" style={{ background: TIER_INFO[tierOf(active)].color }} />{t(TIER_KEY[tierOf(active)])}</div>
          {active.note && <p className="mt-1 text-sm text-muted-foreground">{active.note}</p>}
          {active.wiki && (
            <a className="mt-1 inline-block text-xs text-primary underline" target="_blank" rel="noreferrer"
              href={`https://${active.wiki.split(":")[0]}.wikipedia.org/wiki/${encodeURIComponent(active.wiki.split(":").slice(1).join(":"))}`}>{t("wiki")}</a>
          )}
          {active.category !== "Konum" && (
            <div className="mt-2 flex gap-1.5">
              <button onClick={() => toggleVisited(active)}
                className={`flex-1 rounded-md border px-3 py-1.5 text-xs font-medium transition ${visitedSet.has(pid(active)) ? "border-green-600 bg-green-500/20 text-green-400" : "border-border bg-secondary hover:bg-accent"}`}>
                {visitedSet.has(pid(active)) ? "✓ Gidildi (İşaretlendi)" : t("visited")}
              </button>
              <button onClick={() => toggleTrip(active)} className="flex-1 rounded-md border border-primary px-3 py-1.5 text-xs font-medium text-primary hover:bg-accent">
                {trip.some((x) => pid(x) === pid(active)) ? t("inTrip") : t("addTrip")}
              </button>
            </div>
          )}
          {active.category === "Özel" && (
            <button onClick={() => { setMe([active.lng, active.lat]); showUser(active.lng, active.lat); }} className="mt-2 w-full rounded-md border border-accent bg-accent/30 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent">
              🎯 Bu konumu rota başlangıcı (konumum) yap
            </button>
          )}
          {active.category !== "Konum" && (
            <div className="mt-3">
              <div className="flex gap-1.5">
                {(Object.keys(SPEED) as Mode[]).map((md) => (
                  <button key={md} onClick={() => { setMode(md); if (route) routeTo(active, md); }}
                    className={`flex-1 rounded-md px-2 py-1 text-xs ${mode === md ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground hover:bg-accent"}`}>{t(SPEED[md])}</button>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <button onClick={() => routeTo(active)} disabled={routing}
                  className="flex-1 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60">
                  {routing ? t("routing") : t("routeMe")}
                </button>
                {route && <button onClick={clearRoute} className="rounded-md border border-border px-3 text-sm">{t("clear")}</button>}
              </div>
              {geoErr && <p className="mt-2 text-xs text-destructive">{geoErr}</p>}
            </div>
          )}
          {route && me && (() => {
            const straight = haversine(me, [active.lng, active.lat]);
            const br = bearing(me, [active.lng, active.lat]);
            const arrive = new Date(Date.now() + route.min * 60000).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
            const rows: [string, string][] = route.flight ? [
              ["Yol tipi", "Karayolu bulunamadı — uçuş tahmini"],
              ["Kuş uçuşu mesafe", `${straight.toFixed(0)} km`],
              ["Tahmini uçuş süresi", fmtDur(route.min) + " (iniş/kalkış dahil)"],
              ["Yön", `${br.dir} (${br.deg}°)`],
              ["Tahmini CO₂", `${Math.round(straight * 0.15)} kg / kişi`],
            ] : [
              ["Yol mesafesi", `${route.km.toFixed(1)} km`],
              ["Kuş uçuşu", `${straight.toFixed(1)} km`],
              ["Tahmini süre", fmtDur(route.min)],
              ["Varış saati (şimdi çıkarsan)", arrive],
              ["Ortalama hız", `${(route.km / (route.min / 60 || 1)).toFixed(0)} km/s`],
              ["Yön", `${br.dir} (${br.deg}°)`],
              ["Adım sayısı", `${route.steps.length} manevra`],
              ...(mode === "car" ? [["Tahmini yakıt", `${(route.km * 0.07).toFixed(1)} L (7 L/100 km)`], ["Tahmini CO₂", `${(route.km * 0.17).toFixed(1)} kg`]] as [string, string][] : []),
              ...(mode === "foot" ? [["Yaklaşık adım", `${Math.round(route.km * 1350).toLocaleString("tr-TR")} adım`], ["Yakılan kalori", `~${Math.round(route.km * 55)} kcal`]] as [string, string][] : []),
              ...(mode === "bike" ? [["Yakılan kalori", `~${Math.round(route.km * 30)} kcal`]] as [string, string][] : []),
            ];
            return (
              <div className="mt-3 rounded-md border border-border bg-background/60 p-3">
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  {rows.map(([k, v]) => (<><dt key={k} className="text-muted-foreground">{k}</dt><dd className="text-right font-medium text-foreground">{v}</dd></>))}
                </dl>
                {route.steps.length > 0 && (
                  <>
                    <button onClick={() => setShowSteps(!showSteps)} className="mt-2 text-xs text-primary underline">
                      {showSteps ? "Adımları gizle" : "Adım adım yol tarifini göster"}
                    </button>
                    {showSteps && (
                      <ol className="mt-2 max-h-48 list-decimal space-y-1 overflow-y-auto pl-5 text-xs text-foreground">
                        {route.steps.map((s, i) => <li key={i}>{s.text} <span className="text-muted-foreground">· {fmtDist(s.dist)}</span></li>)}
                      </ol>
                    )}
                  </>
                )}
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
