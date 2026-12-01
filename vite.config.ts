import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";

// Navegadores mínimos: iPhone/iPad con iOS 15+, Android con Chrome 100+ y laptops actuales.
const TARGET = ["es2020", "safari15", "ios15", "chrome100", "edge100", "firefox100"];

/** Genera sw.js con la lista de archivos del build para que la app funcione sin conexión (solo web). */
function serviceWorker(): Plugin {
  return {
    name: "ead-service-worker",
    apply: "build",
    generateBundle(_options, bundle) {
      // Los datos de emojis por idioma (≈25 archivos) se guardan solo si se usan.
      const lazyLocale = /^assets\/(?:[a-z]{2}(?:-[a-z]{2})?|emoji-data)-[\w-]+\.js$/;
      const built = Object.keys(bundle).filter((f) => /\.(js|css)$/.test(f) && !lazyLocale.test(f));
      const icons = readdirSync("public/icons").map((f) => `icons/${f}`);
      const files = ["./", "index.html", "manifest.webmanifest", "favicon.svg", ...icons, ...built];
      const version = createHash("sha256").update(files.join("|")).digest("hex").slice(0, 10);
      const source = readFileSync("pwa/sw.template.js", "utf8")
        .replace("__VERSION__", version)
        .replace("__PRECACHE__", JSON.stringify(files.map((f) => (f.startsWith("./") ? f : `./${f}`)), null, 2));
      this.emitFile({ type: "asset", fileName: "sw.js", source });
    },
  };
}

// Dos salidas:
//  - `npm run build`           → dist/ (sitio estático instalable como app, para GitHub Pages u otro hosting)
//  - `npm run build:artifact`  → dist-artifact/ (un solo HTML para publicarlo como Artifact de Claude)
export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [react(), ...(mode === "artifact" ? [viteSingleFile()] : [serviceWorker()])],
  // El Artifact no necesita manifest ni íconos (los da el visor de Claude).
  publicDir: mode === "artifact" ? false : "public",
  build: {
    target: TARGET,
    cssTarget: ["safari15", "chrome100", "edge100", "firefox100"],
    outDir: mode === "artifact" ? "dist-artifact" : "dist",
    chunkSizeWarningLimit: 5000,
  },
}));
