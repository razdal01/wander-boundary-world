// İl rehberi (öneri niteliğinde), hazır rotalar ve rota paylaşımı.
import { TURKEY_PLACES } from "@/lib/turkey-places";

export type Season = "coast" | "marmara" | "blacksea" | "central" | "east" | "southeast";
const SEASONS: Record<Season, string> = {
  coast: "01 07 09 10 17 31 33 35 48 80",
  marmara: "11 16 22 34 39 41 54 59 77",
  blacksea: "08 14 28 37 52 53 55 57 61 67 74 78 81",
  central: "03 05 06 15 18 19 20 26 32 38 40 42 43 45 50 51 58 60 64 66 68 70 71",
  east: "04 12 13 23 24 25 29 30 36 44 49 62 65 69 75 76",
  southeast: "02 21 27 46 47 56 63 72 73 79",
};
export const seasonOf = (plate: string): Season =>
  (Object.keys(SEASONS) as Season[]).find((s) => SEASONS[s].split(" ").includes(plate)) ?? "central";

const LONG: Record<string, number> = { "34": 4, "07": 4, "35": 3, "48": 3, "50": 3, "63": 3, "27": 3, "65": 3, "47": 3, "61": 3, "53": 3, "08": 3 };
const TWO = "06 09 10 16 17 20 21 22 25 33 36 37 38 42 52 55 57 58 78";
export const daysOf = (plate: string) => LONG[plate] ?? (TWO.split(" ").includes(plate) ? 2 : 1);

// Kendi havalimanı olan iller.
const AIRPORTS: Record<string, string> = {
  "02": "Adıyaman", "04": "Ağrı", "05": "Amasya Merzifon", "06": "Ankara Esenboğa", "07": "Antalya, Gazipaşa-Alanya",
  "10": "Balıkesir Koca Seyit (Edremit)", "12": "Bingöl", "17": "Çanakkale", "20": "Denizli Çardak", "21": "Diyarbakır",
  "23": "Elazığ", "24": "Erzincan", "25": "Erzurum", "26": "Eskişehir Hasan Polatkan", "27": "Gaziantep", "30": "Yüksekova",
  "31": "Hatay", "32": "Isparta Süleyman Demirel", "33": "Çukurova", "34": "İstanbul, Sabiha Gökçen", "35": "İzmir Adnan Menderes",
  "36": "Kars Harakani", "37": "Kastamonu", "38": "Kayseri Erkilet", "41": "Kocaeli Cengiz Topel", "42": "Konya", "43": "Zafer",
  "44": "Malatya", "46": "Kahramanmaraş", "47": "Mardin", "48": "Dalaman, Milas-Bodrum", "49": "Muş", "50": "Nevşehir Kapadokya",
  "52": "Ordu-Giresun", "53": "Rize-Artvin", "55": "Samsun Çarşamba", "56": "Siirt", "57": "Sinop", "58": "Sivas Nuri Demirağ",
  "59": "Tekirdağ Çorlu", "60": "Tokat", "61": "Trabzon", "63": "Şanlıurfa GAP", "64": "Uşak", "65": "Van Ferit Melen",
  "67": "Zonguldak Çaycuma", "72": "Batman", "73": "Şırnak Şerafettin Elçi", "76": "Iğdır",
};
// Havalimanı olmayan iller için kullanışlı en yakın seçenek.
const NEAREST: Record<string, string> = {
  "01": "Çukurova", "03": "Zafer", "08": "Rize-Artvin", "09": "İzmir Adnan Menderes", "11": "Eskişehir Hasan Polatkan",
  "13": "Muş", "14": "Ankara Esenboğa", "15": "Isparta Süleyman Demirel", "16": "Sabiha Gökçen", "18": "Ankara Esenboğa",
  "19": "Amasya Merzifon", "22": "Tekirdağ Çorlu", "28": "Ordu-Giresun", "29": "Trabzon", "39": "Tekirdağ Çorlu",
  "40": "Nevşehir Kapadokya", "45": "İzmir Adnan Menderes", "51": "Nevşehir Kapadokya", "54": "Sabiha Gökçen",
  "62": "Elazığ", "66": "Kayseri Erkilet", "68": "Nevşehir Kapadokya", "69": "Erzurum", "70": "Konya",
  "71": "Ankara Esenboğa", "74": "Zonguldak Çaycuma", "75": "Kars Harakani", "77": "Sabiha Gökçen", "78": "Zonguldak Çaycuma",
  "79": "Gaziantep", "80": "Çukurova", "81": "Sabiha Gökçen",
};
export const airportOf = (plate: string) =>
  AIRPORTS[plate] ? { name: AIRPORTS[plate], nearest: false } : { name: NEAREST[plate]!, nearest: true };

const YHT = "06 11 26 34 41 42 54 58 66 70 71";
export const hasFastTrain = (plate: string) => YHT.split(" ").includes(plate);

export type ReadyRoute = { key: "ist1" | "kap1" | "kap3" | "ege3" | "gap3" | "akd7"; days: number; stops: string[] };
export const READY_ROUTES: ReadyRoute[] = [
  { key: "ist1", days: 1, stops: ["34:Topkapı Sarayı", "34:Ayasofya", "34:Sultanahmet Camii", "34:Yerebatan Sarnıcı", "34:Kapalıçarşı"] },
  { key: "kap1", days: 1, stops: ["50:Göreme Açık Hava Müzesi", "50:Paşabağları", "50:Uçhisar Kalesi", "50:Kaymaklı Yeraltı Şehri"] },
  { key: "kap3", days: 3, stops: ["50:Göreme Açık Hava Müzesi", "50:Zelve Açık Hava Müzesi", "50:Paşabağları", "50:Uçhisar Kalesi", "50:Derinkuyu Yeraltı Şehri", "68:Ihlara Vadisi"] },
  { key: "ege3", days: 3, stops: ["35:Efes Antik Kenti", "35:Şirince", "09:Afrodisias Antik Kenti", "20:Hierapolis Antik Kenti", "20:Pamukkale Travertenleri"] },
  { key: "gap3", days: 3, stops: ["27:Zeugma Mozaik Müzesi", "63:Balıklıgöl", "63:Göbeklitepe", "63:Harran", "47:Mardin Eski Şehir", "47:Deyrulzafaran Manastırı"] },
  { key: "akd7", days: 7, stops: ["07:Kaleiçi", "07:Perge Antik Kenti", "07:Aspendos Tiyatrosu", "07:Side Antik Kenti", "07:Myra Antik Kenti", "07:Patara Antik Kenti", "48:Ölüdeniz", "48:Kaunos Antik Kenti", "48:Bodrum Kalesi"] },
];
export function routePlaces(route: ReadyRoute) {
  return route.stops.map((s) => {
    const [plate, name] = s.split(":");
    return TURKEY_PLACES.find((p) => p.plate === plate && p.name === name)!;
  });
}

// Kullanıcının kendi pinleri yalnızca onun tarayıcısında olduğu için linke girmez.
export function shareQuery(ids: string[]) {
  return new URLSearchParams(ids.filter((id) => !id.startsWith("custom-")).map((id) => ["r", id])).toString();
}
export const sharedIds = (search: string) => new URLSearchParams(search).getAll("r").slice(0, 50);

export const isRugged = (name: string, category: string) =>
  category === "Doğa" || /(Dağı|Dağ|Tepesi|Yayla|Yaylası|Kanyon|Kanyonu|Şelale|Şelalesi|Mağara|Mağarası|Vadisi)(\s|$)/.test(name);
