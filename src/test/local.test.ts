import { describe, expect, it } from "vitest";
import { ACCESS, FESTIVALS, SOUVENIRS, nearbyUrl } from "@/lib/local";
import { parseCoords } from "@/lib/geocode";
import { TURKEY_PLACES, TURKEY_PROVINCES } from "@/lib/turkey-places";

describe("yerel bilgiler", () => {
  it("81 ilin hediyeliği var, festivaller geçerli", () => {
    for (const p of TURKEY_PROVINCES) expect(SOUVENIRS[p.code], p.name).toBeTruthy();
    for (const f of FESTIVALS) { expect(SOUVENIRS[f.plate]).toBeTruthy(); expect(f.month).toBeGreaterThanOrEqual(1); expect(f.month).toBeLessThanOrEqual(12); }
  });
  it("erişilebilirlik notları var olan yerlere bağlı", () => {
    for (const key of Object.keys(ACCESS)) {
      const [plate, name] = key.split(":");
      expect(TURKEY_PLACES.some((p) => p.plate === plate && p.name === name), key).toBe(true);
    }
  });
  it("Güvercinada Kalesi Aydın'da", () => {
    expect(TURKEY_PLACES.find((p) => p.name === "Güvercinada Kalesi")?.plate).toBe("09");
  });
  it("yazılan koordinat okunur", () => {
    expect(parseCoords("37.86, 27.25")).toMatchObject({ lat: 37.86, lng: 27.25 });
    expect(parseCoords("Kuşadası")).toBeNull();
    expect(parseCoords("95, 200")).toBeNull();
  });
  it("arama bağlantısı kodlanır", () => {
    expect(nearbyUrl("umumi tuvalet", 1, 2)).toContain("umumi%20tuvalet/@1,2,15z");
  });
});
