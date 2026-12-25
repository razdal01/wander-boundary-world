import { TURKEY_PLACES } from "./turkey-places";
import { COUNTRY_FALLBACK } from "./country-fallback";

export type Spot = { id: string; name: string; country: string; category: string; lng: number; lat: number; note: string; wiki?: string; province?: string; plate?: string };

export const ISO = "AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FR GA GB GD GE GH GM GN GQ GR GT GW GY HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PK PL PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VN VU WS XK YE ZA ZM ZW".split(" ");
const dn = new Intl.DisplayNames(["tr"], { type: "region" });
export const countryName = (c: string) => { try { return dn.of(c) ?? c; } catch { return c; } };
export const COUNTRIES = ISO.map((code) => ({ code, name: countryName(code) })).sort((a, b) => a.name.localeCompare(b.name, "tr"));

/** Ülke büyüklüğüne göre hedef sayı: küçük ülkelerde ne varsa, büyüklerde 150. */
export const LIMIT = 150;
const cache = new Map<string, Spot[]>();

function cat(t: any) {
  if (t.historic || t.tourism === "museum" || t.amenity === "place_of_worship") return t.tourism === "museum" ? "Müze" : "Tarih";
  if (t.natural === "beach") return "Sahil";
  if (t.natural || t.tourism === "viewpoint" || t.leisure === "park" || t.boundary) return "Doğa";
  if (t.natural === "beach") return "Sahil";
  return "Gezi";
}

export async function fetchCountrySpots(code: string): Promise<Spot[]> {
  // Türkiye's bundled catalogue is available immediately, without a public API or a 60-place cap.
  if (code === "TR") return TURKEY_PLACES;
  const cached = cache.get(code);
  if (cached) return cached;
  const seen = new Set<string>();
  const out: Spot[] = [];
  // Her ülkede en az bir yer garantisi: önce yerleşik yedek katalog eklenir.
  for (const [i, f] of (COUNTRY_FALLBACK[code] ?? []).entries()) {
    seen.add(f.name);
    out.push({ id: `fb-${code}-${i}`, name: f.name, country: countryName(code), category: f.category, lng: f.lng, lat: f.lat, note: f.note });
  }
  const q = `[out:json][timeout:120];area["ISO3166-1"="${code}"][admin_level=2]->.a;(
nwr["tourism"~"^(attraction|museum|viewpoint|theme_park|zoo)$"]["wikidata"]["name"](area.a);
nwr["historic"~"^(castle|monument|archaeological_site|ruins|fort|palace)$"]["wikidata"]["name"](area.a);
nwr["natural"~"^(peak|volcano|waterfall|beach|cave_entrance|bay)$"]["wikipedia"]["name"](area.a);
nwr["boundary"="national_park"]["wikidata"]["name"](area.a););out tags center 600;`;
  let j: any = { elements: [] };
  try {
    const r = await fetch("https://overpass-api.de/api/interpreter", { method: "POST", body: "data=" + encodeURIComponent(q) });
    if (!r.ok) throw new Error("Yerler alınamadı (" + r.status + ")");
    j = await r.json();
  } catch (e) {
    // Servis ulaşılamazsa yedek katalogla devam et; hiç yer yoksa hatayı yükselt.
    if (out.length === 0) throw e;
  }
  // Wikipedia makalesi olanları öne al, isim tekrarlarını ele
  const els = (j.elements as any[]).sort((a, b) => (b.tags.wikipedia ? 1 : 0) - (a.tags.wikipedia ? 1 : 0));
  for (const e of els) {
    const t = e.tags; const name = t["name:tr"] || t.name;
    const lat = e.lat ?? e.center?.lat, lng = e.lon ?? e.center?.lon;
    if (!name || lat == null || seen.has(name)) continue;
    seen.add(name);
    const c = cat(t);
    const kind = t.historic || t.tourism || t.natural || (t.boundary ? "milli park" : "");
    out.push({ id: `${e.type}${e.id}`, name, country: countryName(code), category: c, lng, lat,
      note: [t["description:tr"] || t.description, kind && `Tür: ${kind.replace(/_/g, " ")}`, t.ele && `Rakım: ${t.ele} m`, t.opening_hours && `Açılış: ${t.opening_hours}`].filter(Boolean).join(" · "),
      wiki: t.wikipedia });
    if (out.length >= LIMIT) break;
  }
  cache.set(code, out);
  return out;
}

