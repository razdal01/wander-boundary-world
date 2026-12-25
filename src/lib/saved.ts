import { resolvePlaceId } from "./turkey-places";

type Named = { id?: string; name: string };

/** Kayıtlı "gidildi" işaretlerini güncel kimliklere çevirir (eski sıra numaraları, birleştirilen kayıtlar, eski özel pinler). */
export function restoreVisited(saved: string[], customPins: Named[]): string[] {
  return [...new Set(saved.map((key) => customPins.find((p) => p.name === key)?.id ?? resolvePlaceId(key)))];
}

/** Kayıtlı durak kimliklerini sırasını koruyarak yerlere çevirir; artık olmayanlar atlanır. */
export function restoreTrip<T extends Named>(saved: string[], places: T[]): T[] {
  const byId = new Map(places.map((p) => [p.id, p]));
  return [...new Set(saved.map(resolvePlaceId))].flatMap((id) => byId.get(id) ?? []);
}
