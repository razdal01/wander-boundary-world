import type { CircleLayerSpecification } from "maplibre-gl";
import { TIER_INFO } from "./tier";

export const PIN_LAYER: CircleLayerSpecification = {
  id: "pins",
  type: "circle",
  source: "pins",
  layout: { "circle-sort-key": ["-", 4, ["get", "t"]] },
  paint: {
    // Zoom must be the input of the outermost interpolation, not nested in multiplication.
    "circle-radius": [
      "interpolate", ["linear"], ["zoom"],
      1, ["match", ["get", "t"], 1, 5.6, 2, 4, 3.2],
      8, ["match", ["get", "t"], 1, 11.2, 2, 8, 6.4],
    ],
    "circle-color": ["match", ["get", "t"], 1, TIER_INFO[1].color, 2, TIER_INFO[2].color, TIER_INFO[3].color],
    "circle-stroke-color": "#ffffff",
    "circle-stroke-width": 2,
  },
};