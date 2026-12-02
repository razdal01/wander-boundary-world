export type Lang = "tr" | "en" | "de" | "es";
export const LANGS: { code: Lang; label: string }[] = [
  { code: "tr", label: "TR" }, { code: "en", label: "EN" }, { code: "de", label: "DE" }, { code: "es", label: "ES" },
];

const tr = {
  welcomeQ: "Hangi ülkenin gezilecek yerlerini görmek istersiniz?", searchCountry: "Ülke ara…", exploreWorld: "🌍 Dünyayı serbest keşfet",
  world: "🌍 Dünya", spots: "gezi noktası", change: "Değiştir ▾", showMap: "Haritayı göster", places: "Yerler",
  title: "Küre Rehberi", subtitle: "Bir yere tıkla, harita oraya uçsun.", searchPlace: "Yer ara…", featured: "⭐ Öne çıkanlar (dünya)",
  provinceLabel: "İl il keşfet · 01–81", allProvinces: "Tüm iller", place: "yer", prevProv: "← Önceki il", nextProv: "Sonraki il →",
  loading: "Gezi noktaları yükleniyor… (büyük ülkelerde 10-30 sn sürebilir)", found: "gezi noktası bulundu", none: "Sonuç yok.",
  more: "Daha fazla göster", left: "yer kaldı", locating: "Konum alınıyor…", myLoc: "Konumuma git", backWorld: "🌍 Dünyaya dön",
  wiki: "Vikipedi'de oku ↗", routing: "Yol hesaplanıyor…", routeMe: "🧭 Konumumdan yol çiz", clear: "Temizle",
  car: "🚗 Araba", bike: "🚲 Bisiklet", foot: "🚶 Yürüyüş",
  tier1: "Mutlaka görülmeli", tier2: "Popüler & önemli", tier3: "Yerel keşif",
  "cat.Tümü": "Tümü", "cat.Tarih": "Tarih", "cat.Müze": "Müze", "cat.Doğa": "Doğa", "cat.Sahil": "Sahil", "cat.Şehir": "Şehir", "cat.Gezi": "Gezi",
  addTrip: "➕ Geziye ekle", inTrip: "✓ Gezide", trip: "Gezi rotam", tripEmpty: "Yer kartından “Geziye ekle” ile durak ekle.",
  total: "Toplam", stops: "durak", up: "Yukarı", down: "Aşağı", remove: "Kaldır", clearTrip: "Rotayı temizle", straight: "kuş uçuşu",
  ai: "✨ AI öneri", aiTitle: "Sana özel öneriler", aiHint: "İlgi alanlarını yaz: ör. “tarih, şelaleler, sakin köyler, 2 gün”",
  aiAsk: "Öner", aiThinking: "Düşünüyor…", aiErr: "Öneri alınamadı, biraz sonra tekrar dene.", aiCredits: "Yapay zeka kredisi bitti; çalışma alanı kredisi gerekiyor.",
  aiScope: "Şu an haritadaki yerlerden seçiyor.", aiNone: "Uygun yer bulunamadı, farklı ilgi alanları dene.",
};
type Dict = typeof tr;
export type Key = keyof Dict;

