import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense } from "react";

const WorldMap = lazy(() => import("@/components/WorldMap"));

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Türkiye Keşfi — Türkiye 3D Haritası ve Gezi Rehberi" },
      { name: "description", content: "81 il, binlerce gezi noktası ve 3 boyutlu Türkiye haritası." },
      { property: "og:title", content: "İzlek — Türkiye 3D Haritası ve Gezi Rehberi" },
      { property: "og:description", content: "Türkiye'yi 3 boyutlu keşfet, gezilecek yerlere uç." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Loading() {
  return <div className="flex h-screen items-center justify-center bg-background font-display text-muted-foreground">Dünya yükleniyor…</div>;
}

function Index() {
  return (
    <ClientOnly fallback={<Loading />}>
      <Suspense fallback={<Loading />}><WorldMap /></Suspense>
    </ClientOnly>
  );
}
