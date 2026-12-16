import { haversine } from "./geo";

export type Stop = { lng: number; lat: number };

/** Ardışık duraklar arasındaki kuş uçuşu mesafeler (km) ve toplam. */
export function tripLegs(stops: Stop[]): { legs: number[]; total: number } {
  const legs: number[] = [];
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1]!, b = stops[i]!;
    legs.push(haversine([a.lng, a.lat], [b.lng, b.lat]));
  }
  return { legs, total: legs.reduce((s, x) => s + x, 0) };
}

export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = [...list];
  const [it] = next.splice(from, 1);
  next.splice(to, 0, it as T);
  return next;
}
