import { CUPS, cupOf, nextCup, nextRankAt, percent, rankOf, type Progress } from "@/lib/passport";
import type { Key } from "@/lib/i18n";

type Props = {
  provinces: { code: string; name: string }[];
  stamped: Set<string>;
  progress: Map<string, Progress>;
  t: (k: Key) => string;
  onPick: (code: string) => void;
  onClose: () => void;
};

// Paylaşılabilir resim tarayıcıda çizilir; hiçbir veri dışarı gönderilmez.
function download(p: Props) {
  const c = document.createElement("canvas");
  c.width = 1080; c.height = 1350;
  const g = c.getContext("2d"); if (!g) return;
  g.fillStyle = "#fdf6e9"; g.fillRect(0, 0, 1080, 1350);
  g.strokeStyle = "#9a3412"; g.lineWidth = 8; g.strokeRect(24, 24, 1032, 1302);
  g.fillStyle = "#9a3412"; g.textAlign = "center";
  g.font = "bold 56px Georgia, serif"; g.fillText(p.t("passport"), 540, 120);
  g.font = "32px sans-serif"; g.fillText(`${p.stamped.size} / 81 · ${p.t(rankOf(p.stamped.size))}`, 540, 180);
  p.provinces.forEach((prov, i) => {
    const x = 60 + (i % 9) * 107, y = 225 + Math.floor(i / 9) * 118;
    const on = p.stamped.has(prov.code);
    g.fillStyle = on ? "#b91c1c" : "#efe4d0";
    g.beginPath(); g.arc(x + 50, y + 50, 50, 0, Math.PI * 2); g.fill();
    g.fillStyle = on ? "#fff" : "#a8957a";
    g.font = "bold 28px sans-serif"; g.fillText(prov.code, x + 50, y + 48);
    g.font = "15px sans-serif"; g.fillText(prov.name, x + 50, y + 72, 92);
    const cup = cupOf(p.progress.get(prov.code));
    if (cup) { g.font = "28px sans-serif"; g.fillText(cup.icon, x + 86, y + 26); }
  });
  const a = document.createElement("a");
  a.href = c.toDataURL("image/png"); a.download = "gezgin-pasaportu.png"; a.click();
}

export default function Passport(props: Props) {
  const { provinces, stamped, progress, t, onPick, onClose } = props;
  const next = nextRankAt(stamped.size);
  const won = (at: number) => provinces.filter((p) => cupOf(progress.get(p.code))?.at === at).length;
  const going = provinces
    .filter((p) => { const g = progress.get(p.code); return g && g.done > 0 && g.done < g.total; })
    .sort((a, b) => percent(progress.get(b.code)) - percent(progress.get(a.code)));
  return (
    <div role="dialog" aria-modal="true" aria-label={t("passport")} className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 p-3" onClick={onClose}>
      <div className="passport flex max-h-full w-[min(640px,100%)] flex-col rounded-xl p-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="font-display text-2xl">🛂 {t("passport")}</div>
            <div className="text-sm font-semibold">{stamped.size} / 81 {t("provinces")} · {t(rankOf(stamped.size))}</div>
            {next && <div className="text-xs opacity-70">{t("nextRank")}: {next - stamped.size} {t("moreProvinces")}</div>}
          </div>
          <button onClick={onClose} aria-label={t("close")} autoFocus className="rounded px-2 py-1 text-lg">✕</button>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/10"><div className="h-full bg-red-700" style={{ width: `${(stamped.size / 81) * 100}%` }} /></div>
        <div className="mt-2 grid grid-cols-4 gap-2 text-center">
          {CUPS.map((c) => (
            <div key={c.key} className="rounded-lg bg-black/5 py-1">
              <div className="text-lg leading-tight">{c.icon} {won(c.at)}</div>
              <div className="text-[10px] opacity-70">{t(c.key)}</div>
            </div>
          ))}
        </div>
        <div className="mt-3 min-h-0 flex-1 overflow-y-auto">
        {going.length > 0 && (
          <div className="mb-3">
            <div className="text-xs font-semibold">{t("inProgress")}</div>
            {going.map((p) => {
              const g = progress.get(p.code)!, n = nextCup(g);
              return (
                <button key={p.code} onClick={() => onPick(p.code)} className="mt-1.5 block w-full text-left">
                  <span className="flex justify-between gap-2 text-xs"><span className="font-medium">{cupOf(g)?.icon} {p.name}</span><span>{g.done}/{g.total} · %{percent(g)}</span></span>
                  <span className="mt-0.5 block h-1.5 overflow-hidden rounded-full bg-black/10"><span className="block h-full bg-red-700" style={{ width: `${percent(g)}%` }} /></span>
                  {n && <span className="block text-[10px] opacity-70">{n.icon} {n.need} {t("morePlaces")}</span>}
                </button>
              );
            })}
          </div>
        )}
        <div className="grid grid-cols-5 gap-2 sm:grid-cols-9">
          {provinces.map((p) => (
            <button key={p.code} onClick={() => onPick(p.code)} title={p.name} className={`stamp ${stamped.has(p.code) ? "stamp-on" : ""}`}>
              <span className="text-sm font-bold">{p.code}</span>
              <span className="w-full truncate px-1 text-[9px]">{p.name}</span>
              {stamped.has(p.code) && <span className="text-[9px]">{cupOf(progress.get(p.code))?.icon ?? `%${percent(progress.get(p.code))}`}</span>}
            </button>
          ))}
        </div>
        </div>
        <p className="mt-2 text-xs opacity-70">{t("passportHint")}</p>
        <button onClick={() => download(props)} className="mt-2 rounded-md bg-red-800 px-3 py-2 text-sm font-medium text-white">⬇️ {t("downloadImage")}</button>
      </div>
    </div>
  );
}
