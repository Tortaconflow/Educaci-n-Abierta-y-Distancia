import type { Collection, SyncState } from "./types";

/**
 * Un "backend" guarda documentos JSON agrupados en colecciones.
 *  - local:     localStorage del navegador (una sola computadora).
 *  - artifact:  base de datos compartida del Artifact de Claude (dos personas, en vivo).
 *  - supabase:  tabla en Supabase (dos personas, para la versión en GitHub Pages).
 */
export type Docs = Record<string, Record<string, unknown>>;

export interface Backend {
  kind: "local" | "artifact" | "supabase";
  label: string;
  start(onDocs: (col: Collection, docs: Docs) => void, onStatus: (s: SyncState, detail?: string) => void): () => void;
  put(col: Collection, id: string, data: Record<string, unknown>): Promise<void>;
  remove(col: Collection, id: string): Promise<void>;
}

export const COLLECTIONS: Collection[] = ["pages", "questions", "cards", "infographics", "progress", "meta", "duels"];

/* ---------- utilidades de almacenamiento seguro ---------- */

export function lsGet<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function lsSet(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* almacenamiento bloqueado o lleno: la app sigue funcionando en memoria */
  }
}

/* ---------- Local ---------- */

export function localBackend(): Backend {
  const key = (col: Collection) => `ead:v1:${col}`;
  return {
    kind: "local",
    label: "Solo este navegador",
    start(onDocs, onStatus) {
      for (const col of COLLECTIONS) onDocs(col, lsGet<Docs>(key(col), {}));
      onStatus("local");
      const onStorage = (e: StorageEvent) => {
        const col = COLLECTIONS.find((c) => e.key === key(c));
        if (col) onDocs(col, lsGet<Docs>(key(col), {}));
      };
      window.addEventListener("storage", onStorage);
      return () => window.removeEventListener("storage", onStorage);
    },
    async put(col, id, data) {
      const docs = lsGet<Docs>(key(col), {});
      docs[id] = data;
      lsSet(key(col), docs);
    },
    async remove(col, id) {
      const docs = lsGet<Docs>(key(col), {});
      delete docs[id];
      lsSet(key(col), docs);
    },
  };
}

/* ---------- Artifact de Claude (capacidad `db`) ---------- */

type DbSnap = { docs: { id: string; data(): Record<string, unknown> | undefined }[]; metadata: { fromCache: boolean } };
type DbLike = {
  collection(path: string): { onSnapshot(next: (s: DbSnap) => void, err?: (e: { code: string; message: string }) => void): () => void };
  doc(path: string): { set(d: Record<string, unknown>): Promise<void>; delete(): Promise<void> };
};

declare global {
  interface Window {
    claude?: { use?: (name: string) => Promise<unknown> };
  }
}

export function inClaudeViewer(): boolean {
  return typeof window !== "undefined" && typeof window.claude?.use === "function";
}

export async function getCapability<T>(name: string): Promise<T | null> {
  if (!inClaudeViewer()) return null;
  try {
    return ((await window.claude!.use!(name)) as T) ?? null;
  } catch {
    return null;
  }
}

export function artifactBackend(db: DbLike): Backend {
  // Una escritura a la vez por documento (requisito de la capacidad db).
  const chains = new Map<string, Promise<void>>();
  const enqueue = (path: string, job: () => Promise<void>) => {
    const prev = chains.get(path) ?? Promise.resolve();
    const next = prev.catch(() => undefined).then(job);
    chains.set(path, next);
    return next;
  };
  return {
    kind: "artifact",
    label: "Compartido en el Artifact de Claude",
    start(onDocs, onStatus) {
      onStatus("conectando");
      const timer = window.setTimeout(() => onStatus("sin-conexion", "La base compartida todavía no responde; tus cambios se guardan cuando vuelva."), 10000);
      const unsubs = COLLECTIONS.map((col) =>
        db.collection(col).onSnapshot(
          (snap) => {
            const docs: Docs = {};
            for (const d of snap.docs) {
              const data = d.data();
              if (data) docs[d.id] = data;
            }
            onDocs(col, docs);
            if (!snap.metadata.fromCache) {
              window.clearTimeout(timer);
              onStatus("sincronizado");
            }
          },
          (e) => {
            window.clearTimeout(timer);
            onStatus("error", e.code === "revoked" ? "Se retiró el acceso a los datos compartidos." : e.message);
          },
        ),
      );
      return () => {
        window.clearTimeout(timer);
        unsubs.forEach((u) => u());
      };
    },
    put(col, id, data) {
      const path = `${col}/${id}`;
      return enqueue(path, () => db.doc(path).set(data));
    },
    remove(col, id) {
      const path = `${col}/${id}`;
      return enqueue(path, () => db.doc(path).delete());
    },
  };
}

