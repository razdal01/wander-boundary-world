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
import { FOOD_PLACES, PROVINCE_FOOD, foodSearchUrl } from "@/lib/food";
import Weather from "@/components/Weather";
import { ACCESS, FESTIVALS, NEARBY, SOUVENIRS, nearbyUrl } from "@/lib/local";
import { findAddress } from "@/lib/geocode";
import Passport from "@/components/Passport";
import { cupOf, nextCup, percent, provinceProgress, stampedPlates } from "@/lib/passport";
import { sunTimes, trTime } from "@/lib/sun";
import { discover, type Nearby } from "@/lib/discover";
import { READY_ROUTES, airportOf, daysOf, hasFastTrain, isRugged, routePlaces, seasonOf, shareQuery, sharedIds, type ReadyRoute } from "@/lib/guide";

type AnyPlace = Place & { id?: string; wiki?: string; province?: string; plate?: string; noteEn?: string };
const SPEED: Record<Mode, Key> = { car: "car", bike: "bike", foot: "foot" };
const TIER_KEY: Record<Tier, Key> = { 1: "tier1", 2: "tier2", 3: "tier3" };
const pid = (p: AnyPlace) => p.id ?? p.name;

maplibregl.setWorkerUrl(workerUrl);
type View = "all" | "fav" | "visited" | "near";
const VIEWS: [View, string][] = [["all", "📋"], ["fav", "⭐"], ["visited", "✓"], ["near", "📍"]];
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
  // Sol panel kapalıyken harita tüm genişliği kullanır.
  const wide = window.innerWidth >= 768 && !!document.querySelector("aside:not([data-closed])");
  return { top: 70, bottom: window.innerWidth >= 768 ? bottom : 60, left: wide ? 380 : 20, right: wide ? 60 : 20 };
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
  // Masaüstünde panelin açık/kapalı durumu hatırlanır; telefonda önce harita görünür.
  const [open, setOpen] = useState(() => window.innerWidth >= 768 && load("sidebar") !== "false");
  const [tall, setTall] = useState(false);
  const [menu, setMenu] = useState(false);
  const [view, setView] = useState<View>("all");
  const [favSet, setFavSet] = useState<Set<string>>(() => new Set(loadList("favorite_places").filter((x) => typeof x === "string")));
  const [copied, setCopied] = useState(false);
  // Konumu yazarak girme kutusu kapalı başlar.
  const [typing, setTyping] = useState(false);
  const [address, setAddress] = useState("");
  const [finding, setFinding] = useState(false);
  const [addressErr, setAddressErr] = useState<"addressNotFound" | "addressError" | null>(null);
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
  const [trip, setTrip] = useState<AnyPlace[]>(() => restoreTrip<AnyPlace>(loadList("trip_places"), [...TURKEY_PLACES, ...FOOD_PLACES, ...customPins]));
  // Ağır görünümler her açılışta kapalı başlar.
  // 3B dağlar bilgisayarda açık gelir; telefonda ve veri tasarrufunda kapalı. Kullanıcının seçimi hatırlanır.
  const [terrain, setTerrain] = useState(() => {
    const saved = load("terrain");
    return saved !== null ? saved === "true" : window.innerWidth >= 768 && !dataSaver;
  });
  const [satellite, setSatellite] = useState(false);
  const [borders, setBorders] = useState(() => load("borders") !== "false");
  const [passport, setPassport] = useState(false);
  const [toast, setToast] = useState("");
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(id);
  }, [toast]);
  const progress = useMemo(() => provinceProgress(visitedSet, TURKEY_PLACES), [visitedSet]);
  const [tour, setTour] = useState<number | null>(null);
  const [around, setAround] = useState<{ key: string; items: Nearby[] | "loading" | "error" } | null>(null);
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
    if (view !== "all") {
      // Kendi listeleri il ve veri tasarrufu filtresinden etkilenmez.
      const source: AnyPlace[] = [...spots, ...FOOD_PLACES, ...customPins];
      const found = source.filter((p) =>
        (view === "near" ? !!me && p.category !== "Özel" : (view === "fav" ? favSet : visitedSet).has(pid(p))) &&
        (!tierF || tierOf(p) === tierF) && (cat === "Tümü" || p.category === cat) &&
        fold(p.name + " " + p.country).includes(query));
      if (view !== "near" || !me) return found;
      return found.map((p) => [haversine(me, [p.lng, p.lat]), p] as const).sort((a, b) => a[0] - b[0]).slice(0, 40).map((x) => x[1]);
    }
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
  }, [spots, haystacks, q, cat, tierF, province, dataSaver, view, me, favSet, visitedSet, customPins]);

  // Haritadaki noktalar her zaman listeyle aynıdır (arama, kategori, derece ve il filtreleri dahil).
  useEffect(() => {
    pinData.current = [...list.filter((p) => p.category !== "Özel"), ...customPins];
    (map.current?.getSource("pins") as maplibregl.GeoJSONSource | undefined)?.setData(toFC(pinData.current));
  }, [list, customPins]);

  useEffect(() => { setVisibleCount(60); }, [q, cat, tierF, province, view]);

  useEffect(() => {
    tripRef.current = trip;
    save("trip_places", JSON.stringify(trip.map(pid)));
    (map.current?.getSource("trip") as maplibregl.GeoJSONSource | undefined)?.setData(lineData(trip.map((p) => [p.lng, p.lat])));
  }, [trip]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  // Paylaşılan rota linki: ?r=kimlik&r=kimlik
  useEffect(() => {
    const ids = sharedIds(window.location.search);
    if (!ids.length) return;
    const shared = restoreTrip<AnyPlace>(ids, [...TURKEY_PLACES, ...FOOD_PLACES]);
    window.history.replaceState(window.history.state, "", window.location.pathname);
    if (shared.length) loadTrip(shared);
  }, []);
  function loadTrip(places: AnyPlace[]) {
    const current = restoreTrip<AnyPlace>(loadList("trip_places"), [...TURKEY_PLACES, ...FOOD_PLACES, ...customPins]);
    const same = current.map(pid).join() === places.map(pid).join();
    if (current.length && !same && !window.confirm(t("replaceTrip"))) return;
    setTrip(places); setTripOpen(true);
    if (window.innerWidth < 768) { setActive(null); setOpen(false); }
  }
  function startRoute(route: ReadyRoute) {
    const places = routePlaces(route);
    loadTrip(places);
    const m = map.current; if (!m) return;
    const b = new maplibregl.LngLatBounds();
    places.forEach((p) => b.extend([p.lng, p.lat]));
    m.fitBounds(b, { padding: mapPadding(), maxZoom: 12, pitch: 20 });
    if (window.innerWidth < 768) setOpen(false);
  }
  async function shareTrip() {
    const query = shareQuery(trip.map(pid));
    const url = `${window.location.origin}${window.location.pathname}?${query}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true); setTimeout(() => setCopied(false), 2500);
    } catch { window.prompt(t("shareTrip"), url); }
  }
  function toggleFav(p: AnyPlace) {
    const next = new Set(favSet);
    if (!next.delete(pid(p))) next.add(pid(p));
    setFavSet(next);
    save("favorite_places", JSON.stringify([...next]));
  }
  async function pickView(next: View) {
    setGeoErr(null);
    if (next === "near") {
      setLocating(true);
      try {
        const from = await getMe();
        map.current?.flyTo({ center: from, zoom: 9.5, pitch: 0 });
      } catch (e) { setGeoErr(e as GeoErr); return; }
      finally { setLocating(false); }
    }
    setView(next);
    if (next !== "all") { setProvince(""); setQ(""); setCat("Tümü"); setTierF(0); }
  }
  function toggleSidebar() {
    setOpen(!open);
    // Telefonda aynı anda tek alt panel görünür.
    if (!open && window.innerWidth < 768) { setActive(null); clearRoute(); setTripOpen(false); }
    if (window.innerWidth >= 768) save("sidebar", String(!open));
  }
  function toggleTerrain() {
    setTerrain(!terrain);
    save("terrain", String(!terrain));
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
    // Yeni işaretlenen yerde il ilerlemesini göster; kupa atlandıysa kutla.
    const prov = TURKEY_PROVINCES.find((x) => x.code === p.plate);
    const after = prov && next.has(pid(p)) ? provinceProgress(next, TURKEY_PLACES).get(prov.code) : undefined;
    if (prov && after) {
      const cup = cupOf(after);
      const won = cup && cup !== cupOf(progress.get(prov.code));
      setToast(`${won ? `${cup.icon} ${t(cup.key)}! ` : "✓ "}${prov.name} ${after.done}/${after.total}`);
    } else setToast("");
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
    if (window.innerWidth >= 768) setTripOpen(true);
  }

  function flyToTurkey() {
    if (!flight.current.loaded || !flight.current.introDone) return;
    map.current?.fitBounds(TR_BOUNDS, { padding: mapPadding(), pitch: 20, duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 3500, essential: true });
  }

  onMapClick.current = (e) => {
    setMenu(false);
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
    // Uzaktan bakarken lezzet durakları küçük nokta olur; harita kalabalıklaşmaz.
    const markZoom = () => box.current?.classList.toggle("zoomed-out", (m.getZoom?.() ?? 10) < 8);
    m.on("zoom", markZoom); markZoom();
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

  // Lezzet durakları az sayıda olduğu için ayrı HTML işaretleriyle gösterilir.
  const goRef = useRef(go);
  goRef.current = go;
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const markers = FOOD_PLACES.map((p) => {
      const el = document.createElement("button");
      el.type = "button"; el.className = "food-marker"; el.textContent = "🍽️";
      el.title = p.name; el.setAttribute("aria-label", p.name);
      // Haritanın tıklaması da çalışıp alttaki noktayı seçmesin.
      el.addEventListener("click", (e) => { e.stopPropagation(); goRef.current(p); });
      return new maplibregl.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(m);
    });
    return () => markers.forEach((x) => x.remove());
  }, []);

  function pickProvince(code: string) {
    setProvince(code); setView("all"); setQ(""); setCat("Tümü"); setTierF(0);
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
    // Telefonda kart alttan açılır; seçilen yer kartın üstünde kalsın.
    const mobile = window.innerWidth < 768;
    map.current?.flyTo({ center: [p.lng, p.lat], zoom, pitch: 60, bearing: -20, speed: 1.2, offset: [0, mobile ? -window.innerHeight * 0.22 : 0] });
    setMenu(false);
    if (mobile) { setOpen(false); setTripOpen(false); }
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

  async function goToAddress(e: { preventDefault(): void }) {
    e.preventDefault();
    if (!address.trim() || finding) return;
    setFinding(true); setAddressErr(null); setGeoErr(null);
    try {
      const found = await findAddress(address, lang);
      if (!found) { setAddressErr("addressNotFound"); return; }
      showUser(found.lng, found.lat); setMe([found.lng, found.lat]);
      go({ name: t("myPlace"), country: found.label, category: "Konum", lng: found.lng, lat: found.lat, note: t("typedNote") }, 14);
    } catch { setAddressErr("addressError"); }
    finally { setFinding(false); }
  }

  // Uçuşlu tur: durağa uç, etrafında dön, sıradakine geç.
  const tourStop = tour === null ? undefined : trip[tour];
  useEffect(() => {
    const m = map.current;
    if (tour === null || !m) return;
    const p = tripRef.current[tour];
    if (!p) { setTour(null); return; }
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const center: [number, number] = [p.lng, p.lat];
    const target = { center, zoom: 15.5, pitch: 65, bearing: -30, padding: { top: 0, bottom: 0, left: 0, right: 0 } };
    if (still) m.jumpTo(target); else m.flyTo({ ...target, duration: 4500, curve: 1.6, essential: true });
    const spin = still ? undefined : setTimeout(() => m.easeTo({ bearing: 50, duration: 4500, easing: (x) => x }), 4600);
    const next = setTimeout(() => setTour(tour + 1 < tripRef.current.length ? tour + 1 : null), 9500);
    return () => { clearTimeout(spin); clearTimeout(next); m.stop(); };
  }, [tour]);
  useEffect(() => {
    if (tour === null) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setTour(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tour]);
  function startTour() {
    setActive(null); clearRoute(); setTripOpen(false); setOpen(false); setMenu(false); setTour(0);
  }
  function endTour() { setTour(null); setTripOpen(true); setMenu(false); setOpen(window.innerWidth >= 768 && load("sidebar") !== "false"); }

  async function lookAround(p: AnyPlace) {
    const key = pid(p);
    setAround({ key, items: "loading" });
    try {
      const items = (await discover(p.lat, p.lng, lang)).filter((x) => fold(x.title) !== fold(p.name));
      setAround((a) => (a?.key === key ? { key, items } : a));
    } catch { setAround((a) => (a?.key === key ? { key, items: "error" } : a)); }
  }
  function goFound(x: Nearby) {
    go({ id: `wiki-${x.id}`, name: x.title, country: "Vikipedi", category: "Keşif", lng: x.lng, lat: x.lat, note: x.about, wiki: `${lang}:${x.title}` });
  }
  function keepFound(p: AnyPlace) {
    const pin: AnyPlace = { ...p, id: `custom-${Date.now()}`, category: "Özel", country: `${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}` };
    updateCustomPins([...customPins, pin]);
    setActive(pin);
  }

  const provinceIndex = TURKEY_PROVINCES.findIndex((p) => p.code === province);

  return (
    <div className={`relative h-dvh w-full overflow-hidden bg-background ${tour !== null ? "touring" : ""}`}>
      <Intro title={t("heroTitle")} tagline={t("heroTagline")} skip={t("skipIntro")} provinceLabel={t("provinces")} placeLabel={t("place")}
        places={TURKEY_PLACES.length} locale={en ? "en-GB" : "tr-TR"}
        onLeave={() => { flight.current.introDone = true; flyToTurkey(); }} />
      <div ref={box} className="h-full w-full" style={{ position: "absolute", inset: 0 }} />
      {!active && tour === null && (
        <div className="panel absolute bottom-8 right-14 z-10 hidden space-y-1 p-2 text-xs md:block">
          {([1, 2, 3] as Tier[]).map((tt) => (
            <button key={tt} onClick={() => setTierF(tierF === tt ? 0 : tt)} className={`flex w-full items-center gap-2 rounded px-2 py-1 hover:bg-accent ${tierF === tt ? "bg-accent" : ""}`}>
              <span className="h-3 w-3 rounded-full" style={{ background: TIER_INFO[tt].color }} />{t(TIER_KEY[tt])}
            </button>
          ))}
        </div>
      )}
      <div className="absolute right-3 top-3 z-40 flex items-center gap-1.5 md:right-4 md:top-4">
        {(() => {
          const code = active?.plate || province;
          const g = code ? progress.get(code) : undefined;
          const stamps = stampedPlates(visitedSet, [...TURKEY_PLACES, ...FOOD_PLACES]).size;
          return (
            <button onClick={() => { setMenu(false); setPassport(true); }} aria-label={t("passport")} title={t("passport")} className="panel min-h-10 min-w-16 px-2.5 text-xs font-semibold">
              <span className="whitespace-nowrap">{cupOf(g)?.icon ?? "🏆"} {g ? `${g.done}/${g.total}` : `${stamps}/81`}</span>
              <span className="mt-0.5 block h-1 overflow-hidden rounded-full bg-secondary"><span className="block h-full bg-amber-500" style={{ width: `${g ? percent(g) : (stamps / 81) * 100}%` }} /></span>
            </button>
          );
        })()}
        <div className="relative">
          <button onClick={() => setMenu(!menu)} aria-expanded={menu} className={`panel min-h-10 px-3 text-xs font-medium ${menu ? "text-primary" : ""}`}>⚙️ {t("viewMenu")}</button>
          {menu && (
            <div className="panel fixed right-3 top-16 w-60 bg-background! p-2 text-sm md:absolute md:right-0 md:top-12">
              {([[theme === "dark", toggleTheme, "🌙", t("dark")], [satellite, toggleSatellite, "🛰️", t("satellite")], [terrain, toggleTerrain, "⛰️", t("terrain")], [borders, toggleBorders, "🧭", t("borders")], [dataSaver, toggleDataSaver, "⚡", t("dataSaver")]] as const).map(([on, toggle, icon, label]) => (
                <button key={label} onClick={toggle} role="switch" aria-checked={on} className="flex min-h-10 w-full items-center justify-between gap-2 rounded px-2 text-left hover:bg-accent">
                  <span>{icon} {label}</span>
                  <span aria-hidden className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 ${on ? "justify-end bg-primary" : "justify-start bg-border"}`}><span className="h-4 w-4 rounded-full bg-white" /></span>
                </button>
              ))}
              <div className="mt-1 border-t border-border pt-1">
                {([1, 2, 3] as Tier[]).map((tt) => (
                  <button key={tt} onClick={() => setTierF(tierF === tt ? 0 : tt)} aria-pressed={tierF === tt} className={`flex min-h-9 w-full items-center gap-2 rounded px-2 text-left text-xs hover:bg-accent ${tierF === tt ? "bg-accent" : ""}`}>
                    <span className="h-3 w-3 rounded-full" style={{ background: TIER_INFO[tt].color }} />{t(TIER_KEY[tt])}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        <button onClick={() => { setMenu(false); if (!tripOpen && window.innerWidth < 768) { setActive(null); clearRoute(); setOpen(false); } setTripOpen(!tripOpen); }} aria-label={t("trip")} className="panel min-h-10 px-3 text-xs font-medium">🗺️<span className="hidden sm:inline"> {t("trip")}</span> · {trip.length}</button>
        <div className="panel flex min-h-10 items-center p-0.5" role="group" aria-label="Language">
          {LANGS.map((l) => (
            <button key={l.code} onClick={() => setLang(l.code)} aria-pressed={lang === l.code}
              className={`min-h-8 rounded px-2 text-xs font-semibold ${lang === l.code ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent"}`}>{l.label}</button>
          ))}
        </div>
      </div>
      {/* Masaüstünde sol üstte, telefonda başparmağın yetiştiği yerde (alt orta). */}
      {!open && tour === null && (
        <button onClick={toggleSidebar} className={`panel absolute z-20 min-h-11 px-5 font-display text-sm max-md:bottom-8 max-md:left-1/2 max-md:-translate-x-1/2 md:left-4 md:top-4 ${active || tripOpen ? "max-md:hidden" : ""}`}>
          ☰ {t("places")}
        </button>
      )}
      <aside data-closed={open ? undefined : ""} className={`panel sheet absolute inset-x-0 bottom-0 z-10 flex-col md:bottom-4 md:left-4 md:right-auto md:top-4 md:w-[340px] ${tall ? "top-16" : "top-[42%]"} ${open ? "flex" : "hidden"}`}>
        <button onClick={() => setTall(!tall)} aria-expanded={tall} aria-label={t(tall ? "shrink" : "enlarge")} className="flex h-7 shrink-0 items-center justify-center md:hidden"><span className="h-1.5 w-12 rounded-full bg-border" /></button>
        {/* Başlık ve liste birlikte kayar; alttaki düğmeler sabit kalır. */}
        <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="border-b border-border px-4 pb-3 md:pt-4">
          <div className="flex items-center justify-between gap-2">
            <h1 className="font-display text-xl text-foreground md:text-2xl">{t("title")}</h1>
            <button onClick={toggleSidebar} aria-label={t("hidePanel")} title={t("hidePanel")} className="min-h-9 min-w-9 rounded-md border border-border text-sm text-muted-foreground hover:bg-accent"><span className="md:hidden">✕</span><span className="hidden md:inline">«</span></button>
          </div>
          <input value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => setTall(true)} placeholder={t("searchPlace")}
            className="mt-2 min-h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" />
          <div className="mt-2 grid grid-cols-4 gap-1">
            {VIEWS.map(([v, icon]) => (
              <button key={v} onClick={() => pickView(v)} aria-pressed={view === v}
                className={`min-h-9 rounded-md border px-1 text-[11px] leading-tight ${view === v ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary/40 text-foreground hover:bg-accent"}`}>
                <span aria-hidden>{icon}</span> {t(`view.${v}` as Key)}
              </button>
            ))}
          </div>
          {!loadingC && (
            <div className="mt-2 flex gap-1">
              <button onClick={() => stepProvince(-1)} disabled={provinceIndex <= 0} aria-label={t("prevProv")} title={t("prevProv")}
                className="min-h-10 min-w-10 rounded-md border border-border bg-background hover:bg-accent disabled:opacity-40">‹</button>
              <select id="turkey-province" aria-label={t("provinceLabel")} value={province} onChange={(e) => pickProvince(e.target.value)}
                className="min-h-10 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm">
                <option value="">{t("allProvinces")} · {spots.length} {t("place")}</option>
                {TURKEY_PROVINCES.map((p) => (
                  <option key={p.code} value={p.code}>{p.code} {p.name} · {counts.get(p.code) ?? 0} {t("place")}</option>
                ))}
              </select>
              <button onClick={() => stepProvince(1)} disabled={provinceIndex < 0 || provinceIndex === 80} aria-label={t("nextProv")} title={t("nextProv")}
                className="min-h-10 min-w-10 rounded-md border border-border bg-background hover:bg-accent disabled:opacity-40">›</button>
            </div>
          )}
            {province && progress.get(province) && (() => {
              const g = progress.get(province)!, n = nextCup(g);
              return (
                <button onClick={() => setPassport(true)} className="mt-1.5 block w-full text-left">
                  <span className="flex justify-between gap-2 text-[11px] text-muted-foreground"><span>{cupOf(g)?.icon ?? "🏆"} %{percent(g)} {t("completed")}</span>{n && <span>{n.icon} {n.need} {t("morePlaces")}</span>}</span>
                  <span className="mt-0.5 block h-1.5 overflow-hidden rounded-full bg-secondary"><span className="block h-full bg-amber-500" style={{ width: `${percent(g)}%` }} /></span>
                </button>
              );
            })()}
          {loadingC && <p className="mt-2 text-xs text-muted-foreground">{t("loading")}</p>}
          {cErr && <p className="mt-2 text-xs text-destructive">{t("errPlaces")}</p>}
          {dataSaver && !province && <p className="mt-2 text-xs text-muted-foreground">{t("saverHint")}</p>}
          <div className="chips mt-2 flex gap-1.5 overflow-x-auto">
            {CATS.map((c) => (
              <button key={c} onClick={() => setCat(c)}
                className={`min-h-8 shrink-0 rounded-full px-3 text-xs transition ${cat === c ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground hover:bg-accent"}`}>{t(`cat.${c}` as Key)}</button>
            ))}
          </div>
        </div>
        <ul className="p-2">
          {/* Listeyle birlikte kayar; böylece dar ekranda kesilmez. */}
          {view === "all" && !province && !q && (
            <li className="mb-1">
              <details className="rounded-md border border-border bg-secondary/40 p-2">
                <summary className="cursor-pointer text-xs font-semibold text-foreground">🧳 {t("readyRoutes")}</summary>
                {READY_ROUTES.map((route) => (
                  <button key={route.key} onClick={() => startRoute(route)} className="mt-1 flex w-full justify-between gap-2 rounded px-2 py-1.5 text-left text-xs hover:bg-accent">
                    <span className="text-foreground">{t(`route.${route.key}` as Key)}</span>
                    <span className="shrink-0 text-muted-foreground">{route.days} {t("days")} · {route.stops.length} {t("stops")}</span>
                  </button>
                ))}
              </details>
            </li>
          )}
          {province && (
            <li className="mb-1">
              <details className="rounded-md border border-border bg-secondary/40 p-2">
                <summary className="cursor-pointer text-xs font-semibold text-foreground">ℹ️ {t("provinceGuide")}</summary>
                <dl className="mt-1 space-y-1 text-xs text-muted-foreground">
                  <div><dt className="inline font-semibold text-foreground">{t("suggestedDays")}: </dt><dd className="inline">{daysOf(province)} {t("days")}</dd></div>
                  <div><dt className="inline font-semibold text-foreground">{t("bestSeason")}: </dt><dd className="inline">{t(`season.${seasonOf(province)}` as Key)}</dd></div>
                  <div><dt className="inline font-semibold text-foreground">{airportOf(province).nearest ? t("nearestAirport") : t("airport")}: </dt><dd className="inline">{airportOf(province).name}</dd></div>
                  {hasFastTrain(province) && <div>🚄 {t("fastTrain")}</div>}
                  <div>{t("checkTimes")}</div>
                  <div><dt className="inline font-semibold text-foreground">🎁 {t("souvenirs")}: </dt><dd className="inline">{SOUVENIRS[province]}</dd></div>
                  {FESTIVALS.filter((f) => f.plate === province).map((f) => (
                    <div key={f.name}>🎉 <span className="font-semibold text-foreground">{f.name}</span> · {new Date(2000, f.month - 1, 1).toLocaleDateString(en ? "en-GB" : "tr-TR", { month: "long" })} ({t("datesVary")})</div>
                  ))}
                </dl>
              </details>
            </li>
          )}
          {province && (
            <li className="mb-1 rounded-md border border-border bg-secondary/40 p-2">
              <div className="text-xs font-semibold text-foreground">🍽️ {t("whatToEat")}</div>
              <div className="mt-1 flex flex-wrap gap-1">
                {PROVINCE_FOOD[province]?.split(", ").map((d) => <span key={d} className="rounded-full bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">{d}</span>)}
              </div>
              <div className="chips mt-2 flex gap-1.5 overflow-x-auto">
                {FOOD_PLACES.filter((p) => p.plate === province).map((p) => (
                  <button key={p.id} onClick={() => go(p)} className="min-h-9 shrink-0 whitespace-nowrap rounded-full border border-border bg-background px-3 text-xs text-primary">{p.name}</button>
                ))}
              </div>
            </li>
          )}
          {list.slice(0, visibleCount).map((p) => (
            <li key={p.id ?? p.name}>
              <button onClick={() => go(p)}
                className={`w-full rounded-md px-3 py-2.5 text-left transition hover:bg-accent ${active && pid(active) === pid(p) ? "bg-accent" : ""}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-medium text-foreground"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: TIER_INFO[tierOf(p)].color }} title={t(TIER_KEY[tierOf(p)])} />{p.name}</span>
                  <span className="text-[10px] uppercase tracking-wider text-primary">{t(`cat.${p.category}` as Key) ?? p.category}</span>
                </div>
                <div className="text-xs text-muted-foreground">{p.country}{view === "near" && me ? ` · ${fmtDist(haversine(me, [p.lng, p.lat]) * 1000)}` : ""}</div>
              </button>
            </li>
          ))}
          {list.length === 0 && <li className="p-4 text-sm text-muted-foreground">{view === "fav" ? t("noFav") : view === "visited" ? t("noVisited") : t("none")}</li>}
          {list.length > visibleCount && (
            <li className="p-2">
              <button onClick={() => setVisibleCount((count) => count + 60)}
                className="w-full rounded-md border border-border bg-secondary px-3 py-2 text-sm text-secondary-foreground hover:bg-accent">
                {t("more")} · {list.length - visibleCount} {t("left")}
              </button>
            </li>
          )}
        </ul>
        </div>
        <div className="shrink-0 border-t border-border p-2">
          <div className="flex gap-1.5">
            <button onClick={whereAmI} disabled={locating} className="min-h-10 flex-1 rounded-md border border-border bg-secondary px-2 text-xs font-medium text-secondary-foreground hover:bg-accent disabled:opacity-60">📍 {locating ? t("locating") : t("myLocShort")}</button>
            <button onClick={() => { setTyping(!typing); setAddressErr(null); setTall(true); }} aria-expanded={typing} aria-label={t("typeLocation")} title={t("typeLocation")} className={`min-h-10 min-w-10 rounded-md border text-sm ${typing ? "border-primary bg-primary/10" : "border-border hover:bg-accent"}`}>✍️</button>
            <button onClick={() => { setCustomPinMode(!customPinMode); if (window.innerWidth < 768) setOpen(false); }} aria-pressed={customPinMode} aria-label={t("customPin")} title={t("customPin")} className={`min-h-10 min-w-10 rounded-md border text-sm ${customPinMode ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-accent"}`}>📌</button>
            <button onClick={reset} className="min-h-10 flex-1 rounded-md bg-primary px-2 text-xs font-medium text-primary-foreground hover:opacity-90">{t("backWorld")}</button>
          </div>
          {typing && (
            <form onSubmit={goToAddress} className="mt-2">
              <div className="flex gap-1">
                <input autoFocus value={address} onChange={(e) => setAddress(e.target.value)} placeholder={t("addressHint")} aria-label={t("typeLocation")}
                  className="min-h-10 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-xs outline-none focus:ring-2 focus:ring-ring" />
                <button type="submit" disabled={finding} className="rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground disabled:opacity-60">{finding ? "…" : t("find")}</button>
              </div>
              {addressErr && <p className="mt-1 text-xs text-destructive">{t(addressErr)}</p>}
              <p className="mt-1 text-[10px] text-muted-foreground">© <a className="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a></p>
            </form>
          )}
          {geoErr && !active && <p className="mt-1 text-xs text-destructive">{t(geoErr)}</p>}
          <p className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
            <a href="tel:112" className="text-xs font-semibold text-destructive">🆘 112</a>
            <span>{t("dataCredit")} <a className="underline" href="https://www.geonames.org/" target="_blank" rel="noreferrer">GeoNames</a>{" "}
              (<a className="underline" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>)</span>
          </p>
        </div>
      </aside>
      {customPinMode && (
        <div className="panel absolute left-1/2 top-16 z-30 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap px-3 py-2 text-xs text-primary">
          {t("clickMap")}<button onClick={() => setCustomPinMode(false)} aria-label={t("close")} className="px-1 text-muted-foreground">✕</button>
        </div>
      )}
      {/* Rota paneli ile yer kartı aynı sütunu paylaşır; böylece üst üste binmezler. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 top-16 z-30 flex flex-col items-center justify-end gap-2 md:bottom-4 md:left-auto md:right-4 md:w-[468px] md:items-end md:justify-start">
      {tripOpen && (() => {
        const { legs, total } = tripLegs(trip);
        return (
          <div className="panel sheet pointer-events-auto flex max-h-[65%] min-h-32 w-full flex-col p-4 md:w-80">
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
                        <button aria-label={t("up")} title={t("up")} disabled={i === 0} onClick={() => setTrip((l) => moveItem(l, i, i - 1))} className="min-h-9 min-w-9 rounded hover:bg-accent disabled:opacity-30 md:min-h-0 md:min-w-6">↑</button>
                        <button aria-label={t("down")} title={t("down")} disabled={i === trip.length - 1} onClick={() => setTrip((l) => moveItem(l, i, i + 1))} className="min-h-9 min-w-9 rounded hover:bg-accent disabled:opacity-30 md:min-h-0 md:min-w-6">↓</button>
                        <button aria-label={t("remove")} title={t("remove")} onClick={() => setTrip((l) => l.filter((_, j) => j !== i))} className="min-h-9 min-w-9 rounded text-destructive hover:bg-accent md:min-h-0 md:min-w-6">✕</button>
                      </div>
                    </li>
                  ))}
                </ol>
                <div className="mt-3 flex items-center justify-between border-t border-border pt-2 text-sm">
                  <span className="text-muted-foreground">{t("total")} · {trip.length} {t("stops")}</span>
                  <span className="font-semibold text-foreground">{fmtDist(total * 1000)}</span>
                </div>
                {trip.length > 1 && <button onClick={startTour} className="mt-2 shrink-0 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90">🎬 {t("flyTour")}</button>}
                <button onClick={shareTrip} className="mt-2 rounded-md border border-primary px-3 py-1.5 text-xs font-medium text-primary hover:bg-accent">🔗 {copied ? t("copied") : t("shareTrip")}</button>
                <button onClick={() => setTrip([])} className="mt-2 text-xs text-muted-foreground underline">{t("clearTrip")}</button>
              </>
            )}
          </div>
        );
      })()}
      {active && (
        <div className="panel sheet pointer-events-auto relative max-h-[72%] min-h-48 w-full overflow-y-auto p-4 md:mr-12 md:mt-auto md:max-h-full md:w-[min(420px,100%)]">
          <button onClick={() => { setActive(null); clearRoute(); }} aria-label={t("close")} title={t("close")} className="absolute right-2 top-2 min-h-9 min-w-9 rounded text-muted-foreground hover:bg-accent">✕</button>
          <div className="text-xs uppercase tracking-wider text-primary pr-8">{t(`cat.${active.category}` as Key) ?? active.category} · {active.country}</div>
          <div className="flex items-center gap-2">
            <div className="font-display text-xl text-foreground">{active.name}</div>
            {active.category !== "Konum" && active.category !== "Keşif" && (
              <button onClick={() => toggleFav(active)} aria-pressed={favSet.has(pid(active))} aria-label={t("favorite")} title={t("favorite")}
                className={`text-xl leading-none ${favSet.has(pid(active)) ? "text-amber-500" : "text-muted-foreground"}`}>{favSet.has(pid(active)) ? "★" : "☆"}</button>
            )}
          </div>
          {!["Lezzet", "Konum", "Keşif"].includes(active.category) && <div className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-xs"><span className="h-2 w-2 rounded-full" style={{ background: TIER_INFO[tierOf(active)].color }} />{t(TIER_KEY[tierOf(active)])}</div>}
          {(active.note || active.category === "Özel") && <p className="mt-1 text-sm text-muted-foreground">{active.category === "Özel" ? active.note || t("customNote") : (en && active.noteEn) || active.note}</p>}
          {active.category !== "Özel" && active.category !== "Konum" && (
            <PlacePhoto key={pid(active)} name={active.name} lng={active.lng} lat={active.lat} auto={!dataSaver} showLabel={t("showPhoto")} creditLabel={t("photoCredit")} />
          )}
          {active.wiki && (
            <a className="mt-1 inline-block text-xs text-primary underline" target="_blank" rel="noreferrer"
              href={`https://${active.wiki.split(":")[0]}.wikipedia.org/wiki/${encodeURIComponent(active.wiki.split(":").slice(1).join(":"))}`}>{t("wiki")}</a>
          )}
          {isRugged(active.name, active.category) && <p className="mt-2 rounded-md border border-amber-500/60 bg-amber-500/10 p-2 text-xs text-foreground">⚠️ {t("mountainWarning")}</p>}
          {active.category === "Sahil" && <p className="mt-2 rounded-md border border-amber-500/60 bg-amber-500/10 p-2 text-xs text-foreground">⚠️ {t("seaWarning")}</p>}
          {active.category === "Keşif" && (
            <button onClick={() => keepFound(active)} className="mt-2 w-full rounded-md border border-primary px-3 py-1.5 text-xs font-medium text-primary hover:bg-accent">📌 {t("keepPlace")}</button>
          )}
          {active.category !== "Konum" && active.category !== "Keşif" && (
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
          <details key={`d-${pid(active)}`} className="mt-3 rounded-md border border-border">
            <summary className="flex min-h-10 cursor-pointer items-center px-3 text-xs font-semibold text-foreground">ℹ️ {t("moreInfo")}</summary>
            <div className="px-2 pb-2">
          {(active.category === "Müze" || active.category === "Tarih") && (
            <a className="mt-1 block text-xs text-primary underline" href="https://muze.gov.tr/" target="_blank" rel="noreferrer">🎟️ {t("officialFees")} ↗</a>
          )}
          {(() => {
            const sun = sunTimes(new Date(), active.lat, active.lng);
            return <p className="mt-2 text-xs text-muted-foreground">🌅 {t("sunrise")} <b className="text-foreground">{trTime(sun.rise)}</b> · 🌇 {t("sunset")} <b className="text-foreground">{trTime(sun.set)}</b></p>;
          })()}
          <Weather key={`w-${pid(active)}-${active.lat}`} lat={active.lat} lng={active.lng} locale={en ? "en-GB" : "tr-TR"} label={t("showWeather")} loading={t("weatherLoading")} error={t("weatherError")} wind={t("wind")} />
          {active.plate && PROVINCE_FOOD[active.plate] && (
            <p className="mt-2 text-xs text-muted-foreground"><span className="font-semibold text-foreground">{t("whatToEat")}</span> {PROVINCE_FOOD[active.plate]}</p>
          )}
          <a href={foodSearchUrl(active.lat, active.lng, en)} target="_blank" rel="noreferrer"
            className="mt-2 block rounded-md border border-border bg-secondary px-3 py-1.5 text-center text-xs font-medium text-secondary-foreground hover:bg-accent">🍽️ {t("findFood")} ↗</a>
          {(() => {
            const access = ACCESS[`${active.plate}:${active.name}`];
            return access && (
              <p className="mt-2 text-xs text-muted-foreground">♿ {en ? access.en : access.tr}{" "}
                <a className="text-primary underline" href={access.source} target="_blank" rel="noreferrer">{t("source")}</a> · {t("confirmFirst")}</p>
            );
          })()}
          {around?.key === pid(active) && Array.isArray(around.items) ? (
            <div className="mt-2 rounded-md border border-border p-2">
              <div className="text-xs font-semibold text-foreground">🔭 {t("aroundTitle")} · {around.items.length}</div>
              <ul className="mt-1 max-h-40 overflow-y-auto">
                {around.items.map((x) => (
                  <li key={x.id}><button onClick={() => goFound(x)} className="flex w-full justify-between gap-2 rounded px-1 py-1 text-left text-xs hover:bg-accent">
                    <span className="truncate text-foreground">{x.title}</span><span className="shrink-0 text-muted-foreground">{fmtDist(haversine([active.lng, active.lat], [x.lng, x.lat]) * 1000)}</span>
                  </button></li>
                ))}
              </ul>
              {around.items.length === 0 && <p className="text-xs text-muted-foreground">{t("aroundNone")}</p>}
            </div>
          ) : (
            <button onClick={() => lookAround(active)} disabled={around?.key === pid(active) && around.items === "loading"}
              className="mt-2 w-full rounded-md border border-primary bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-accent">
              🔭 {around?.key === pid(active) && around.items === "loading" ? t("aroundLoading") : around?.key === pid(active) && around.items === "error" ? t("aroundError") : t("aroundButton")}
            </button>
          )}
          <div className="mt-2 grid grid-cols-4 gap-1" role="group" aria-label={t("searchNearby")}>
            {NEARBY.map((n) => (
              <a key={n.key} href={nearbyUrl(en ? n.en : n.tr, active.lat, active.lng)} target="_blank" rel="noreferrer"
                className="rounded-md border border-border bg-secondary px-1 py-1.5 text-center text-[11px] text-secondary-foreground hover:bg-accent"><span aria-hidden>{n.icon}</span> {t(`near.${n.key}` as Key)}</a>
            ))}
          </div>
            </div>
          </details>
        </div>
      )}
      </div>
      {toast && (
        <div role="status" className="panel pointer-events-none absolute left-1/2 top-16 z-50 w-max max-w-[90%] -translate-x-1/2 bg-background! px-4 py-2 text-center text-sm font-semibold">{toast}</div>
      )}
      {passport && (
        <Passport provinces={TURKEY_PROVINCES} stamped={stampedPlates(visitedSet, [...TURKEY_PLACES, ...FOOD_PLACES])} progress={progress} t={t}
          onClose={() => setPassport(false)} onPick={(code) => { setPassport(false); pickProvince(code); }} />
      )}
      {tour !== null && tourStop && (
        <div className="tour absolute inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 px-4 pb-10 pt-16 text-center text-white">
          <div key={tour} className="tour-title">
            <div className="text-xs uppercase tracking-[0.3em] opacity-80">{tour + 1} / {trip.length} · {tourStop.country}</div>
            <div className="font-display text-3xl sm:text-5xl">{tourStop.name}</div>
          </div>
          <div className="flex gap-2">
            <button onClick={endTour} className="rounded-full border border-white/60 px-4 py-1.5 text-xs">✕ {t("stopTour")}</button>
            <button onClick={() => (tour + 1 < trip.length ? setTour(tour + 1) : endTour())} className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-black">{t("nextStop")} →</button>
          </div>
        </div>
      )}
    </div>
  );
}
