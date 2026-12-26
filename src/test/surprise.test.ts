import { describe, expect, it } from "vitest";
import { sunTimes, trTime } from "@/lib/sun";
import { parseNearby } from "@/lib/discover";
import { nextRankAt, rankOf, stampedPlates } from "@/lib/passport";

describe("sürpriz özellikler", () => {
  it("İstanbul'da 26 Aralık güneş saatleri yaklaşık doğru", () => {
    const { rise, set } = sunTimes(new Date("2026-12-26T09:00:00Z"), 41.01, 28.97);
    const minutes = (d: Date) => Number(trTime(d).slice(0, 2)) * 60 + Number(trTime(d).slice(3));
    expect(Math.abs(minutes(rise) - (8 * 60 + 28))).toBeLessThan(5);
    expect(Math.abs(minutes(set) - (17 * 60 + 45))).toBeLessThan(5);
  });
  it("pasaport il damgalarını sayar", () => {
    const got = stampedPlates(new Set(["a", "b"]), [{ id: "a", plate: "34" }, { id: "b", plate: "34" }, { id: "c", plate: "06" }]);
    expect([...got]).toEqual(["34"]);
    expect(rankOf(0)).toBe("rank0"); expect(rankOf(10)).toBe("rank2"); expect(rankOf(81)).toBe("rank5");
    expect(nextRankAt(10)).toBe(30); expect(nextRankAt(81)).toBeNull();
  });
  it("Vikipedi yanıtından koordinatlı maddeler alınır", () => {
    const list = parseNearby({ query: { pages: { 1: { pageid: 1, title: "A", index: 2, coordinates: [{ lat: 1, lon: 2 }] }, 2: { pageid: 2, title: "B", index: 1 } } } });
    expect(list).toEqual([{ id: 1, title: "A", lat: 1, lng: 2, about: "" }]);
    expect(parseNearby({})).toEqual([]);
  });
});
