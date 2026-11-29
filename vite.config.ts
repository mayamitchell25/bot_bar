import { defineConfig } from "vite";

// Two static pages: index.html (live, interactive) and demo.html (the scripted original).
export default defineConfig({
  server: { port: 5173 },
  build: {
    rollupOptions: { input: { main: "index.html", demo: "demo.html" } },
  },
});