const en: Dict = {
  welcomeQ: "Which country's sights would you like to explore?", searchCountry: "Search country…", exploreWorld: "🌍 Explore the world freely",
  world: "🌍 World", spots: "places", change: "Change ▾", showMap: "Show map", places: "Places",
  title: "Globe Guide", subtitle: "Click a place and the map flies there.", searchPlace: "Search places…", featured: "⭐ Highlights (world)",
  provinceLabel: "Explore by province · 01–81", allProvinces: "All provinces", place: "places", prevProv: "← Previous", nextProv: "Next →",
  loading: "Loading places… (large countries can take 10-30 s)", found: "places found", none: "No results.",
  more: "Show more", left: "left", locating: "Locating…", myLoc: "Go to my location", backWorld: "🌍 Back to world",
  wiki: "Read on Wikipedia ↗", routing: "Calculating route…", routeMe: "🧭 Route from my location", clear: "Clear",
  car: "🚗 Car", bike: "🚲 Bike", foot: "🚶 Walk",
  tier1: "Must see", tier2: "Popular & notable", tier3: "Local find",
  "cat.Tümü": "All", "cat.Tarih": "History", "cat.Müze": "Museum", "cat.Doğa": "Nature", "cat.Sahil": "Beach", "cat.Şehir": "City", "cat.Gezi": "Sights",
  addTrip: "➕ Add to trip", inTrip: "✓ In trip", trip: "My trip", tripEmpty: "Add stops with “Add to trip” on a place card.",
  total: "Total", stops: "stops", up: "Up", down: "Down", remove: "Remove", clearTrip: "Clear trip", straight: "straight line",
  ai: "✨ AI picks", aiTitle: "Personal suggestions", aiHint: "Describe your interests: e.g. “history, waterfalls, quiet villages, 2 days”",
  aiAsk: "Suggest", aiThinking: "Thinking…", aiErr: "Couldn't get suggestions, try again shortly.", aiCredits: "AI credits ran out; workspace credits are needed.",
  aiScope: "Picks from the places currently on the map.", aiNone: "No matching places, try other interests.",
};
const de: Dict = {
  welcomeQ: "Welche Sehenswürdigkeiten welches Landes möchten Sie sehen?", searchCountry: "Land suchen…", exploreWorld: "🌍 Welt frei erkunden",
  world: "🌍 Welt", spots: "Orte", change: "Ändern ▾", showMap: "Karte zeigen", places: "Orte",
  title: "Globus-Guide", subtitle: "Klicke einen Ort an, die Karte fliegt hin.", searchPlace: "Orte suchen…", featured: "⭐ Highlights (Welt)",
  provinceLabel: "Nach Provinz · 01–81", allProvinces: "Alle Provinzen", place: "Orte", prevProv: "← Zurück", nextProv: "Weiter →",
  loading: "Orte werden geladen… (große Länder 10-30 s)", found: "Orte gefunden", none: "Keine Ergebnisse.",
  more: "Mehr anzeigen", left: "übrig", locating: "Standort wird ermittelt…", myLoc: "Zu meinem Standort", backWorld: "🌍 Zur Weltansicht",
  wiki: "Auf Wikipedia lesen ↗", routing: "Route wird berechnet…", routeMe: "🧭 Route von meinem Standort", clear: "Löschen",
  car: "🚗 Auto", bike: "🚲 Fahrrad", foot: "🚶 Zu Fuß",
  tier1: "Unbedingt sehen", tier2: "Beliebt & wichtig", tier3: "Lokaler Tipp",
  "cat.Tümü": "Alle", "cat.Tarih": "Geschichte", "cat.Müze": "Museum", "cat.Doğa": "Natur", "cat.Sahil": "Strand", "cat.Şehir": "Stadt", "cat.Gezi": "Sehenswert",
  addTrip: "➕ Zur Reise", inTrip: "✓ In Reise", trip: "Meine Reise", tripEmpty: "Füge Stopps über „Zur Reise“ auf einer Ortskarte hinzu.",
  total: "Gesamt", stops: "Stopps", up: "Hoch", down: "Runter", remove: "Entfernen", clearTrip: "Reise leeren", straight: "Luftlinie",
  ai: "✨ KI-Tipps", aiTitle: "Persönliche Vorschläge", aiHint: "Beschreibe deine Interessen: z. B. „Geschichte, Wasserfälle, ruhige Dörfer, 2 Tage“",
  aiAsk: "Vorschlagen", aiThinking: "Denkt nach…", aiErr: "Keine Vorschläge erhalten, bitte später erneut.", aiCredits: "KI-Guthaben aufgebraucht; Workspace-Guthaben nötig.",
  aiScope: "Wählt aus den Orten auf der Karte.", aiNone: "Keine passenden Orte, versuche andere Interessen.",
};
const es: Dict = {
  welcomeQ: "¿Qué país quieres explorar?", searchCountry: "Buscar país…", exploreWorld: "🌍 Explorar el mundo libremente",
  world: "🌍 Mundo", spots: "lugares", change: "Cambiar ▾", showMap: "Ver mapa", places: "Lugares",
  title: "Guía del Globo", subtitle: "Toca un lugar y el mapa vuela allí.", searchPlace: "Buscar lugares…", featured: "⭐ Destacados (mundo)",
  provinceLabel: "Por provincia · 01–81", allProvinces: "Todas las provincias", place: "lugares", prevProv: "← Anterior", nextProv: "Siguiente →",
  loading: "Cargando lugares… (países grandes 10-30 s)", found: "lugares encontrados", none: "Sin resultados.",
  more: "Mostrar más", left: "restantes", locating: "Localizando…", myLoc: "Ir a mi ubicación", backWorld: "🌍 Volver al mundo",
  wiki: "Leer en Wikipedia ↗", routing: "Calculando ruta…", routeMe: "🧭 Ruta desde mi ubicación", clear: "Borrar",
  car: "🚗 Coche", bike: "🚲 Bici", foot: "🚶 A pie",
  tier1: "Imprescindible", tier2: "Popular e importante", tier3: "Descubrimiento local",
  "cat.Tümü": "Todo", "cat.Tarih": "Historia", "cat.Müze": "Museo", "cat.Doğa": "Naturaleza", "cat.Sahil": "Playa", "cat.Şehir": "Ciudad", "cat.Gezi": "Visitas",
  addTrip: "➕ Añadir al viaje", inTrip: "✓ En el viaje", trip: "Mi viaje", tripEmpty: "Añade paradas con “Añadir al viaje” en una ficha.",
  total: "Total", stops: "paradas", up: "Subir", down: "Bajar", remove: "Quitar", clearTrip: "Vaciar viaje", straight: "en línea recta",
  ai: "✨ IA sugiere", aiTitle: "Sugerencias para ti", aiHint: "Escribe tus intereses: p. ej. “historia, cascadas, pueblos tranquilos, 2 días”",
  aiAsk: "Sugerir", aiThinking: "Pensando…", aiErr: "No se pudieron obtener sugerencias, inténtalo luego.", aiCredits: "Se agotaron los créditos de IA del espacio de trabajo.",
  aiScope: "Elige entre los lugares del mapa.", aiNone: "No hay lugares adecuados, prueba otros intereses.",
};
export const DICTS: Record<Lang, Dict> = { tr, en, de, es };
export const makeT = (lang: Lang) => (k: Key) => DICTS[lang][k];
