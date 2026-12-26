// Gezgin pasaportu: "gidildi" işaretlerinden il damgaları.
export function stampedPlates(visited: Set<string>, places: { id?: string; plate?: string }[]): Set<string> {
  const out = new Set<string>();
  for (const p of places) if (p.plate && p.id && visited.has(p.id)) out.add(p.plate);
  return out;
}
const RANKS = [[81, "rank5"], [60, "rank4"], [30, "rank3"], [10, "rank2"], [1, "rank1"], [0, "rank0"]] as const;
export const rankOf = (count: number) => RANKS.find(([min]) => count >= min)![1];
export const nextRankAt = (count: number) => [...RANKS].reverse().find(([min]) => min > count)?.[0] ?? null;

// İl kupaları: o ildeki yerlerin ne kadarı gezildi.
export type Progress = { done: number; total: number };
export function provinceProgress(visited: Set<string>, places: { id?: string; plate?: string }[]): Map<string, Progress> {
  const out = new Map<string, Progress>();
  for (const p of places) {
    if (!p.plate || !p.id) continue;
    const e = out.get(p.plate) ?? { done: 0, total: 0 };
    e.total++;
    if (visited.has(p.id)) e.done++;
    out.set(p.plate, e);
  }
  return out;
}
export const CUPS = [
  { at: 25, icon: "🥉", key: "cupBronze" },
  { at: 50, icon: "🥈", key: "cupSilver" },
  { at: 75, icon: "🥇", key: "cupGold" },
  { at: 100, icon: "🏆", key: "cupPlatinum" },
] as const;
export const percent = (p?: Progress) => (p && p.total ? Math.floor((p.done / p.total) * 100) : 0);
export const cupOf = (p?: Progress) => [...CUPS].reverse().find((c) => percent(p) >= c.at) ?? null;
export function nextCup(p: Progress) {
  const cup = CUPS.find((c) => percent(p) < c.at);
  return cup ? { ...cup, need: Math.ceil((p.total * cup.at) / 100) - p.done } : null;
}
