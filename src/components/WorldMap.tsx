import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "maplibre-gl/dist/maplibre-gl.css";
import { type Place } from "@/lib/places";
import { fetchCountrySpots, fetchRoute, haversine, bearing, fmtDur, fmtDist, type Mode, type Route } from "@/lib/geo";
import { TURKEY_PLACES, TURKEY_PROVINCES } from "@/lib/turkey-places";
import { TIER_INFO, tierOf, type Tier } from "@/lib/tier";
import { PIN_LAYER } from "@/lib/pin-layer";
import { LANGS, makeT, type Lang, type Key } from "@/lib/i18n";
import { tripLegs, moveItem } from "@/lib/trip";
import Intro from "@/components/Intro";
import PlacePhoto from "@/components/PlacePhoto";
import { applyBorders, applySatellite, applyTerrain } from "@/lib/map-extras";
import { fold } from "@/lib/search";
import { restoreTrip, restoreVisited } from "@/lib/saved";

type AnyPlace = Place & { id?: string; wiki?: string; province?: string; plate?: string };
const SPEED: Record<Mode, Key> = { car: "car", bike: "bike", foot: "foot" };
const TIER_KEY: Record<Tier, Key> = { 1: "tier1", 2: "tier2", 3: "tier3" };
const pid = (p: AnyPlace) => p.id ?? p.name;

maplibregl.setWorkerUrl(workerUrl);
const CATS = ["Tümü", "Tarih", "Müze", "Doğa", "Sahil", "Şehir", "Kültür", "Gezi"];
// Uçuşun başladığı yer: dünya görünümü.
const START = { center: [10, 25] as [number, number], zoom: 1.3 };
const TR_BOUNDS: [[number, number], [number, number]] = [[25.6, 35.8], [44.8, 42.1]];

const STYLES = {
  light: "https://tiles.openfreemap.org/styles/liberty",
  dark: "https://tiles.openfreemap.org/styles/dark",
};
type Theme = keyof typeof STYLES;
type GeoErr = "errNoGeo" | "errDenied" | "errTimeout" | "errPos";

