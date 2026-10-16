import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 4200 },
  // The artifact is a single ~800 KB JSON imported at build time. Warning about
  // it on every build would train us to ignore the warning that matters.
  build: {
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL("index.html", import.meta.url)),
        stacks: fileURLToPath(new URL("stacks.html", import.meta.url)),
        stacksV2: fileURLToPath(new URL("stacks-v2.html", import.meta.url)),
        meta: fileURLToPath(new URL("meta.html", import.meta.url)),
        metaV2: fileURLToPath(new URL("meta-v2.html", import.meta.url)),
      },
    },
  },
});
