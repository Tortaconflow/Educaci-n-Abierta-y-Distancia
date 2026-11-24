import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// Dos salidas:
//  - `npm run build`           → dist/ (sitio estático para GitHub Pages u otro hosting)
//  - `npm run build:artifact`  → dist-artifact/ (un solo HTML para publicarlo como Artifact de Claude)
export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [react(), ...(mode === "artifact" ? [viteSingleFile()] : [])],
  build: {
    outDir: mode === "artifact" ? "dist-artifact" : "dist",
    chunkSizeWarningLimit: 5000,
  },
}));
