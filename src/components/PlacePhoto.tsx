import { useEffect, useState } from "react";
import { fetchPhoto, type Photo } from "@/lib/photo";

type Props = { name: string; lng: number; lat: number; auto: boolean; showLabel: string; creditLabel: string };

/** Yer kartındaki fotoğraf. Veri tasarrufunda yalnızca istenince yüklenir. */
export default function PlacePhoto({ name, lng, lat, auto, showLabel, creditLabel }: Props) {
  const [wanted, setWanted] = useState(auto);
  const [photo, setPhoto] = useState<Photo | null>(null);

  useEffect(() => {
    if (!wanted) return;
    const stop = new AbortController();
    fetchPhoto(name, lng, lat, stop.signal).then(setPhoto).catch(() => {});
    return () => stop.abort();
  }, [wanted, name, lng, lat]);

  if (!wanted) return <button onClick={() => setWanted(true)} className="mt-2 text-xs text-primary underline">{showLabel}</button>;
  if (!photo) return null;
  return (
    <figure className="mt-2 shrink-0">
      <img src={photo.src} alt={name} className="h-36 w-full rounded-md object-cover" />
      <figcaption className="mt-0.5 text-right text-[10px]">
        <a href={photo.page} target="_blank" rel="noreferrer" className="text-muted-foreground underline">{creditLabel}</a>
      </figcaption>
    </figure>
  );
}
