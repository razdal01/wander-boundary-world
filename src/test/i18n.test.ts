import { describe, expect, it } from "vitest";
import { DICTS } from "@/lib/i18n";

describe("diller", () => {
  it("dört dilin hepsi Türkçedeki her metni içerir", () => {
    const keys = Object.keys(DICTS.tr);
    for (const d of Object.values(DICTS)) for (const k of keys) expect((d as Record<string, string>)[k]).toBeTruthy();
    expect(Object.keys(DICTS)).toEqual(["tr", "en", "de", "es"]);
  });
});
