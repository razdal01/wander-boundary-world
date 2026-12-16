import { describe, expect, it } from "vitest";
import { tripLegs, moveItem } from "@/lib/trip";

describe("gezi rotası", () => {
  it("her ardışık durak çifti için mesafe verir ve toplar", () => {
    const ankara = { lng: 32.85, lat: 39.93 }, istanbul = { lng: 28.98, lat: 41.01 }, izmir = { lng: 27.14, lat: 38.42 };
    const r = tripLegs([ankara, istanbul, izmir]);
    expect(r.legs).toHaveLength(2);
    expect(r.legs[0]).toBeGreaterThan(330); expect(r.legs[0]).toBeLessThan(370);
    expect(r.total).toBeCloseTo((r.legs[0] ?? 0) + (r.legs[1] ?? 0));
  });
  it("tek durakta mesafe sıfırdır", () => {
    expect(tripLegs([{ lng: 1, lat: 1 }]).total).toBe(0);
  });
  it("durak sırası değiştirilebilir", () => {
    expect(moveItem(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    expect(moveItem(["a", "b"], 0, -1)).toEqual(["a", "b"]);
  });
});
