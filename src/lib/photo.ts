import { haversine } from "./geo";
import { fold } from "./search";

export type Photo = { src: string; page: string };

/** Vikipedi'de yerin fotoğrafını arar. Yanlış fotoğraf göstermemek için konum (10 km) ve ad birlikte tutmalıdır. */
export async function fetchPhoto(name: string, lng: number, lat: number, signal?: AbortSignal): Promise<Photo | null> {
  const query = name.replace(/\s*\(.*?\)/g, "");
  const words = fold(query).split(/[^a-z0-9]+/).filter((w) => w.length > 2);
  for (const wiki of ["tr", "en"]) {
    const params = new URLSearchParams({
      action: "query", format: "json", origin: "*", generator: "search", gsrsearch: query, gsrlimit: "5",
      prop: "coordinates|pageimages", piprop: "thumbnail|name", pithumbsize: "640", colimit: "max", pilimit: "max",
    });
    const res = await fetch(`https://${wiki}.wikipedia.org/w/api.php?${params}`, signal ? { signal } : {});
    if (!res.ok) continue;
    const pages: any[] = Object.values((await res.json())?.query?.pages ?? {});
    const hit = pages.sort((a, b) => a.index - b.index).find((p) => {
      const c = p.coordinates?.[0];
      return p.thumbnail && c && haversine([lng, lat], [c.lon, c.lat]) <= 10 && words.some((w) => fold(p.title).includes(w));
    });
    // Dosya sayfası fotoğrafçıyı ve lisansı gösterir.
    if (hit) return { src: hit.thumbnail.source, page: `https://${wiki}.wikipedia.org/wiki/File:${encodeURIComponent(hit.pageimage)}` };
  }
  return null;
}
