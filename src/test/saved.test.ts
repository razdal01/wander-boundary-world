import { describe, expect, it } from "vitest";
import { restoreTrip, restoreVisited } from "@/lib/saved";
import { fold } from "@/lib/search";
import { resolvePlaceId, TURKEY_PLACES } from "@/lib/turkey-places";

const id = (name: string) => TURKEY_PLACES.find((p) => p.name === name)!.id;

describe("kayıtlı işaretler ve rota", () => {
  it("eski sıra numaralı kimliği aynı yere çevirir", () => {
    // Eski sürümde ilk kayıt Ayasofya idi.
    expect(resolvePlaceId("tr-catalogue-0")).toBe(id("Ayasofya"));
  });
  it("kimlikler sıra numarası içermez", () => {
    expect(TURKEY_PLACES.filter((p) => /-\d+$/.test(p.id) && /^tr-(g|c|catalogue)-\d+$/.test(p.id))).toEqual([]);
  });
  it("rota sırasını korur, olmayan yeri atlar", () => {
    const saved = [id("Topkapı Sarayı"), "yok", id("Ayasofya")];
    expect(restoreTrip(saved, TURKEY_PLACES).map((p) => p.name)).toEqual(["Topkapı Sarayı", "Ayasofya"]);
  });
  it("eski özel pin işaretini yeni kimliğine taşır", () => {
    expect(restoreVisited(["Özel Nokta #1"], [{ id: "custom-0", name: "Özel Nokta #1" }])).toEqual(["custom-0"]);
  });
  it("Türkçe harfsiz arama eşleşir", () => {
    expect(fold("GÖREME Çarşısı Isparta")).toBe("goreme carsisi isparta");
  });
});
