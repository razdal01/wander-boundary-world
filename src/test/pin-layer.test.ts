import { describe, expect, it } from "vitest";
import { validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { PIN_LAYER } from "../lib/pin-layer";

describe("attraction point rendering", () => {
  it("accepts the tier-dependent radius at every zoom without rejecting the layer", () => {
    const errors = validateStyleMin({
      version: 8,
      sources: { pins: { type: "geojson", data: { type: "FeatureCollection", features: [] } } },
      layers: [PIN_LAYER],
    });
    expect(errors.map((error) => error.message)).toEqual([]);
  });
});