// Gün doğumu ve batımı (standart güneş denklemi); internet gerektirmez.
export function sunTimes(date: Date, lat: number, lng: number): { rise: Date; set: Date } {
  const rad = Math.PI / 180;
  // J2000'den beri geçen gün sayısı (yerel öğle).
  const n = Math.round(date.getTime() / 86400000 + 2440587.5 - 2451545.0);
  const j = n - lng / 360;
  const M = (357.5291 + 0.98560028 * j) % 360;
  const C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
  const L = (M + C + 180 + 102.9372) % 360;
  const transit = 2451545.0 + j + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad);
  const dec = Math.asin(Math.sin(L * rad) * Math.sin(23.4397 * rad));
  const H = Math.acos((Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(dec)) / (Math.cos(lat * rad) * Math.cos(dec))) / rad;
  const toDate = (jd: number) => new Date((jd - 2440587.5) * 86400000);
  return { rise: toDate(transit - H / 360), set: toDate(transit + H / 360) };
}
export const trTime = (d: Date) => d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });
