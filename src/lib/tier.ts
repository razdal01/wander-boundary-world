export type Tier = 1 | 2 | 3;
export const TIER_INFO: Record<Tier, { label: string; color: string }> = {
  1: { label: "Mutlaka görülmeli", color: "#dc2626" },
  2: { label: "Popüler & önemli", color: "#2563eb" },
  3: { label: "Yerel keşif", color: "#16a34a" },
};
const MUST_SEE = ["kapuzbaşı", "kayseri kalesi", "erciyes", "ayasofya", "topkapı", "efes", "pamukkale", "göreme", "nemrut", "göbeklitepe", "sümela", "safranbolu", "ani ", "truva", "aspendos", "ishak paşa", "hasankeyf", "mevlana", "anıtkabir", "kapadokya", "sultanahmet", "hierapolis", "bergama", "zeugma", "divriği", "çatalhöyük", "hattuşa", "uzungöl"];
export function tierOf(p: { id?: string; name: string }): Tier {
  // Parantez içindeki ilçe adı ("(Pamukkale İlçesi)") puanlamaya katılmaz; eşleşme kelime başından yapılır
  // ("Bani", "Cerebani" gibi adlar "ani" sayılmasın).
  const n = " " + p.name.replace(/\s*\(.*?\)/g, "").toLocaleLowerCase("tr") + " ";
  if (MUST_SEE.some((k) => n.includes(" " + k))) return 1;
  const id = p.id ?? "";
  if (id.startsWith("custom-")) return 3;
  if (!id) return 1; // dünya öne çıkanları
  if (id.startsWith("tr-g")) return 3;
  if (id.startsWith("tr-") || id.startsWith("fb-")) return 2;
  return 3;
}
