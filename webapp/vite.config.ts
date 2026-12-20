import { defineConfig } from "vitest/config";

export default defineConfig({
  server: {
    host: "0.0.0.0", // reachable from outside the container (and through `sbx ports`)
    port: 5173,
    strictPort: true, // a bucket's CORS rule names this port: never drift to 5174
    watch: {
      // Bind mounts on Docker Desktop (Mac/Windows) deliver no file events; Linux needs no polling.
      usePolling: process.env.VITE_USE_POLLING === "true",
    },
    // Generated data (DATA_DIR) is mounted at /data and served as /@fs/data/... (compose.yaml).
    fs: { allow: [".", "/data"] },
  },
  preview: { host: "0.0.0.0", port: 4173, strictPort: true },
  test: {
    // Tests sit next to their module (src/**/foo.test.ts) and run in Node, so logic
    // that needs testing lives in plain modules, not in scene or DOM code.
    include: ["src/**/*.test.ts"],
  },
});
