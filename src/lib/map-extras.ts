// 3 boyutlu dağlar (açık yükseklik karoları) ve il/ilçe sınırları (OpenFreeMap karolarındaki "boundary" katmanı).
import type * as maplibregl from "maplibre-gl";

const DEM = {
  type: "raster-dem" as const,
  tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],
  encoding: "terrarium" as const,
  tileSize: 256,
  maxzoom: 14,
  attribution: '<a href="https://registry.opendata.aws/terrain-tiles" target="_blank" rel="noreferrer">Terrain Tiles</a>',
};

export function applyTerrain(m: maplibregl.Map, on: boolean) {
  // 3 boyutlu binalar da ekran kartını yorar; yalnızca 3B açıkken çizilir.
  for (const l of m.getStyle().layers) {
    if (l.type === "fill-extrusion") m.setLayoutProperty(l.id, "visibility", on ? "visible" : "none");
  }
  if (on) {
    // Kabartma ve gölgelendirme için ayrı kaynaklar MapLibre'nin önerisidir.
    if (!m.getSource("dem")) m.addSource("dem", DEM);
    if (!m.getSource("dem-shade")) m.addSource("dem-shade", DEM);
    if (!m.getLayer("hillshade")) {
      const firstLabel = m.getStyle().layers.find((l) => l.type === "symbol")?.id;
      m.addLayer({ id: "hillshade", type: "hillshade", source: "dem-shade", paint: { "hillshade-exaggeration": 0.35 } }, firstLabel);
    }
    m.setTerrain({ source: "dem", exaggeration: 1.4 });
  } else {
    m.setTerrain(null);
    if (m.getLayer("hillshade")) m.removeLayer("hillshade");
  }
}

// Net görüntü: Esri World Imagery. .env.local dosyasına VITE_ARCGIS_KEY=... yazılınca kullanılır.
// Anahtar tarayıcıda görünür; ArcGIS panelinden yalnızca kendi site adreslerine kısıtlayın.
const ARCGIS_KEY: string | undefined = import.meta.env?.["VITE_ARCGIS_KEY"];

const SATELLITE = ARCGIS_KEY
  ? {
      type: "raster" as const,
      tiles: [`https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?token=${ARCGIS_KEY}`],
      tileSize: 256,
      maxzoom: 19,
      attribution: "Powered by Esri | Esri, Maxar, Earthstar Geographics, and the GIS User Community",
    }
  : {
      // Anahtar yoksa: Sentinel-2 cloudless 2016 (EOX), CC BY 4.0. Yakından bulanıktır.
      type: "raster" as const,
      tiles: ["https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg"],
      tileSize: 256,
      maxzoom: 14,
      attribution: '<a href="https://cloudless.eox.at" target="_blank" rel="noreferrer">EOxCloudless</a> by EOX (CC BY 4.0; Copernicus Sentinel 2016)',
    };

export function applySatellite(m: maplibregl.Map, on: boolean) {
  if (!on) {
    if (m.getLayer("satellite")) m.removeLayer("satellite");
    return;
  }
  if (!m.getSource("satellite")) m.addSource("satellite", SATELLITE);
  if (!m.getLayer("satellite")) {
    // Yazılar, sınırlar, rota ve noktalar uydunun üstünde kalır.
    const layers = m.getStyle().layers;
    const above = layers.find((l) => l.type === "symbol" || l.id.startsWith("border-") || l.id.startsWith("route") || l.id === "trip-line" || l.id === "pins");
    m.addLayer({ id: "satellite", type: "raster", source: "satellite" }, above?.id);
  }
}

export function applyBorders(m: maplibregl.Map, on: boolean, dark: boolean) {
  if (!m.getSource("openmaptiles")) return;
  const color = dark ? "#5eead4" : "#0f5e75";
  const levels = [
    { id: "border-district", level: 6, minzoom: 8, width: 0.9, dash: [2, 2] },
    { id: "border-province", level: 4, minzoom: 5, width: 1.8, dash: [1, 0] },
  ];
  for (const b of levels) {
    if (!m.getLayer(b.id)) {
      m.addLayer({
        id: b.id, type: "line", source: "openmaptiles", "source-layer": "boundary", minzoom: b.minzoom,
        filter: ["all", ["==", ["get", "admin_level"], b.level], ["!=", ["get", "maritime"], 1]],
        paint: { "line-color": color, "line-width": b.width, "line-dasharray": b.dash, "line-opacity": 0.8 },
      }, m.getLayer("pins") ? "pins" : undefined);
    }
    m.setPaintProperty(b.id, "line-color", color);
    m.setLayoutProperty(b.id, "visibility", on ? "visible" : "none");
  }
}