export function haversine(a: [number, number], b: [number, number]) {
  const R = 6371, r = Math.PI / 180;
  const dLat = (b[1] - a[1]) * r, dLng = (b[0] - a[0]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
export function bearing(a: [number, number], b: [number, number]) {
  const r = Math.PI / 180;
  const y = Math.sin((b[0] - a[0]) * r) * Math.cos(b[1] * r);
  const x = Math.cos(a[1] * r) * Math.sin(b[1] * r) - Math.sin(a[1] * r) * Math.cos(b[1] * r) * Math.cos((b[0] - a[0]) * r);
  const d = (Math.atan2(y, x) / r + 360) % 360;
  const i = Math.round(d / 45) % 8;
  return {
    deg: Math.round(d),
    dir: ["Kuzey", "Kuzeydoğu", "Doğu", "Güneydoğu", "Güney", "Güneybatı", "Batı", "Kuzeybatı"][i]!,
    dirEn: ["North", "Northeast", "East", "Southeast", "South", "Southwest", "West", "Northwest"][i]!,
  };
}
export function greatCircle(a: [number, number], b: [number, number], n = 128): [number, number][] {
  const r = Math.PI / 180, [l1, p1] = [a[0] * r, a[1] * r], [l2, p2] = [b[0] * r, b[1] * r];
  const d = 2 * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2));
  if (d === 0) return [a, b];
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n, A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2);
    const y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2);
    const z = A * Math.sin(p1) + B * Math.sin(p2);
    pts.push([Math.atan2(y, x) / r, Math.atan2(z, Math.sqrt(x * x + y * y)) / r]);
  }
  return pts;
}

export type Mode = "car" | "bike" | "foot";
export type Step = { text: string; textEn: string; dist: number; road: string };
export type Route = { coords: [number, number][]; km: number; min: number; steps: Step[]; flight?: boolean };

const MOD: Record<string, string> = { left: "sola", right: "sağa", "slight left": "hafif sola", "slight right": "hafif sağa", "sharp left": "keskin sola", "sharp right": "keskin sağa", straight: "düz", uturn: "geri" };
function stepText(s: any) {
  const m = s.maneuver, mod = MOD[m.modifier] ?? "", road = s.name ? ` ${s.name} yoluna` : "";
  switch (m.type) {
    case "depart": return `Yola çık${s.name ? `: ${s.name}` : ""}`;
    case "arrive": return "Hedefe vardın";
    case "turn": case "end of road": return `${mod} dön${road}`;
    case "continue": case "new name": return `${mod === "düz" || !mod ? "Düz devam et" : mod + " devam et"}${road}`;
    case "merge": return `Katıl${road}`;
    case "on ramp": return `Bağlantı yoluna gir${road}`;
    case "off ramp": return `Çıkışı kullan${road}`;
    case "fork": return `Çatalda ${mod} kal${road}`;
    case "roundabout": case "rotary": return `Göbekte ${m.exit ?? ""}. çıkıştan çık${road}`;
    default: return `${mod ? mod + " " : ""}ilerle${road}`;
  }
}

function stepTextEn(s: any) {
  const m = s.maneuver, mod: string = m.modifier ?? "", road = s.name ? ` onto ${s.name}` : "";
  switch (m.type) {
    case "depart": return `Head out${s.name ? ` on ${s.name}` : ""}`;
    case "arrive": return "You have arrived";
    case "turn": case "end of road": return `Turn ${mod}${road}`;
    case "continue": case "new name": return `Continue ${mod || "straight"}${road}`;
    case "merge": return `Merge${road}`;
    case "on ramp": return `Take the ramp${road}`;
    case "off ramp": return `Take the exit${road}`;
    case "fork": return `Keep ${mod} at the fork${road}`;
    case "roundabout": case "rotary": return `At the roundabout, take exit ${m.exit ?? ""}${road}`;
    default: return `Proceed ${mod}${road}`;
  }
}

/** Yol servisi yanıt vermezse kuş uçuşu süre için kaba ortalama hızlar (km/sa). */
const FALLBACK_KMH: Record<Mode, number> = { car: 70, bike: 15, foot: 5 };

export async function fetchRoute(a: [number, number], b: [number, number], mode: Mode): Promise<Route> {
  const url = `https://routing.openstreetmap.de/routed-${mode}/route/v1/driving/${a[0]},${a[1]};${b[0]},${b[1]}?overview=full&geometries=geojson&steps=true`;
  try {
    const r = await fetch(url);
    const j = await r.json();
    if (j.code !== "Ok" || !j.routes?.length) throw 0;
    const rt = j.routes[0];
    return { coords: rt.geometry.coordinates, km: rt.distance / 1000, min: rt.duration / 60,
      steps: rt.legs.flatMap((l: any) => l.steps).map((s: any) => ({ text: stepText(s), textEn: stepTextEn(s), dist: s.distance, road: s.name })) };
  } catch {
    const km = haversine(a, b);
    return { coords: greatCircle(a, b), km, min: (km / FALLBACK_KMH[mode]) * 60, steps: [], flight: true };
  }
}

export const fmtDur = (min: number, en = false) => {
  const total = Math.round(min), h = Math.floor(total / 60), m = total % 60;
  const [hu, mu] = en ? ["h", "min"] : ["sa", "dk"];
  return h ? `${h} ${hu} ${m} ${mu}` : `${m} ${mu}`;
};
export const fmtDist = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`);
