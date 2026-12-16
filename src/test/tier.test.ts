import { describe, expect, it } from "vitest";
import { tierOf } from "@/lib/tier";
import { TURKEY_PLACES } from "@/lib/turkey-places";

describe("önem dereceleri", () => {
  it("Kapuzbaşı Şelaleleri kırmızı (1. derece)", () => {
    const p = TURKEY_PLACES.find((x) => x.name === "Kapuzbaşı Şelaleleri");
    expect(p && tierOf(p)).toBe(1);
  });
  it("Kayseri listesinde ilk yer Kapuzbaşı ile birlikte mavi ve yeşil yerler var", () => {
    const k = TURKEY_PLACES.filter((x) => x.province === "Kayseri");
    expect(k.some((x) => tierOf(x) === 3)).toBe(true);
    expect(k.some((x) => tierOf(x) === 2)).toBe(true);
  });
});
