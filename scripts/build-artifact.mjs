// Convierte dist-artifact/index.html (un solo archivo generado por vite-plugin-singlefile)
// al formato que publica el Artifact de Claude: sin <!doctype>, <html>, <head> ni <body>;
// el <title> y los estilos van al inicio del archivo.
import { readFileSync, writeFileSync } from "node:fs";

const src = readFileSync("dist-artifact/index.html", "utf8");

const pick = (re) => [...src.matchAll(re)].map((m) => m[0]);
const title = pick(/<title>[\s\S]*?<\/title>/g)[0] ?? "<title>Cuaderno EAD</title>";
const fontLinks = pick(/<link[^>]+fonts\.(googleapis|gstatic)[^>]*>/g).filter((l) => /stylesheet/.test(l));
const styles = pick(/<style[^>]*>[\s\S]*?<\/style>/g);
const scripts = pick(/<script[^>]*>[\s\S]*?<\/script>/g);

const out = [
  title,
  '<meta name="claude:viewport-fit-sides" content="cover">',
  ...fontLinks,
  ...styles,
  '<div id="root"></div>',
  ...scripts,
].join("\n");

writeFileSync("dist-artifact/cuaderno-ead.html", out);
console.log(`dist-artifact/cuaderno-ead.html · ${(out.length / 1024 / 1024).toFixed(2)} MB`);
