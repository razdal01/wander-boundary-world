import { describe, expect, it, vi } from "vitest";
import { TURKEY_PLACES, TURKEY_PROVINCES } from "../lib/turkey-places";
import { fetchCountrySpots } from "../lib/geo";

describe("Türkiye discovery catalogue", () => {
  it("exceeds the previous 60-place ceiling", () => {
    expect(TURKEY_PLACES.length).toBeGreaterThan(60);
  });

  it("returns the complete Türkiye catalogue without a network dependency", async () => {
    const network = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Offline"));
    try {
      const places = await fetchCountrySpots("TR");
      expect(places).toEqual(TURKEY_PLACES);
      expect(network).not.toHaveBeenCalled();
    } finally {
      network.mockRestore();
    }
  });

  it("contains distinct places with coordinates inside Türkiye", () => {
    expect(new Set(TURKEY_PLACES.map((p) => p.id)).size).toBe(TURKEY_PLACES.length);
    expect(new Set(TURKEY_PLACES.map((p) => p.name)).size).toBe(TURKEY_PLACES.length);
    for (const place of TURKEY_PLACES) {
      expect(place.lng).toBeGreaterThan(25);
      expect(place.lng).toBeLessThan(45);
      expect(place.lat).toBeGreaterThan(35);
      expect(place.lat).toBeLessThan(43);
    }
  });

  it("lists all 81 provinces from 01 Adana to 81 Düzce", () => {
    expect(TURKEY_PROVINCES.map((p) => p.code)).toEqual(
      Array.from({ length: 81 }, (_, i) => String(i + 1).padStart(2, "0")),
    );
    expect(TURKEY_PROVINCES[0]).toEqual({ code: "01", name: "Adana" });
    expect(TURKEY_PROVINCES[80]).toEqual({ code: "81", name: "Düzce" });
  });

  it("keeps at least 30 places in every province and sorts by plate code", () => {
    // Çift kayıtlar ve gezilecek yer olmayanlar silindiği için eski 40 sınırı artık tutmuyor.
    expect(TURKEY_PLACES.length).toBeGreaterThan(4000);
    const covered = new Set(TURKEY_PLACES.map((p) => p.plate));
    expect(covered.size).toBe(81);
    for (const province of TURKEY_PROVINCES) {
      expect(TURKEY_PLACES.filter((p) => p.plate === province.code).length).toBeGreaterThanOrEqual(30);
    }
    const plates = TURKEY_PLACES.map((p) => p.plate);
    expect(plates).toEqual([...plates].sort());
    expect(TURKEY_PLACES[0]?.province).toBe("Adana");
    expect(TURKEY_PLACES.at(-1)?.province).toBe("Düzce");
  });

  it("expands the first stop, 01 Adana, to 40 places", () => {
    const adana = TURKEY_PLACES.filter((p) => p.plate === "01");
    expect(adana.length).toBeGreaterThanOrEqual(40);
    expect(adana.map((p) => p.name)).toEqual(expect.arrayContaining([
      "Sabancı Merkez Camii", "Adana Müzesi", "Yılankale", "Belemedik Tabiat Parkı",
    ]));
  });

  it("lists Kapuzbaşı Şelaleleri first among Kayseri places", () => {
    const kayseri = TURKEY_PLACES.filter((p) => p.province === "Kayseri");
    expect(kayseri[0]?.name).toBe("Kapuzbaşı Şelaleleri");
    expect(kayseri.length).toBeGreaterThanOrEqual(51);
  });
});
