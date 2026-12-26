// Seçili noktanın çevresindeki Vikipedi maddelerini canlı olarak getirir.
export type Nearby = { id: number; title: string; lat: number; lng: number; about: string };

export async function discover(lat: number, lng: number, lang: "tr" | "en"): Promise<Nearby[]> {
  const res = await fetch(`https://${lang}.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=geosearch&ggscoord=${lat}%7C${lng}&ggsradius=10000&ggslimit=40&prop=coordinates%7Cdescription&colimit=max`);
  if (!res.ok) throw new Error("discover");
  return parseNearby(await res.json());
}

export function parseNearby(json: any): Nearby[] {
  return Object.values<any>(json?.query?.pages ?? {})
    .filter((p) => p.coordinates?.[0])
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .map((p) => ({ id: p.pageid, title: p.title, lat: p.coordinates[0].lat, lng: p.coordinates[0].lon, about: p.description ?? "" }));
}
