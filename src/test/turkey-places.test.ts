import { describe, expect, it, vi } from "vitest";
import { TURKEY_PLACES } from "../lib/turkey-places";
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
});