// Yöresel yemekler (plaka koduna göre) ve tarihi lezzet durakları.
export const PROVINCE_FOOD: Record<string, string> = {
  "01": "Adana kebap, şalgam, ciğer kebabı, bici bici", "02": "Adıyaman çiğ köftesi, basalla, hıtap",
  "03": "Afyon kaymağı, sucuk, ekmek kadayıfı", "04": "Abdigör köftesi, selekeli",
  "05": "Keşkek, yaprak sarması, Amasya çöreği", "06": "Ankara tava, Beypazarı kurusu, Ankara simidi",
  "07": "Piyaz, şiş köfte, tahinli kabak tatlısı", "08": "Laz böreği, muhlama, Artvin balı",
  "09": "Aydın inciri, çöp şiş, yuvarlama", "10": "Höşmerim, Ayvalık tostu, zeytinyağlılar",
  "11": "Bozüyük kebabı, Pazaryeri helvası", "12": "Bingöl balı, gulik, mastuva",
  "13": "Büryan kebabı, Bitlis köftesi", "14": "Mengen yemekleri, kedi batmaz, Bolu patates ekmeği",
  "15": "Burdur şiş köftesi, ceviz ezmesi", "16": "İskender kebap, İnegöl köfte, kestane şekeri",
  "17": "Peynir helvası, Ezine peyniri, sardalya", "18": "Yaren güveci, Çankırı yaprak dolması",
  "19": "Çorum leblebisi, İskilip dolması", "20": "Denizli kebabı, tandır",
  "21": "Ciğer kebabı, kaburga dolması, Diyarbakır karpuzu", "22": "Tava ciğeri, badem ezmesi",
  "23": "Harput köfte, orcik şekeri", "24": "Erzincan tulum peyniri, kemah leblebisi",
  "25": "Cağ kebabı, kadayıf dolması", "26": "Çibörek, met helvası",
  "27": "Baklava, beyran, ali nazik, katmer", "28": "Fındık, karalahana çorbası, Görele pidesi",
  "29": "Pestil, köme, siron", "30": "Doğaba, keledoş",
  "31": "Künefe, tepsi kebabı, humus", "32": "Isparta kebabı, gül reçeli",
  "33": "Tantuni, cezerye, kerebiç", "34": "Balık ekmek, boza, köfte, muhallebi çeşitleri",
  "35": "Boyoz, kumru, İzmir köfte", "36": "Kars kaşarı, gravyer, kaz eti",
  "37": "Etli ekmek, banduma, çekme helva", "38": "Mantı, pastırma, sucuk, yağlama",
  "39": "Kırklareli köftesi, hardaliye", "40": "Kırşehir çullaması, Kaman cevizi",
  "41": "Pişmaniye", "42": "Etli ekmek, fırın kebabı, höşmerim",
  "43": "Tosunum, cimcik", "44": "Malatya kayısısı, kağıt kebabı, analı kızlı",
  "45": "Manisa kebabı, mesir macunu", "46": "Maraş dondurması, Maraş tarhanası",
  "47": "İkbebet, kaburga dolması, Süryani çöreği", "48": "Çökertme kebabı, keşkek, çam balı",
  "49": "Muş köftesi, keledoş", "50": "Testi kebabı, Kapadokya üzümü",
  "51": "Niğde tava, Niğde gazozu", "52": "Ordu fındığı, melocan kavurması, Ordu pidesi",
  "53": "Muhlama, karalahana, Rize simidi, çay", "54": "Islama köfte, kabak tatlısı",
  "55": "Bafra pidesi, kaz tiridi", "56": "Büryan, perde pilavı",
  "57": "Sinop mantısı, nokul", "58": "Sivas köftesi, madımak",
  "59": "Tekirdağ köftesi, peynir helvası", "60": "Tokat kebabı, yaprak sarması",
  "61": "Akçaabat köftesi, Trabzon pidesi, hamsi", "62": "Babuko, zerefet",
  "63": "Urfa kebabı, çiğ köfte, şıllık tatlısı", "64": "Tarhana, döndürme kebabı",
  "65": "Van kahvaltısı, otlu peynir, murtuğa", "66": "Testi kebabı, arabaşı",
  "67": "Devrek simidi, beyaz baklava", "68": "Aksaray tava",
  "69": "Tel helva, lor dolması", "70": "Batırık, arabaşı",
  "71": "Keskin tava", "72": "Perde pilavı, büryan",
  "73": "Şırnak tava, serbidev", "74": "Pumpum çorbası, Amasra salatası",
  "75": "Ardahan balı, kaşar, kaz eti", "76": "Taş köfte, bozbaş",
  "77": "Yalova sütlüsü", "78": "Safranbolu lokumu, kuyu kebabı",
  "79": "Kilis tava, cennet çamuru", "80": "Osmaniye yer fıstığı, tirşik",
  "81": "Melengücceği tatlısı, Düzce köftesi",
};

