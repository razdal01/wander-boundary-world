import { describe, expect, it } from "vitest";
import { cupOf, nextCup, provinceProgress } from "@/lib/passport";

const places = ["a", "b", "c", "d"].map((id) => ({ id, plate: "34" }));
const at = (...ids: string[]) => provinceProgress(new Set(ids), places).get("34")!;

describe("il kupaları", () => {
  it("ilerlemeyi ve kupayı hesaplar", () => {
    expect(at()).toEqual({ done: 0, total: 4 });
    expect(cupOf(at())).toBeNull();
    expect(cupOf(at("a"))?.key).toBe("cupBronze");
    expect(cupOf(at("a", "b", "c", "d"))?.key).toBe("cupPlatinum");
    expect(nextCup(at("a"))).toMatchObject({ key: "cupSilver", need: 1 });
    expect(nextCup(at("a", "b", "c", "d"))).toBeNull();
  });
});
