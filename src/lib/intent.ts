// Paso de parámetros entre vistas sin meterlos en la URL (el Artifact solo admite #nombre).
export interface Intent {
  topic?: string;
  unit?: number;
  pageId?: string;
  mode?: "errores";
}
let pending: Record<string, Intent> = {};

export function setIntent(view: string, intent: Intent) {
  pending[view] = intent;
}

export function takeIntent(view: string): Intent | undefined {
  const i = pending[view];
  delete pending[view];
  return i;
}

export function clearIntents() {
  pending = {};
}
