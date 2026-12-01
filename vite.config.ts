import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  vite: {
    base: "/wander-boundary-world/",
  },
  tanstackStart: {
    server: { entry: "server" },
    spa: { enabled: true },
  },
});
