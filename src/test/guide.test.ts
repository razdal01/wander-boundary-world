import { describe, expect, it } from "vitest";
import { READY_ROUTES, airportOf, daysOf, routePlaces, seasonOf, shareQuery, sharedIds, isRugged } from "@/lib/guide";
import { TURKEY_PROVINCES } from "@/lib/turkey-places";

describe("rehber", () => {
  it("her ilin havalimanı, mevsimi ve gün önerisi var", () => {
    for (const p of TURKEY_PROVINCES) {
      expect(airportOf(p.code).name, p.name).toBeTruthy();
      expect(seasonOf(p.code)).toBeTruthy();
      expect(daysOf(p.code)).toBeGreaterThan(0);
    }
  });
  it("hazır rotalardaki her durak veride var", () => {
    for (const r of READY_ROUTES) routePlaces(r).forEach((p, i) => expect(p, r.stops[i]).toBeTruthy());
  });
  it("paylaşım linki kimlikleri aynen taşır, özel pinleri atlar", () => {
    const ids = ["tr-c-34-a b,c&d", "custom-1", "food-vefa"];
    expect(sharedIds("?" + shareQuery(ids))).toEqual(["tr-c-34-a b,c&d", "food-vefa"]);
  });
  it("dağ uyarısı doğru yerlerde çıkar", () => {
    expect(isRugged("Nemrut Dağı", "Tarih")).toBe(true);
    expect(isRugged("Ayasofya", "Tarih")).toBe(false);
  });
});
