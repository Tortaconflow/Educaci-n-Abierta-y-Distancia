// Descargas: PNG de infografías y respaldo JSON. En el Artifact usa la capacidad `downloads`.
import { toBlob } from "html-to-image";
import { getCapability, inClaudeViewer } from "./backends";

type Downloads = { save: (r: { filename: string; data: Blob | string }) => Promise<unknown> };

export async function saveFile(filename: string, data: Blob | string, mime = "application/octet-stream"): Promise<"ok" | "cancelado" | "no-disponible"> {
  if (inClaudeViewer()) {
    const dl = await getCapability<Downloads>("downloads");
    if (!dl) return "no-disponible";
    try {
      await dl.save({ filename, data });
      return "ok";
    } catch {
      return "cancelado";
    }
  }
  const blob = typeof data === "string" ? new Blob([data], { type: mime }) : data;
  // En celulares (Android e iPhone) la hoja de "Compartir" permite guardar en Fotos/Archivos o mandar por WhatsApp.
  if (window.matchMedia?.("(pointer: coarse)").matches && typeof navigator.canShare === "function") {
    const file = new File([blob], filename, { type: blob.type || mime });
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: filename });
        return "ok";
      } catch (e) {
        if ((e as DOMException)?.name === "AbortError") return "cancelado";
        // si compartir falla por otra razón, se descarga
      }
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  return "ok";
}

export async function exportNodePng(node: HTMLElement, filename: string) {
  const bg = getComputedStyle(node).backgroundColor || "#ffffff";
  const blob = await toBlob(node, {
    pixelRatio: 2,
    backgroundColor: bg,
    // Dentro del Artifact no se pueden descargar hojas de estilo externas; se usan las fuentes de respaldo.
    skipFonts: inClaudeViewer(),
    cacheBust: false,
  });
  if (!blob) throw new Error("No se pudo crear la imagen.");
  return saveFile(filename, blob, "image/png");
}

export function slug(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}
