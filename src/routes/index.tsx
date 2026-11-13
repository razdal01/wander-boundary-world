import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense } from "react";

const WorldMap = lazy(() => import("@/components/WorldMap"));

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Küre Rehberi — 3D Dünya Haritası" },
      { name: "description", content: "Ülke, il ve ilçe sınırlarıyla 3 boyutlu dünya haritası ve gezilecek yerler." },
      { property: "og:title", content: "Küre Rehberi — 3D Dünya Haritası" },
      { property: "og:description", content: "Dünyayı 3 boyutlu keşfet, gezilecek yerlere uç." },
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
