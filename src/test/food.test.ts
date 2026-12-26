import { describe, expect, it } from "vitest";
import { FOOD_PLACES, PROVINCE_FOOD, foodSearchUrl } from "@/lib/food";
import { TURKEY_PROVINCES } from "@/lib/turkey-places";

describe("yemek verisi", () => {
  it("81 ilin hepsinde yemek var", () => {
    for (const p of TURKEY_PROVINCES) expect(PROVINCE_FOOD[p.code], p.name).toBeTruthy();
    expect(Object.keys(PROVINCE_FOOD)).toHaveLength(81);
  });
  it("duraklar benzersiz, Türkiye içinde ve iliyle uyumlu", () => {
    expect(new Set(FOOD_PLACES.map((p) => p.id)).size).toBe(FOOD_PLACES.length);
    for (const p of FOOD_PLACES) {
      expect(TURKEY_PROVINCES.find((x) => x.code === p.plate)?.name).toBe(p.country);
      expect(p.lat).toBeGreaterThan(35.8); expect(p.lat).toBeLessThan(42.2);
      expect(p.lng).toBeGreaterThan(25.6); expect(p.lng).toBeLessThan(44.9);
    }
  });
  it("harita araması noktayı merkeze alır", () => {
    expect(foodSearchUrl(41, 29, false)).toBe("https://www.google.com/maps/search/restoran/@41,29,15z");
  });
});
