export type Lang = "tr" | "en";
export const LANGS: { code: Lang; label: string }[] = [
  { code: "tr", label: "TR" }, { code: "en", label: "EN" },
];

const tr = {
  welcomeQ: "Hangi ülkenin gezilecek yerlerini görmek istersiniz?", searchCountry: "Ülke ara…", exploreWorld: "🌍 Dünyayı serbest keşfet",
  world: "🌍 Dünya", spots: "gezi noktası", change: "Değiştir ▾", showMap: "Haritayı göster", places: "Yerler",
  title: "Türkiye Rehberi", subtitle: "Türkiye'nin 81 ilinde gezilecek yerler.", searchPlace: "Yer ara…", featured: "⭐ Öne çıkanlar (dünya)",
  provinceLabel: "İl il keşfet · 01–81", allProvinces: "Tüm iller", place: "yer", prevProv: "← Önceki il", nextProv: "Sonraki il →",
  loading: "Gezi noktaları yükleniyor… (büyük ülkelerde 10-30 sn sürebilir)", found: "gezi noktası bulundu", none: "Sonuç yok.",
  more: "Daha fazla göster", left: "yer kaldı", locating: "Konum alınıyor…", myLoc: "Konumuma git", backWorld: "🇹🇷 Tüm Türkiye",
  wiki: "Vikipedi'de oku ↗", routing: "Yol hesaplanıyor…", routeMe: "🧭 Konumumdan yol çiz", clear: "Temizle",
  car: "🚗 Araba", bike: "🚲 Bisiklet", foot: "🚶 Yürüyüş",
  tier1: "Mutlaka görülmeli", tier2: "Popüler & önemli", tier3: "Yerel keşif",
  "cat.Tümü": "Tümü", "cat.Tarih": "Tarih", "cat.Müze": "Müze", "cat.Doğa": "Doğa", "cat.Sahil": "Sahil", "cat.Şehir": "Şehir", "cat.Gezi": "Gezi",
  addTrip: "➕ Geziye ekle", inTrip: "✓ Gezide", trip: "Gezi rotam", tripEmpty: "Yer kartından “Geziye ekle” ile durak ekle.",
  total: "Toplam", stops: "durak", up: "Yukarı", down: "Aşağı", remove: "Kaldır", clearTrip: "Rotayı temizle", straight: "kuş uçuşu",
  visited: "✓ Gidildi işaretle", unvisited: "Gidilmedi", visitedTab: "Gezilenler",
  customPin: "📍 Haritaya Pin Ekle", customPinPrompt: "Haritada tıkladığın yere özel pin eklenecek ve başlangıç noktası yapılabilecek.",
  theme: "Tema", light: "Aydınlık", dark: "Karanlık", dataSaver: "Veri Tasarrufu", dataSaverDesc: "Sadece seçili ili / önemli yerleri yükle",
  ai: "✨ AI öneri", aiTitle: "Sana özel öneriler", aiHint: "İlgi alanlarını yaz: ör. “tarih, şelaleler, sakin köyler, 2 gün”",
  aiAsk: "Öner", aiThinking: "Düşünüyor…", aiErr: "Öneri alınamadı, biraz sonra tekrar dene.", aiCredits: "Yapay zeka kredisi bitti; çalışma alanı kredisi gerekiyor.",
  aiScope: "Şu an haritadaki yerlerden seçiyor.", aiNone: "Uygun yer bulunamadı, farklı ilgi alanları dene.",
};
type Dict = typeof tr;
export type Key = keyof Dict;

const en: Dict = {
  welcomeQ: "Which country's sights would you like to explore?", searchCountry: "Search country…", exploreWorld: "🌍 Explore the world freely",
  world: "🌍 World", spots: "places", change: "Change ▾", showMap: "Show map", places: "Places",
  title: "Türkiye Guide", subtitle: "Places to visit across all 81 provinces of Türkiye.", searchPlace: "Search places…", featured: "⭐ Highlights (world)",
  provinceLabel: "Explore by province · 01–81", allProvinces: "All provinces", place: "places", prevProv: "← Previous", nextProv: "Next →",
  loading: "Loading places… (large countries can take 10-30 s)", found: "places found", none: "No results.",
  more: "Show more", left: "left", locating: "Locating…", myLoc: "Go to my location", backWorld: "🇹🇷 All of Türkiye",
  wiki: "Read on Wikipedia ↗", routing: "Calculating route…", routeMe: "🧭 Route from my location", clear: "Clear",
  car: "🚗 Car", bike: "🚲 Bike", foot: "🚶 Walk",
  tier1: "Must see", tier2: "Popular & notable", tier3: "Local find",
  "cat.Tümü": "All", "cat.Tarih": "History", "cat.Müze": "Museum", "cat.Doğa": "Nature", "cat.Sahil": "Beach", "cat.Şehir": "City", "cat.Gezi": "Sights",
  addTrip: "➕ Add to trip", inTrip: "✓ In trip", trip: "My trip", tripEmpty: "Add stops with “Add to trip” on a place card.",
  total: "Total", stops: "stops", up: "Up", down: "Down", remove: "Remove", clearTrip: "Clear trip", straight: "straight line",
  visited: "✓ Mark visited", unvisited: "Not visited", visitedTab: "Visited places",
  customPin: "📍 Add Custom Pin", customPinPrompt: "Click on map to add a custom pin and use as starting point.",
  theme: "Theme", light: "Light", dark: "Dark", dataSaver: "Data Saver", dataSaverDesc: "Load only selected province / key places",
  ai: "✨ AI picks", aiTitle: "Personal suggestions", aiHint: "Describe your interests: e.g. “history, waterfalls, quiet villages, 2 days”",
  aiAsk: "Suggest", aiThinking: "Thinking…", aiErr: "Couldn't get suggestions, try again shortly.", aiCredits: "AI credits ran out; workspace credits are needed.",
  aiScope: "Picks from the places currently on the map.", aiNone: "No matching places, try other interests.",
};
export const DICTS: Record<Lang, Dict> = { tr, en };
export const makeT = (lang: Lang) => (k: Key) => DICTS[lang][k];
