const PLAIN: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };

/** Arama için sadeleştirir: "Göreme", "GÖREME" ve "goreme" aynı olur. */
export const fold = (s: string) => s.toLocaleLowerCase("tr").replace(/[çğıöşüâîû]/g, (c) => PLAIN[c] ?? c);