// Depolama kapalıysa (gizli sekme vb.) veya veri bozuksa uygulama çökmesin.
function load(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function save(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch {}
}
function loadList(key: string): any[] {
  try { const v = JSON.parse(load(key) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}
// Dar ekranda büyük kenar boşluğu haritaya sığmaz ve fitBounds çalışmaz.
function mapPadding(bottom = 60) {
  const wide = window.innerWidth >= 768;
  return { top: 70, bottom: wide ? bottom : 60, left: wide ? 380 : 20, right: wide ? 60 : 20 };
}
function geoErrKey(err: GeolocationPositionError): GeoErr {
  return err.code === err.PERMISSION_DENIED ? "errDenied" : err.code === err.TIMEOUT ? "errTimeout" : "errPos";
}
function lineData(coords: [number, number][]): any {
  return { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: coords } };
}

function toFC(list: AnyPlace[]): any {
  return { type: "FeatureCollection", features: list.map((p, i) => ({ type: "Feature", properties: { i, t: tierOf(p) }, geometry: { type: "Point", coordinates: [p.lng, p.lat] } })) };
}

export default function WorldMap() {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const userDot = useRef<maplibregl.Marker | null>(null);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("Tümü");
  const [tierF, setTierF] = useState<Tier | 0>(0);
  const [active, setActive] = useState<AnyPlace | null>(null);
  const [province, setProvince] = useState("");
  const [spots, setSpots] = useState<AnyPlace[]>([]);
  const [loadingC, setLoadingC] = useState(true);
  const [cErr, setCErr] = useState(false);
  const [me, setMe] = useState<[number, number] | null>(null);
  const [mode, setMode] = useState<Mode>("car");
  const [route, setRoute] = useState<Route | null>(null);
  const [routing, setRouting] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const [open, setOpen] = useState(true);
  const [locating, setLocating] = useState(false);
  const [geoErr, setGeoErr] = useState<GeoErr | null>(null);
  const [visibleCount, setVisibleCount] = useState(60);
  const [customPinMode, setCustomPinMode] = useState(false);
  const [tripOpen, setTripOpen] = useState(false);
  // Site her açılışta aydınlık başlar; karanlık tema yalnızca o ziyaret için geçerlidir.
  const [theme, setTheme] = useState<Theme>("light");
  // Kayıtlı tercihler ilk çizimden önce okunur (bileşen yalnızca tarayıcıda yüklenir).
  const [lang, setLangS] = useState<Lang>(() => (load("lang") === "en" ? "en" : "tr"));
  const [dataSaver, setDataSaver] = useState(() => load("dataSaver") === "true");
  const [customPins, setCustomPins] = useState<AnyPlace[]>(() =>
    loadList("custom_pins").map((p, i) => ({ ...p, id: p.id ?? `custom-${i}` })));
  const [visitedSet, setVisitedSet] = useState<Set<string>>(() => new Set(restoreVisited(loadList("visited_places"), customPins)));
  const [trip, setTrip] = useState<AnyPlace[]>(() => restoreTrip<AnyPlace>(loadList("trip_places"), [...TURKEY_PLACES, ...customPins]));
  // Ağır görünümler her açılışta kapalı başlar.
  const [terrain, setTerrain] = useState(false);
  const [satellite, setSatellite] = useState(false);
  const [borders, setBorders] = useState(() => load("borders") !== "false");
  const t = makeT(lang);
  const en = lang === "en";

  // Harita olayları bir kez bağlandığı için güncel değerlere ref üzerinden erişirler.
  const pinData = useRef<AnyPlace[]>([]);
  const routeRef = useRef<Route | null>(null);
  const tripRef = useRef<AnyPlace[]>([]);
  const routeRequest = useRef(0);
  // Açılış uçuşu, hem harita yüklenince hem de açılış ekranı kapanırken başlar.
  const flight = useRef({ loaded: false, introDone: false });
  const extras = useRef({ terrain, satellite, borders, dark: theme === "dark" });
  extras.current = { terrain, satellite, borders, dark: theme === "dark" };
  const styleReady = useRef(false);
  const onMapClick = useRef<(e: maplibregl.MapMouseEvent) => void>(() => {});

  const counts = useMemo(() => {
    const c = new Map<string, number>();
    spots.forEach((p) => c.set(p.plate ?? "", (c.get(p.plate ?? "") ?? 0) + 1));
    return c;
  }, [spots]);

  const haystacks = useMemo(() => spots.map((p) => fold(p.name + " " + p.country)), [spots]);

  const list = useMemo(() => {
    const query = fold(q.trim());
    return spots
      .map((p, i) => ({ p, i, t: tierOf(p) }))
      .filter(({ p, i, t: tier }) =>
        (!dataSaver || !!province || tier === 1) &&
        (!province || p.plate === province) &&
        (!tierF || tier === tierF) &&
        (cat === "Tümü" || p.category === cat) &&
        haystacks[i]!.includes(query))
      .sort((a, b) => (province ? 0 : a.t - b.t) || Number(a.p.plate ?? 0) - Number(b.p.plate ?? 0) || a.t - b.t || a.i - b.i)
      .map((x) => x.p);
  }, [spots, haystacks, q, cat, tierF, province, dataSaver]);

  // Haritadaki noktalar her zaman listeyle aynıdır (arama, kategori, derece ve il filtreleri dahil).
  useEffect(() => {
    pinData.current = [...list, ...customPins];
    (map.current?.getSource("pins") as maplibregl.GeoJSONSource | undefined)?.setData(toFC(pinData.current));
  }, [list, customPins]);

  useEffect(() => { setVisibleCount(60); }, [q, cat, tierF, province]);

  useEffect(() => {
    tripRef.current = trip;
    save("trip_places", JSON.stringify(trip.map(pid)));
    (map.current?.getSource("trip") as maplibregl.GeoJSONSource | undefined)?.setData(lineData(trip.map((p) => [p.lng, p.lat])));
  }, [trip]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  function toggleTerrain() {
    setTerrain(!terrain);
    if (map.current && styleReady.current) applyTerrain(map.current, !terrain);
  }
  function toggleBorders() {
    setBorders(!borders);
    save("borders", String(!borders));
    if (map.current && styleReady.current) applyBorders(map.current, !borders, theme === "dark" || satellite);
  }
  function toggleSatellite() {
    setSatellite(!satellite);
    const m = map.current;
    if (!m || !styleReady.current) return;
    applySatellite(m, !satellite);
    // Uydu üzerinde koyu sınır çizgisi görünmez.
    applyBorders(m, borders, theme === "dark" || !satellite);
  }
  function toggleTheme() {
    styleReady.current = false;
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    map.current?.setStyle(STYLES[next]);
  }
  function toggleDataSaver() {
    setDataSaver(!dataSaver);
    save("dataSaver", String(!dataSaver));
  }
  function setLang(l: Lang) { setLangS(l); save("lang", l); }

  function toggleVisited(p: AnyPlace) {
    const next = new Set(visitedSet);
    if (!next.delete(pid(p))) next.add(pid(p));
    setVisitedSet(next);
    save("visited_places", JSON.stringify([...next]));
  }
  function updateCustomPins(next: AnyPlace[]) {
    setCustomPins(next);
    save("custom_pins", JSON.stringify(next));
  }
  function addCustomPin(lng: number, lat: number) {
    const p: AnyPlace = {
      id: `custom-${Date.now()}`, name: `${t("customName")} #${customPins.length + 1}`,
      country: `${lat.toFixed(4)}, ${lng.toFixed(4)}`, category: "Özel", lng, lat, note: "",
    };
    updateCustomPins([...customPins, p]);
    setCustomPinMode(false);
    go(p, 14);
  }
  function deleteCustomPin(p: AnyPlace) {
    updateCustomPins(customPins.filter((x) => pid(x) !== pid(p)));
    setTrip((l) => l.filter((x) => pid(x) !== pid(p)));
    setActive(null); clearRoute();
  }
  function toggleTrip(p: AnyPlace) {
    setTrip((l) => l.some((x) => pid(x) === pid(p)) ? l.filter((x) => pid(x) !== pid(p)) : [...l, p]);
    setTripOpen(true);
  }

  function flyToTurkey() {
    if (!flight.current.loaded || !flight.current.introDone) return;
    map.current?.fitBounds(TR_BOUNDS, { padding: mapPadding(), pitch: 20, duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 3500, essential: true });
  }

  onMapClick.current = (e) => {
    if (customPinMode) { addCustomPin(e.lngLat.lng, e.lngLat.lat); return; }
    const m = map.current;
    if (!m?.getLayer("pins")) return;
    const i = m.queryRenderedFeatures(e.point, { layers: ["pins"] })[0]?.properties?.["i"];
    const p = i == null ? undefined : pinData.current[i];
    if (p) go(p);
  };

  useEffect(() => {
    if (!box.current) return;
    const m = new maplibregl.Map({
      container: box.current,
      style: STYLES[theme],
      center: START.center, zoom: START.zoom, maxPitch: 75,
      fadeDuration: 0, pixelRatio: Math.min(window.devicePixelRatio, 1.5), attributionControl: { compact: true, customAttribution: 'Yer verisi: <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">GeoNames</a> (CC BY 4.0)' },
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

    // Tema değişince stil baştan yüklenir; kendi katmanlarımız burada yeniden eklenir.
    const setupLayers = () => {
      if (!m.getSource("pins")) {
        m.addSource("pins", { type: "geojson", data: toFC(pinData.current) });
        m.addLayer(PIN_LAYER);
      }
      const layout = { "line-cap": "round" as const, "line-join": "round" as const };
      if (!m.getSource("route")) {
        m.addSource("route", { type: "geojson", data: lineData(routeRef.current?.coords ?? []) });
        m.addLayer({ id: "route-casing", type: "line", source: "route", paint: { "line-color": "#ffffff", "line-width": 9, "line-opacity": 0.9 }, layout }, "pins");
        m.addLayer({ id: "route-line", type: "line", source: "route", paint: { "line-color": "#c2410c", "line-width": 5 }, layout }, "pins");
        if (routeRef.current?.flight) m.setPaintProperty("route-line", "line-dasharray", [2, 2]);
      }
      if (!m.getSource("trip")) {
        m.addSource("trip", { type: "geojson", data: lineData(tripRef.current.map((p) => [p.lng, p.lat])) });
        m.addLayer({ id: "trip-line", type: "line", source: "trip", paint: { "line-color": "#7c3aed", "line-width": 4, "line-dasharray": [2, 1.5] }, layout }, "pins");
      }
    };

    m.on("style.load", () => {
      m.setProjection({ type: "globe" });
      setupLayers();
      styleReady.current = true;
      applySatellite(m, extras.current.satellite);
      applyBorders(m, extras.current.borders, extras.current.dark || extras.current.satellite);
      applyTerrain(m, extras.current.terrain);
    });
    m.on("click", (e) => onMapClick.current(e));
    m.on("mouseenter", "pins", () => { m.getCanvas().style.cursor = "pointer"; });
    m.on("mouseleave", "pins", () => { m.getCanvas().style.cursor = ""; });
    m.once("load", () => { flight.current.loaded = true; flyToTurkey(); });
    const onResize = () => m.resize();
    window.addEventListener("resize", onResize);

    fetchCountrySpots("TR")
      .then(setSpots)
      .catch(() => setCErr(true))
      .finally(() => setLoadingC(false));

    return () => { window.removeEventListener("resize", onResize); m.remove(); map.current = null; };
  }, []);

  function pickProvince(code: string) {
    setProvince(code); setQ(""); setCat("Tümü"); setTierF(0);
    setActive(null); clearRoute();
    const visible = code ? spots.filter((p) => p.plate === code) : [];
    const m = map.current; if (!m) return;
    if (!visible.length) { m.fitBounds(TR_BOUNDS, { padding: mapPadding(), pitch: 20, bearing: 0 }); return; }
    const b = new maplibregl.LngLatBounds();
    visible.forEach((p) => b.extend([p.lng, p.lat]));
    m.fitBounds(b, { padding: mapPadding(), maxZoom: 11, pitch: 30 });
  }

  function stepProvince(offset: number) {
    const index = TURKEY_PROVINCES.findIndex((p) => p.code === province);
    const next = TURKEY_PROVINCES[index + offset];
    if (next) pickProvince(next.code);
  }

  function drawRoute(r: Route | null) {
    routeRef.current = r;
    const m = map.current; if (!m) return;
    (m.getSource("route") as maplibregl.GeoJSONSource | undefined)?.setData(lineData(r?.coords ?? []));
    if (m.getLayer("route-line")) m.setPaintProperty("route-line", "line-dasharray", r?.flight ? [2, 2] : [1, 0]);
    if (r?.coords.length) {
      const b = new maplibregl.LngLatBounds();
      r.coords.forEach((c) => b.extend(c));
      m.fitBounds(b, { padding: mapPadding(320), pitch: 0, bearing: 0, maxZoom: 15 });
    }
  }

  function getMe(): Promise<[number, number]> {
    if (me) return Promise.resolve(me);
    return new Promise((res, rej) => {
      if (!("geolocation" in navigator)) return rej("errNoGeo");
      navigator.geolocation.getCurrentPosition(
        (p) => { const c: [number, number] = [p.coords.longitude, p.coords.latitude]; setMe(c); showUser(c[0], c[1]); res(c); },
        (err) => rej(geoErrKey(err)), { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
    });
  }

  async function routeTo(p: AnyPlace, md: Mode = mode) {
    const request = ++routeRequest.current;
    setGeoErr(null); setRouting(true); setShowSteps(false);
    try {
      const from = await getMe();
      const r = await fetchRoute(from, [p.lng, p.lat], md);
      // Bu sırada başka bir yer seçildiyse eski rota çizilmesin.
      if (request !== routeRequest.current) return;
      setRoute(r); drawRoute(r);
    } catch (e) {
      if (request === routeRequest.current) setGeoErr(e as GeoErr);
    } finally {
      if (request === routeRequest.current) setRouting(false);
    }
  }
  function clearRoute() { routeRequest.current++; setRouting(false); setRoute(null); drawRoute(null); }

  function go(p: AnyPlace, zoom = 15.5) {
    setActive(p); clearRoute(); setGeoErr(null);
    map.current?.flyTo({ center: [p.lng, p.lat], zoom, pitch: 60, bearing: -20, speed: 1.2 });
    if (window.innerWidth < 768) setOpen(false);
  }
  function reset() {
    pickProvince("");
  }

  function showUser(lng: number, lat: number) {
    if (!map.current) return;
    if (userDot.current) {
      userDot.current.setLngLat([lng, lat]);
    } else {
      const el = document.createElement("div");
      el.className = "user-dot";
      el.title = t("myPlace");
      userDot.current = new maplibregl.Marker({ element: el }).setLngLat([lng, lat]).addTo(map.current);
    }
  }

  function whereAmI() {
    setGeoErr(null);
    if (!("geolocation" in navigator)) { setGeoErr("errNoGeo"); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { longitude: lng, latitude: lat, accuracy } = pos.coords;
        setLocating(false);
        showUser(lng, lat); setMe([lng, lat]);
        go({
          name: t("myPlace"), country: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
          category: "Konum", lng, lat, note: `${t("accuracy")} ${Math.round(accuracy)}`,
        }, 14);
      },
      (err) => { setLocating(false); setGeoErr(geoErrKey(err)); },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  }

  const provinceIndex = TURKEY_PROVINCES.findIndex((p) => p.code === province);

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-background">
      <Intro title={t("heroTitle")} tagline={t("heroTagline")} skip={t("skipIntro")} provinceLabel={t("provinces")} placeLabel={t("place")}
        places={TURKEY_PLACES.length} locale={en ? "en-GB" : "tr-TR"}
        onLeave={() => { flight.current.introDone = true; flyToTurkey(); }} />
      <div ref={box} className="h-full w-full" style={{ position: "absolute", inset: 0 }} />
      {!active && (
        <div className={`panel absolute bottom-8 right-14 z-10 space-y-1 p-2 text-xs ${open ? "hidden md:block" : ""}`}>
          {([1, 2, 3] as Tier[]).map((tt) => (
            <button key={tt} onClick={() => setTierF(tierF === tt ? 0 : tt)} className={`flex w-full items-center gap-2 rounded px-2 py-1 hover:bg-accent ${tierF === tt ? "bg-accent" : ""}`}>
              <span className="h-3 w-3 rounded-full" style={{ background: TIER_INFO[tt].color }} />{t(TIER_KEY[tt])}
            </button>
          ))}
        </div>
      )}
      <div className="panel absolute left-1/2 top-4 z-20 hidden -translate-x-1/2 items-center gap-2 whitespace-nowrap px-4 py-2 text-sm min-[1400px]:flex">
        <span className="tr-flag" aria-hidden />
        <span className="font-semibold text-foreground">{province ? `${province} · ${TURKEY_PROVINCES[provinceIndex]?.name}` : t("allProvinces")}</span>
        <span className="text-muted-foreground">· {list.length} {t("place")}</span>
      </div>
      <div className="absolute right-4 top-4 z-40 flex max-w-[calc(100%-9rem)] flex-wrap items-center justify-end gap-1.5 md:max-w-[calc(100%-400px)]">
        <button onClick={toggleTheme} aria-label={t("theme")} title={t("theme")} className="panel px-2.5 py-1.5 text-xs font-medium hover:bg-accent">
          {theme === "dark" ? "☀️" : "🌙"}<span className="hidden sm:inline"> {theme === "dark" ? t("light") : t("dark")}</span>
        </button>
        <button onClick={toggleDataSaver} aria-label={t("dataSaver")} title={t("dataSaverDesc")} className={`panel px-2.5 py-1.5 text-xs font-medium ${dataSaver ? "border-primary bg-primary/10 text-primary" : "hover:bg-accent"}`}>
          ⚡<span className="hidden sm:inline"> {t("dataSaver")} {dataSaver ? "ON" : "OFF"}</span>
        </button>
        {([[satellite, toggleSatellite, "🛰️", t("satellite")], [terrain, toggleTerrain, "⛰️", t("terrain")], [borders, toggleBorders, "🧭", t("borders")]] as const).map(([on, toggle, icon, label]) => (
          <button key={label} onClick={toggle} aria-pressed={on} aria-label={label} title={label}
            className={`panel px-2.5 py-1.5 text-xs font-medium ${on ? "text-primary" : "opacity-60"}`}>{icon}<span className="hidden xl:inline"> {label}</span></button>
        ))}
        <button onClick={() => setTripOpen(!tripOpen)} className="panel px-3 py-1.5 text-xs font-medium">🗺️<span className="hidden sm:inline"> {t("trip")}</span> · {trip.length}</button>
        <div className="panel flex p-0.5" role="group" aria-label="Language">
          {LANGS.map((l) => (
            <button key={l.code} onClick={() => setLang(l.code)} aria-pressed={lang === l.code}
              className={`rounded px-2 py-1 text-xs font-semibold ${lang === l.code ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent"}`}>{l.label}</button>
          ))}
        </div>
      </div>
      <button onClick={() => setOpen(!open)} className="panel absolute left-4 top-4 z-20 px-4 py-2 font-display text-sm md:hidden">
        {open ? t("showMap") : t("places")}
      </button>
      <aside className={`panel absolute left-4 top-16 bottom-4 z-10 flex w-[min(340px,calc(100%-2rem))] flex-col md:top-4 ${open ? "" : "hidden md:flex"}`}>
        <div className="max-h-[55%] shrink-0 overflow-y-auto border-b border-border p-4">
          <h1 className="font-display text-2xl text-foreground">{t("title")}</h1>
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
          {!loadingC && (
            <div className="mt-3 rounded-md border border-border bg-secondary/50 p-2">
              <label htmlFor="turkey-province" className="text-xs font-medium text-muted-foreground">{t("provinceLabel")}</label>
              <select id="turkey-province" value={province} onChange={(e) => pickProvince(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                <option value="">{t("allProvinces")} · {spots.length} {t("place")}</option>
                {TURKEY_PROVINCES.map((p) => (
                  <option key={p.code} value={p.code}>{p.code} {p.name} · {counts.get(p.code) ?? 0} {t("place")}</option>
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
          {cErr && <p className="mt-2 text-xs text-destructive">{t("errPlaces")}</p>}
          {dataSaver && !province && <p className="mt-2 text-xs text-muted-foreground">{t("saverHint")}</p>}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {CATS.map((c) => (
              <button key={c} onClick={() => setCat(c)}
                className={`rounded-full px-3 py-1 text-xs transition ${cat === c ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground hover:bg-accent"}`}>{t(`cat.${c}` as Key)}</button>
            ))}
          </div>
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto p-2">
          {list.slice(0, visibleCount).map((p) => (
            <li key={p.id ?? p.name}>
              <button onClick={() => go(p)}
                className={`w-full rounded-md px-3 py-2.5 text-left transition hover:bg-accent ${active && pid(active) === pid(p) ? "bg-accent" : ""}`}>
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
            <span>{customPinMode ? t("clickMap") : t("customPin")}</span>
          </button>
          {customPinMode && <p className="mb-2 text-center text-xs text-primary">{t("customPinPrompt")}</p>}
          <button onClick={whereAmI} disabled={locating}
            className="mb-2 flex w-full items-center justify-center gap-2 rounded-md border border-border bg-secondary px-4 py-2 text-sm font-medium text-secondary-foreground transition hover:bg-accent disabled:opacity-60">
            <span aria-hidden>📍</span>
            {locating ? t("locating") : t("myLoc")}
          </button>
          {geoErr && !active && <p className="mb-2 text-xs text-destructive">{t(geoErr)}</p>}
          <button onClick={reset} className="w-full rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">{t("backWorld")}</button>
          <p className="mt-2 text-center text-[10px] text-muted-foreground">
            {t("dataCredit")} <a className="underline" href="https://www.geonames.org/" target="_blank" rel="noreferrer">GeoNames</a>{" "}
            (<a className="underline" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>)
          </p>
        </div>
      </aside>
      {/* Rota paneli ile yer kartı aynı sütunu paylaşır; böylece üst üste binmezler. */}
      <div className="pointer-events-none absolute inset-x-4 bottom-4 top-16 z-30 flex flex-col items-center gap-2 md:left-auto md:w-[468px] md:items-end">
      {tripOpen && (() => {
        const { legs, total } = tripLegs(trip);
        return (
          <div className="panel pointer-events-auto flex max-h-[60vh] min-h-32 w-[min(320px,100%)] flex-col p-4">
            <div className="font-display text-lg text-foreground">{t("trip")}</div>
            {trip.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">{t("tripEmpty")}</p> : (
              <>
                <ol className="mt-2 min-h-0 flex-1 space-y-1 overflow-y-auto text-sm">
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
      {active && (
        <div className="panel pointer-events-auto relative mt-auto min-h-48 w-[min(420px,100%)] overflow-y-auto p-4 md:mr-12">
          <button onClick={() => { setActive(null); clearRoute(); }} aria-label={t("close")} title={t("close")} className="absolute right-2 top-2 rounded px-2 py-0.5 text-muted-foreground hover:bg-accent">✕</button>
          <div className="text-xs uppercase tracking-wider text-primary pr-8">{t(`cat.${active.category}` as Key) ?? active.category} · {active.country}</div>
          <div className="font-display text-xl text-foreground">{active.name}</div>
          <div className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-xs"><span className="h-2 w-2 rounded-full" style={{ background: TIER_INFO[tierOf(active)].color }} />{t(TIER_KEY[tierOf(active)])}</div>
          {(active.note || active.category === "Özel") && <p className="mt-1 text-sm text-muted-foreground">{active.category === "Özel" ? t("customNote") : active.note}</p>}
          {active.category !== "Özel" && active.category !== "Konum" && (
            <PlacePhoto key={pid(active)} name={active.name} lng={active.lng} lat={active.lat} auto={!dataSaver} showLabel={t("showPhoto")} creditLabel={t("photoCredit")} />
          )}
          {active.wiki && (
            <a className="mt-1 inline-block text-xs text-primary underline" target="_blank" rel="noreferrer"
              href={`https://${active.wiki.split(":")[0]}.wikipedia.org/wiki/${encodeURIComponent(active.wiki.split(":").slice(1).join(":"))}`}>{t("wiki")}</a>
          )}
          {active.category !== "Konum" && (
            <div className="mt-2 flex gap-1.5">
              <button onClick={() => toggleVisited(active)}
                className={`flex-1 rounded-md border px-3 py-1.5 text-xs font-medium transition ${visitedSet.has(pid(active)) ? "border-green-600 bg-green-500/20 text-green-700 dark:text-green-400" : "border-border bg-secondary hover:bg-accent"}`}>
                {visitedSet.has(pid(active)) ? t("visitedDone") : t("visited")}
              </button>
              <button onClick={() => toggleTrip(active)} className="flex-1 rounded-md border border-primary px-3 py-1.5 text-xs font-medium text-primary hover:bg-accent">
                {trip.some((x) => pid(x) === pid(active)) ? t("inTrip") : t("addTrip")}
              </button>
            </div>
          )}
          {active.category === "Özel" && (
            <div className="mt-2 flex gap-1.5">
              <button onClick={() => { clearRoute(); setMe([active.lng, active.lat]); showUser(active.lng, active.lat); }} className="flex-1 rounded-md border border-border bg-accent px-3 py-1.5 text-xs font-medium text-foreground">
                {me?.[0] === active.lng && me[1] === active.lat ? t("startSet") : t("setStart")}
              </button>
              <button onClick={() => deleteCustomPin(active)} className="rounded-md border border-border px-3 py-1.5 text-xs text-destructive hover:bg-accent">{t("deletePin")}</button>
            </div>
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
              {geoErr && <p className="mt-2 text-xs text-destructive">{t(geoErr)}</p>}
            </div>
          )}
          {route && me && (() => {
            const straight = haversine(me, [active.lng, active.lat]);
            const br = bearing(me, [active.lng, active.lat]);
            const locale = en ? "en-GB" : "tr-TR";
            const arrive = new Date(Date.now() + route.min * 60000).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
            const heading: [string, string] = [t("direction"), `${en ? br.dirEn : br.dir} (${br.deg}°)`];
            const rows: [string, string][] = route.flight ? [
              [t("airKm"), `${straight.toFixed(1)} km`],
              [t("duration"), `~${fmtDur(route.min, en)}`],
              heading,
            ] : [
              [t("roadKm"), `${route.km.toFixed(1)} km`],
              [t("airKm"), `${straight.toFixed(1)} km`],
              [t("duration"), fmtDur(route.min, en)],
              [t("arrival"), arrive],
              [t("speed"), `${(route.km / (route.min / 60 || 1)).toFixed(0)} ${t("kmh")}`],
              heading,
              [t("maneuvers"), `${route.steps.length}`],
              ...(mode === "car" ? [[t("fuel"), `${(route.km * 0.07).toFixed(1)} L (7 L/100 km)`], [t("co2"), `${(route.km * 0.17).toFixed(1)} kg`]] as [string, string][] : []),
              ...(mode === "foot" ? [[t("walkSteps"), Math.round(route.km * 1350).toLocaleString(locale)], [t("calories"), `~${Math.round(route.km * 55)} kcal`]] as [string, string][] : []),
              ...(mode === "bike" ? [[t("calories"), `~${Math.round(route.km * 30)} kcal`]] as [string, string][] : []),
            ];
            return (
              <div className="mt-3 rounded-md border border-border bg-background/60 p-3">
                {route.flight && <p className="mb-2 text-xs text-destructive">{t("noRoad")}</p>}
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  {rows.map(([k, v]) => (<Fragment key={k}><dt className="text-muted-foreground">{k}</dt><dd className="text-right font-medium text-foreground">{v}</dd></Fragment>))}
                </dl>
                {route.steps.length > 0 && (
                  <>
                    <button onClick={() => setShowSteps(!showSteps)} className="mt-2 text-xs text-primary underline">
                      {showSteps ? t("hideSteps") : t("showSteps")}
                    </button>
                    {showSteps && (
                      <ol className="mt-2 max-h-48 list-decimal space-y-1 overflow-y-auto pl-5 text-xs text-foreground">
                        {route.steps.map((s, i) => <li key={i}>{en ? s.textEn : s.text} <span className="text-muted-foreground">· {fmtDist(s.dist)}</span></li>)}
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
    </div>
  );
}