/* ---------- Supabase (REST, sin dependencias) ---------- */

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  workspace: string;
}

export function supabaseBackend(cfg: SupabaseConfig): Backend {
  const base = cfg.url.replace(/\/+$/, "") + "/rest/v1/ead_docs";
  const headers = {
    apikey: cfg.anonKey,
    Authorization: `Bearer ${cfg.anonKey}`,
    "Content-Type": "application/json",
  };
  const ws = encodeURIComponent(cfg.workspace);
  let lastSeen = "";
  // Una lectura que empezó antes de que terminara una escritura puede traer datos viejos:
  // se descarta y se vuelve a leer (si no, al reabrir la app un cambio recién guardado "desaparecía").
  let lastWrite = 0;
  // Errores con código, igual que la capacidad db: "unavailable" se reintenta, "invalid_argument" no.
  const check = (res: Response, what: string) => {
    if (res.ok) return;
    const code = res.status === 401 || res.status === 403 ? "invalid_argument" : res.status === 429 || res.status >= 500 ? "unavailable" : "invalid_argument";
    throw Object.assign(new Error(`No se pudo ${what} (${res.status})`), { code });
  };
  return {
    kind: "supabase",
    label: "Compartido vía Supabase",
    start(onDocs, onStatus) {
      let stopped = false;
      let again: number | undefined;
      const pull = async () => {
        const started = Date.now();
        try {
          const res = await fetch(`${base}?workspace=eq.${ws}&select=col,id,data,updated_at&order=updated_at.desc`, { headers });
          if (!res.ok) throw new Error(`Supabase respondió ${res.status}`);
          const rows = (await res.json()) as { col: Collection; id: string; data: Record<string, unknown>; updated_at: string }[];
          if (started <= lastWrite) {
            window.clearTimeout(again);
            again = window.setTimeout(pull, 400);
            return;
          }
          const stamp = rows.length ? `${rows.length}:${rows[0].updated_at}` : "0";
          if (stamp !== lastSeen) {
            lastSeen = stamp;
            const by: Record<string, Docs> = {};
            for (const c of COLLECTIONS) by[c] = {};
            for (const r of rows) if (by[r.col]) by[r.col][r.id] = r.data;
            for (const c of COLLECTIONS) onDocs(c, by[c]);
          }
          onStatus("sincronizado");
        } catch (e) {
          onStatus("error", e instanceof Error ? e.message : "No se pudo leer Supabase");
        }
      };
      onStatus("conectando");
      pull();
      const iv = window.setInterval(() => !stopped && document.visibilityState === "visible" && pull(), 12000);
      const onFocus = () => pull();
      window.addEventListener("focus", onFocus);
      return () => {
        stopped = true;
        window.clearInterval(iv);
        window.clearTimeout(again);
        window.removeEventListener("focus", onFocus);
      };
    },
    async put(col, id, data) {
      const res = await fetch(`${base}?on_conflict=workspace,col,id`, {
        method: "POST",
        headers: { ...headers, Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ workspace: cfg.workspace, col, id, data, updated_at: new Date().toISOString() }),
      });
      check(res, "guardar");
      lastWrite = Date.now();
    },
    async remove(col, id) {
      const res = await fetch(`${base}?workspace=eq.${ws}&col=eq.${col}&id=eq.${encodeURIComponent(id)}`, { method: "DELETE", headers });
      check(res, "borrar");
      lastWrite = Date.now();
    },
  };
}

export const SUPABASE_SQL = `-- Ejecuta esto una vez en el editor SQL de tu proyecto de Supabase
create table if not exists public.ead_docs (
  workspace text not null,
  col text not null,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (workspace, col, id)
);
alter table public.ead_docs enable row level security;
-- Acceso con la clave pública (anon). El "código de espacio" funciona como contraseña compartida:
-- usa uno largo y difícil de adivinar.
create policy "ead lectura" on public.ead_docs for select using (true);
create policy "ead alta" on public.ead_docs for insert with check (true);
create policy "ead cambio" on public.ead_docs for update using (true);
create policy "ead baja" on public.ead_docs for delete using (true);`;