export type FoodPlace = {
  id: string; name: string; country: string; category: "Lezzet"; plate: string;
  lng: number; lat: number; note: string; noteEn: string;
};
const f = (id: string, name: string, province: string, plate: string, lat: number, lng: number, note: string, noteEn: string): FoodPlace =>
  ({ id: `food-${id}`, name, country: province, category: "Lezzet", plate, lat, lng, note, noteEn });

// Koordinatlar yaklaşıktır. Gitmeden önce çalışma saatine bakın.
export const FOOD_PLACES: FoodPlace[] = [
  f("vefa", "Vefa Bozacısı", "İstanbul", "34", 41.0158, 28.9603, "1876'dan beri boza.", "Serving boza since 1876."),
  f("pandeli", "Pandeli", "İstanbul", "34", 41.0166, 28.971, "1901'de kurulan, Mısır Çarşısı içindeki çinili lokanta.", "Tiled restaurant inside the Spice Bazaar, founded in 1901."),
  f("haci-abdullah", "Hacı Abdullah Lokantası", "İstanbul", "34", 41.0357, 28.9797, "Beyoğlu'nda Osmanlı mutfağı ve ev yemekleri.", "Ottoman and home-style cooking in Beyoğlu."),
  f("sultanahmet-koftecisi", "Tarihi Sultanahmet Köftecisi", "İstanbul", "34", 41.0081, 28.9759, "Divanyolu'nda köfte ve piyaz.", "Meatballs and bean salad on Divanyolu."),
  f("iskender", "Kebapçı İskender", "Bursa", "16", 40.1838, 29.067, "İskender kebabın doğduğu aile işletmelerinden.", "One of the family houses where İskender kebab was born."),
  f("koza-han", "Koza Han", "Bursa", "16", 40.1847, 29.0631, "Tarihi ipek hanı; avlusunda çay molası.", "Historic silk caravanserai with tea in the courtyard."),
  f("imam-cagdas", "İmam Çağdaş", "Gaziantep", "27", 37.0628, 37.3826, "Kebap ve baklavasıyla bilinen köklü lokanta.", "Long-standing house known for kebab and baklava."),
  f("bakircilar", "Bakırcılar Çarşısı", "Gaziantep", "27", 37.0622, 37.3839, "Bakır ustaları ve yöresel lezzet dükkânları.", "Coppersmiths and local food shops."),
  f("gumruk-hani", "Gümrük Hanı", "Şanlıurfa", "63", 37.1496, 38.793, "Tarihi han avlusunda mırra ve menengiç kahvesi.", "Mırra and terebinth coffee in a historic courtyard."),
  f("van-kahvalti", "Kahvaltıcılar Çarşısı", "Van", "65", 38.5012, 43.3795, "Van kahvaltısı yapılan dükkânların toplandığı sokak.", "A street of shops serving the Van breakfast."),
  f("kizlaragasi", "Kızlarağası Hanı (Kemeraltı)", "İzmir", "35", 38.4187, 27.1326, "Kemeraltı'nda han; kumda kahve, çevresinde boyoz ve kumru.", "Caravanserai in Kemeraltı; sand-brewed coffee, boyoz and kumru nearby."),
  f("kazancilar", "Kazancılar Çarşısı", "Adana", "01", 36.9862, 35.3325, "Kebap ve ciğer ocaklarıyla bilinen çarşı.", "Market known for kebab and liver grills."),
  f("ikbal", "İkbal Lokantası", "Afyonkarahisar", "03", 38.7567, 30.5387, "Kaymak ve yöresel yemekleriyle bilinen köklü lokanta.", "Long-standing restaurant known for kaymak and local dishes."),
  f("haci-bekir", "Ali Muhiddin Hacı Bekir", "İstanbul", "34", 41.0175, 28.9735, "1777'den beri lokum ve akide şekeri.", "Lokum and hard candy since 1777."),
  f("hafiz-mustafa", "Hafız Mustafa 1864", "İstanbul", "34", 41.015, 28.975, "Sirkeci'de baklava, lokum ve muhallebi.", "Baklava, lokum and puddings in Sirkeci."),
  f("gulluoglu", "Karaköy Güllüoğlu", "İstanbul", "34", 41.0229, 28.9787, "Karaköy'ün bilinen baklavacısı.", "Karaköy's well-known baklava house."),
  f("kanaat", "Kanaat Lokantası", "İstanbul", "34", 41.026, 29.0155, "Üsküdar'da zeytinyağlılar ve ev yemekleri.", "Home cooking and olive-oil dishes in Üsküdar."),
  f("baylan", "Baylan Pastanesi", "İstanbul", "34", 40.989, 29.025, "Kadıköy'ün köklü pastanesi; kup griye ile bilinir.", "Long-standing Kadıköy patisserie, known for its kup griye."),
  f("cicek-pasaji", "Çiçek Pasajı", "İstanbul", "34", 41.034, 28.9775, "Beyoğlu'nda tarihi pasaj içinde meyhaneler.", "Taverns inside a historic Beyoğlu arcade."),
  f("kadikoy-carsi", "Kadıköy Çarşısı", "İstanbul", "34", 40.9903, 29.0245, "Balıkçılar, şarküteriler ve esnaf lokantaları.", "Fishmongers, delis and tradesmen's eateries."),
  f("bursa-carsi", "Bursa Kapalı Çarşı", "Bursa", "16", 40.1843, 29.0615, "Ulu Cami yanında hanlar ve kestane şekercileri.", "Hans and candied chestnut shops by the Grand Mosque."),
  f("edirne-alipasa", "Ali Paşa Çarşısı", "Edirne", "22", 41.6766, 26.5553, "Mimar Sinan çarşısı; badem ezmesi ve meyve sabunu.", "Sinan-built bazaar; almond paste and fruit soaps."),
  f("kebapci-kadir", "Kebapçı Kadir", "Isparta", "32", 37.7645, 30.5555, "Isparta'nın fırın kebabıyla bilinen köklü lokantası.", "Old house known for Isparta oven kebab."),
  f("odunpazari", "Odunpazarı Çibörekçileri", "Eskişehir", "26", 39.765, 30.525, "Tarihi mahallede çibörek molası.", "A çibörek stop in the historic quarter."),
  f("safranbolu-arasta", "Yemeniciler Arastası", "Karabük", "78", 41.2448, 32.6942, "Eski çarşıda lokum ve Türk kahvesi.", "Lokum and Turkish coffee in the old bazaar."),
  f("tashan-tokat", "Taşhan", "Tokat", "60", 40.315, 36.5545, "Osmanlı hanında dükkânlar ve çay bahçesi.", "Shops and tea garden in an Ottoman han."),
  f("kayseri-carsi", "Kayseri Kapalı Çarşı", "Kayseri", "38", 38.7215, 35.488, "Pastırma ve sucukçular.", "Pastırma and sucuk sellers."),
  f("konya-bedesten", "Konya Bedesten Çarşısı", "Konya", "42", 37.8712, 32.4978, "Mevlana şekeri ve etli ekmek çevresi.", "Mevlana candy and etli ekmek nearby."),
  f("trabzon-kemeralti", "Kemeraltı Çarşısı (Trabzon)", "Trabzon", "61", 41.0052, 39.731, "Tarihi çarşıda tereyağı, peynir ve pide.", "Butter, cheese and pide in the old market."),
  f("hasan-pasa", "Hasan Paşa Hanı", "Diyarbakır", "21", 37.912, 40.237, "Han avlusunda Diyarbakır kahvaltısı.", "Diyarbakır breakfast in a caravanserai courtyard."),
  f("mardin-carsi", "Mardin Eski Çarşı", "Mardin", "47", 37.313, 40.736, "Badem şekeri, menengiç kahvesi ve Süryani çöreği.", "Almond candy, terebinth coffee and Syriac buns."),
  f("metanet", "Metanet Lokantası", "Gaziantep", "27", 37.064, 37.38, "Sabah beyranıyla bilinen lokanta.", "Known for morning beyran soup."),
  f("zincirli", "Zincirli Bedesten", "Gaziantep", "27", 37.065, 37.383, "Baharat, kurutmalık ve Antep fıstığı.", "Spices, dried vegetables and pistachios."),
  f("sipahi", "Sipahi Pazarı", "Şanlıurfa", "63", 37.15, 38.7925, "Gümrük Hanı yanında isot ve baharatçılar.", "Isot pepper and spice sellers by Gümrük Hanı."),
];

export function foodSearchUrl(lat: number, lng: number, en: boolean) {
  return `https://www.google.com/maps/search/${en ? "restaurant" : "restoran"}/@${lat},${lng},15z`;
}
