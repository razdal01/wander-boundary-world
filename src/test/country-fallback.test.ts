import { describe, expect, it, vi } from "vitest";
import { COUNTRY_FALLBACK } from "../lib/country-fallback";
import { COUNTRIES, fetchCountrySpots } from "../lib/geo";

describe("her ülke için en az bir gezilecek yer", () => {
  it("yedek katalog listedeki her ülkeyi kapsar", () => {
    for (const c of COUNTRIES) {
      expect(COUNTRY_FALLBACK[c.code]?.length ?? 0, c.code).toBeGreaterThanOrEqual(1);
    }
  });

  it("servis kapalıyken bile küçük bir ülke en az bir yer döndürür", async () => {
    const network = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Offline"));
    try {
      const spots = await fetchCountrySpots("TV"); // Tuvalu
      expect(spots.length).toBeGreaterThanOrEqual(1);
      expect(spots[0]?.name).toBe("Funafuti Lagünü");
    } finally {
      network.mockRestore();
    }
  });

  it("katalog koordinatları geçerli dünya sınırları içinde", () => {
    for (const [code, spots] of Object.entries(COUNTRY_FALLBACK)) {
      for (const s of spots) {
        expect(s.lng, code).toBeGreaterThanOrEqual(-180);
        expect(s.lng, code).toBeLessThanOrEqual(180);
        expect(s.lat, code).toBeGreaterThanOrEqual(-90);
        expect(s.lat, code).toBeLessThanOrEqual(90);
      }
    }
  });
});
