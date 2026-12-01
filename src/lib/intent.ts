// Paso de parámetros entre vistas sin meterlos en la URL (el Artifact solo admite #nombre).
// La intención dura unos segundos: sobrevive al doble render de React en desarrollo y
// no se aplica si la vista se abre después por otro camino.
export interface Intent {
  topic?: string;
  unit?: number;
  pageId?: string;
  mode?: "errores" | "dificiles";
  tag?: string;
}
const TTL_MS = 4000;
const pending: Record<string, { intent: Intent; at: number }> = {};

export function setIntent(view: string, intent: Intent) {
  pending[view] = { intent, at: Date.now() };
}

export function takeIntent(view: string): Intent | undefined {
  const p = pending[view];
  if (!p) return undefined;
  if (Date.now() - p.at > TTL_MS) {
    delete pending[view];
    return undefined;
  }
  return p.intent;
}
