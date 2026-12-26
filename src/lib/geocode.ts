// Yazılan konumu koordinata çevirir. Nominatim kuralları: yalnızca kullanıcı isteyince, otomatik tamamlama yok.
export type Found = { lng: number; lat: number; label: string };

export function parseCoords(text: string): Found | null {
  const m = text.trim().match(/^(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)$/);
  if (!m) return null;
  const lat = Number(m[1]), lng = Number(m[2]);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng, label: `${lat.toFixed(4)}, ${lng.toFixed(4)}` };
}

const cache = new Map<string, Found | null>();
let last = 0;
export async function findAddress(text: string, lang: string): Promise<Found | null> {
  const query = text.trim();
  const coords = parseCoords(query);
  if (coords) return coords;
  const key = `${lang}:${query.toLocaleLowerCase("tr")}`;
  if (cache.has(key)) return cache.get(key)!;
  // Saniyede en fazla bir istek.
  const wait = last + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  last = Date.now();
  const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=tr&accept-language=${lang}&q=${encodeURIComponent(query)}`);
  if (!res.ok) throw new Error("geocode");
  const hit = ((await res.json()) as { lat: string; lon: string; display_name: string }[])[0];
  const found = hit ? { lat: Number(hit.lat), lng: Number(hit.lon), label: hit.display_name.split(",").slice(0, 3).join(",") } : null;
  cache.set(key, found);
  return found;
}
