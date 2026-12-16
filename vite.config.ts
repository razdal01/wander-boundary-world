import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  vite: {
    // GitHub Pages serves under /wander-boundary-world/; preview and dev must stay at / or the map worker 404s.
    base: process.env["GITHUB_ACTIONS"] ? "/wander-boundary-world/" : "/",
  },
  tanstackStart: {
    server: { entry: "server" },
    spa: { enabled: true },
  },
});
