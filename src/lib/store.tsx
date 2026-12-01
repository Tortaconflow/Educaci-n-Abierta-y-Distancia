import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Grade } from "ts-fsrs";
import {
  artifactBackend,
  COLLECTIONS,
  getCapability,
  inClaudeViewer,
  localBackend,
  lsGet,
  lsSet,
  supabaseBackend,
  type Backend,
  type Docs,
  type SupabaseConfig,
} from "./backends";
import type { Attempt, Collection, Duel, Flashcard, Infographic, Meta, PageDoc, PersonId, Progress, Question, SyncState } from "./types";
import { BASE_PAGES, BASE_PAGE_IDS } from "../data/pages";
import { BASE_QUESTIONS } from "../data/questions";
import { CIDIKS_QUESTIONS } from "../data/questions-cidiks";
import { HARD_QUESTIONS } from "../data/questions-hard";
import { BASE_CARDS } from "../data/cards";
import { BASE_INFOGRAPHICS } from "../data/infographics";
import { cardsFromPage, questionsFromPages } from "./generators";
import { review } from "./srs";
import { today, uid } from "./util";

const EMPTY_PROGRESS: Progress = { attempts: [], cards: {}, read: {}, days: [] };
const DEFAULT_META: Meta = { people: { a: "Estudiante A", b: "Estudiante B" } };
const ME_KEY = "ead:me";
const SB_KEY = "ead:supabase";
const MAX_ATTEMPTS = 80;

type AllDocs = Record<Collection, Docs>;
const emptyDocs = (): AllDocs => Object.fromEntries(COLLECTIONS.map((c) => [c, {}])) as AllDocs;

type PendingWrite = { col: Collection; id: string; data: Record<string, unknown> | null };
const PENDING_KEY = "ead:pending";

/** Cola de cambios sin confirmar, guardada en el dispositivo: sobrevive a cerrar la app sin señal. */
function loadPending(): Map<string, PendingWrite> {
  const list = lsGet<PendingWrite[]>(PENDING_KEY, []);
  return new Map(list.filter((w) => w && COLLECTIONS.includes(w.col)).map((w) => [`${w.col}/${w.id}`, w]));
}

function readCache(pending: Map<string, PendingWrite>): AllDocs {
  const d = emptyDocs();
  for (const c of COLLECTIONS) d[c] = lsGet<Docs>(`ead:cache:${c}`, lsGet<Docs>(`ead:v1:${c}`, {}));
  for (const w of pending.values()) {
    if (w.data) d[w.col] = { ...d[w.col], [w.id]: w.data };
    else if (d[w.col][w.id]) {
      d[w.col] = { ...d[w.col] };
      delete d[w.col][w.id];
    }
  }
  return d;
}

/** Errores pasajeros (sin red, servidor caído o saturado): se reintenta en lugar de descartar el cambio. */
function isTransient(e: unknown) {
  const code = (e as { code?: string })?.code;
  return code === "unavailable" || code === "resource_exhausted" || e instanceof TypeError || (typeof navigator !== "undefined" && navigator.onLine === false);
}

export interface QStat {
  ok: number;
  bad: number;
}

interface StoreValue {
  ready: boolean;
  backend: Backend["kind"] | "pendiente";
  backendLabel: string;
  sync: SyncState;
  syncDetail?: string;
  me: PersonId | null;
  setMe(p: PersonId | null): void;
  meta: Meta;
  names: Record<PersonId, string>;
  setMeta(patch: Partial<Meta>): void;

  pages: PageDoc[];
  pageById: Map<string, PageDoc>;
  savePage(id: string, patch: Partial<PageDoc>): void;
  createPage(parent: string | null, title?: string, markdown?: string): string;
  deletePage(id: string): void;
  restorePage(id: string): void;

  questions: Question[]; // base + guardadas (sin las generadas de apuntes)
  noteQuestions: Question[]; // generadas automáticamente de los apuntes
  addQuestions(qs: Question[]): void;
  deleteQuestion(id: string): void;

  cards: Flashcard[]; // base + guardadas + generadas de apuntes
  addCards(cs: Flashcard[]): void;
  deleteCard(id: string): void;

  infographics: Infographic[];
  saveInfographic(inf: Infographic): void;
  deleteInfographic(id: string): void;

  progress: Record<PersonId, Progress>;
  qstats: Record<PersonId, Record<string, QStat>>;
  recordAttempt(a: Omit<Attempt, "id" | "date">): Attempt | null;
  reviewCard(cardId: string, grade: Grade): void;
  markRead(pageId: string, read: boolean): void;
  resetMyProgress(): void;

  duels: Duel[];
  createDuel(d: Omit<Duel, "id" | "createdAt" | "createdBy" | "results">): Duel | null;
  submitDuel(id: string, result: { correct: number; total: number; durationSec: number }): void;

  supabase: SupabaseConfig | null;
  setSupabase(cfg: SupabaseConfig | null): void;
  exportBackup(): string;
  importBackup(json: string): number;
}

const Ctx = createContext<StoreValue | null>(null);

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore fuera de StoreProvider");
  return v;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  // Escrituras que todavía no confirma el backend. Se superponen a lo que llega del servidor
  // para que un cambio de la otra persona no "deshaga" en pantalla (ni pise al guardar) uno propio.
  const pending = useRef<Map<string, PendingWrite>>(null as unknown as Map<string, PendingWrite>);
  pending.current ??= loadPending();
  const [docs, setDocs] = useState<AllDocs>(() => readCache(pending.current));
  const [backend, setBackend] = useState<Backend | null>(null);
  const [sync, setSync] = useState<SyncState>("conectando");
  const [syncDetail, setSyncDetail] = useState<string>();
  const [me, setMeState] = useState<PersonId | null>(() => lsGet<PersonId | null>(ME_KEY, null));
  const [supabase, setSupabaseState] = useState<SupabaseConfig | null>(() => lsGet<SupabaseConfig | null>(SB_KEY, null));
  const backendRef = useRef<Backend | null>(null);
  const timers = useRef(new Map<string, number>());

  const retries = useRef(new Map<string, { n: number; t: number }>());
  const savePending = useCallback(() => lsSet(PENDING_KEY, [...pending.current.values()]), []);

  const overlay = useCallback((col: Collection, d: Docs): Docs => {
    let merged: Docs | null = null;
    for (const w of pending.current.values()) {
      if (w.col !== col) continue;
      merged ??= { ...d };
      if (w.data) merged[w.id] = w.data;
      else delete merged[w.id];
    }
    return merged ?? d;
  }, []);

  const send = useCallback(
    (key: string) => {
      const w = pending.current.get(key);
      const b = backendRef.current;
      if (!w || !b || timers.current.has(key)) return; // sin backend aún: se envía cuando conecte
      const r = retries.current.get(key);
      if (r) window.clearTimeout(r.t);
      const p = w.data ? b.put(w.col, w.id, w.data) : b.remove(w.col, w.id);
      p.then(
        () => {
          retries.current.delete(key);
          if (pending.current.get(key) === w) {
            pending.current.delete(key);
            savePending();
          }
          if (retries.current.size === 0) setSync((s) => (s === "sin-conexion" ? (b.kind === "local" ? "local" : "sincronizado") : s));
        },
        (e: unknown) => {
          if (isTransient(e)) {
            // Sin señal o servidor ocupado: se conserva y se reintenta (3 s, 6 s, 12 s… hasta 1 min).
            const n = (retries.current.get(key)?.n ?? 0) + 1;
            const t = window.setTimeout(() => send(key), Math.min(60000, 3000 * 2 ** (n - 1)));
            retries.current.set(key, { n, t });
            setSync("sin-conexion");
            setSyncDetail("Sin conexión: tus cambios están a salvo en este dispositivo y se envían al volver la red.");
            return;
          }
          retries.current.delete(key);
          if (pending.current.get(key) === w) {
            pending.current.delete(key);
            savePending();
          }
          setSync("error");
          const code = (e as { code?: string })?.code;
          setSyncDetail(
            code === "invalid_argument"
              ? "No tienes permiso para guardar en los datos compartidos (pide acceso de Colaborador)."
              : code === "quota_exceeded"
                ? "Se llenó el espacio de la base compartida. Borra contenido que ya no uses."
                : e instanceof Error
                  ? e.message
                  : "No se pudo guardar.",
          );
        },
      );
    },
    [savePending],
  );

  // Al volver la red, enviar de inmediato lo que esperaba
  useEffect(() => {
    const onOnline = () => {
      for (const key of [...pending.current.keys()]) {
        retries.current.delete(key);
        send(key);
      }
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [send]);

  // Elegir backend: Artifact (db) → Supabase → local
  useEffect(() => {
    let cancelled = false;
    let stop: (() => void) | undefined;
    (async () => {
      let b: Backend = localBackend();
      if (inClaudeViewer()) {
        const db = await getCapability<Parameters<typeof artifactBackend>[0]>("db");
        if (db) b = artifactBackend(db);
      } else if (supabase?.url && supabase.anonKey && supabase.workspace) {
        b = supabaseBackend(supabase);
      }
      if (cancelled) return;
      backendRef.current = b;
      setBackend(b);
      stop = b.start(
        (col, d) => {
          const merged = overlay(col, d);
          setDocs((prev) => ({ ...prev, [col]: merged }));
          if (b.kind !== "local") lsSet(`ead:cache:${col}`, merged);
        },
        (s, detail) => {
          setSync(s);
          setSyncDetail(detail);
        },
      );
      // Lo que se escribió antes de conectar (p. ej. los nombres en la bienvenida)
      for (const key of [...pending.current.keys()]) send(key);
    })();
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [supabase, overlay, send]);

  /* ---------- escritura ---------- */
  const write = useCallback(
    (col: Collection, id: string, data: Record<string, unknown> | null, delay = 0) => {
      setDocs((prev) => {
        const next = { ...prev[col] };
        if (data) next[id] = data;
        else delete next[id];
        return { ...prev, [col]: next };
      });
      const key = `${col}/${id}`;
      pending.current.set(key, { col, id, data });
      savePending();
      window.clearTimeout(timers.current.get(key));
      timers.current.delete(key);
      if (delay)
        timers.current.set(
          key,
          window.setTimeout(() => {
            timers.current.delete(key);
            send(key);
          }, delay),
        );
      else send(key);
    },
    [send, savePending],
  );

  // Al cerrar o esconder la pestaña, enviar lo que esté esperando su pausa
  useEffect(() => {
    const flushAll = () => {
      for (const [key, t] of timers.current) {
        window.clearTimeout(t);
        timers.current.delete(key);
        send(key);
      }
    };
    const onHide = () => document.visibilityState === "hidden" && flushAll();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flushAll);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flushAll);
    };
  }, [send]);

  /* ---------- meta y personas ---------- */
  const meta: Meta = useMemo(() => {
    const m = docs.meta.main as Partial<Meta> | undefined;
    return { ...DEFAULT_META, ...m, people: { ...DEFAULT_META.people, ...(m?.people ?? {}) } };
  }, [docs.meta]);
  const setMeta = useCallback((patch: Partial<Meta>) => write("meta", "main", { ...meta, ...patch } as unknown as Record<string, unknown>), [meta, write]);
  const setMe = useCallback((p: PersonId | null) => {
    setMeState(p);
    lsSet(ME_KEY, p);
  }, []);

  /* ---------- páginas ---------- */
  const pages = useMemo(() => {
    const over = docs.pages as Record<string, Partial<PageDoc>>;
    const base = BASE_PAGES.map((p) => (over[p.id] ? { ...p, ...over[p.id], id: p.id, parent: p.parent, code: p.code, unit: p.unit, custom: false } : p));
    const custom = Object.entries(over)
      .filter(([id]) => !BASE_PAGE_IDS.has(id))
      .map(([id, d]) => ({ markdown: "", title: "Sin título", parent: null, ...d, id, custom: true }) as PageDoc);
    return [...base, ...custom].filter((p) => !p.deleted);
  }, [docs.pages]);
  const pageById = useMemo(() => new Map(pages.map((p) => [p.id, p])), [pages]);

  const savePage = useCallback(
    (id: string, patch: Partial<PageDoc>) => {
      const cur = (docs.pages[id] as Partial<PageDoc>) ?? {};
      const basePage = BASE_PAGES.find((p) => p.id === id);
      const merged = { ...(basePage ? { title: basePage.title, markdown: basePage.markdown } : {}), ...cur, ...patch, updatedAt: Date.now(), updatedBy: me ?? undefined };
      write("pages", id, JSON.parse(JSON.stringify(merged)), 900);
    },
    [docs.pages, me, write],
  );
  const createPage = useCallback(
    (parent: string | null, title = "Página nueva", markdown = "") => {
      const id = uid("p-");
      const parentPage = parent ? pages.find((p) => p.id === parent) : undefined;
      write("pages", id, { title, markdown, parent, unit: parentPage?.unit ?? null, custom: true, updatedAt: Date.now(), updatedBy: me, order: Date.now() });
      return id;
    },
    [me, pages, write],
  );
  const deletePage = useCallback(
    (id: string) => {
      if (BASE_PAGE_IDS.has(id)) return;
      // también borra las subpáginas propias
      const toDelete = [id];
      for (let i = 0; i < toDelete.length; i++) pages.filter((p) => p.parent === toDelete[i] && p.custom).forEach((p) => toDelete.push(p.id));
      toDelete.forEach((pid) => write("pages", pid, null));
    },
    [pages, write],
  );
  const restorePage = useCallback((id: string) => write("pages", id, null), [write]);

  /* ---------- preguntas, tarjetas e infografías ---------- */
  const questions = useMemo(() => [...BASE_QUESTIONS, ...CIDIKS_QUESTIONS, ...HARD_QUESTIONS, ...(Object.values(docs.questions) as unknown as Question[])], [docs.questions]);
  const noteQuestions = useMemo(() => questionsFromPages(pages.filter(isStudyPage)), [pages]);
  const addQuestions = useCallback((qs: Question[]) => qs.forEach((q) => write("questions", q.id, q as unknown as Record<string, unknown>)), [write]);
  const deleteQuestion = useCallback((id: string) => write("questions", id, null), [write]);

  const cards = useMemo(() => {
    const seen = new Set<string>();
    const out: Flashcard[] = [];
    for (const c of [...BASE_CARDS, ...(Object.values(docs.cards) as unknown as Flashcard[]), ...pages.filter(isStudyPage).flatMap(cardsFromPage)]) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      out.push(c);
    }
    return out;
  }, [docs.cards, pages]);
  const addCards = useCallback((cs: Flashcard[]) => cs.forEach((c) => write("cards", c.id, c as unknown as Record<string, unknown>)), [write]);
  const deleteCard = useCallback((id: string) => write("cards", id, null), [write]);

  const infographics = useMemo(() => {
    const over = docs.infographics as unknown as Record<string, Infographic>;
    const base = BASE_INFOGRAPHICS.map((b) => (over[b.id] ? { ...b, ...over[b.id], id: b.id } : b)).filter((b) => !(over[b.id] as { deleted?: boolean })?.deleted);
    const custom = Object.entries(over)
      .filter(([id, v]) => !BASE_INFOGRAPHICS.some((b) => b.id === id) && !(v as { deleted?: boolean }).deleted)
      .map(([id, v]) => ({ ...v, id }));
    return [...custom.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0)), ...base];
  }, [docs.infographics]);
  const saveInfographic = useCallback(
    (inf: Infographic) => write("infographics", inf.id, JSON.parse(JSON.stringify({ ...inf, updatedAt: Date.now(), updatedBy: me ?? undefined })), 600),
    [me, write],
  );
  const deleteInfographic = useCallback(
    (id: string) => (BASE_INFOGRAPHICS.some((b) => b.id === id) ? write("infographics", id, { deleted: true }) : write("infographics", id, null)),
    [write],
  );

  /* ---------- progreso por persona ---------- */
  const progress = useMemo(() => {
    const get = (p: PersonId) => ({ ...EMPTY_PROGRESS, ...((docs.progress[p] as Partial<Progress>) ?? {}) }) as Progress;
    return { a: get("a"), b: get("b") };
  }, [docs.progress]);

  const qstats = useMemo(() => {
    const build = (p: Progress) => {
      const s: Record<string, QStat> = {};
      for (const a of p.attempts)
        for (const r of a.answered ?? []) {
          s[r.id] ??= { ok: 0, bad: 0 };
          if (r.ok) s[r.id].ok++;
          else s[r.id].bad++;
        }
      return s;
    };
    return { a: build(progress.a), b: build(progress.b) };
  }, [progress]);

  const writeProgress = useCallback(
    (p: PersonId, next: Progress, delay: number) => {
      const day = today();
      const days = next.days.includes(day) ? next.days : [...next.days, day].slice(-120);
      write("progress", p, JSON.parse(JSON.stringify({ ...next, days })), delay);
    },
    [write],
  );

  const recordAttempt = useCallback(
    (a: Omit<Attempt, "id" | "date">) => {
      if (!me) return null;
      const attempt: Attempt = { ...a, id: uid("at-"), date: Date.now() };
      const cur = progress[me];
      writeProgress(me, { ...cur, attempts: [...cur.attempts, attempt].slice(-MAX_ATTEMPTS) }, 0);
      return attempt;
    },
    [me, progress, writeProgress],
  );

  const reviewCard = useCallback(
    (cardId: string, grade: Grade) => {
      if (!me) return;
      const cur = progress[me];
      writeProgress(me, { ...cur, cards: { ...cur.cards, [cardId]: review(cur.cards[cardId], grade) } }, 1500);
    },
    [me, progress, writeProgress],
  );

  const markRead = useCallback(
    (pageId: string, read: boolean) => {
      if (!me) return;
      const cur = progress[me];
      const r = { ...cur.read };
      if (read) r[pageId] = Date.now();
      else delete r[pageId];
      writeProgress(me, { ...cur, read: r }, 0);
    },
    [me, progress, writeProgress],
  );

  const resetMyProgress = useCallback(() => {
    if (me) write("progress", me, { ...EMPTY_PROGRESS });
  }, [me, write]);

  /* ---------- duelos ---------- */
  // Los resultados de un duelo salen del historial de cada persona (cada una escribe solo el suyo),
  // así no se pisan si las dos entregan al mismo tiempo. `results` del documento queda como respaldo.
  const duels = useMemo(
    () =>
      (Object.entries(docs.duels) as [string, unknown][])
        .map(([id, d]) => {
          const duel = { ...(d as Duel), id };
          const results = { ...(duel.results ?? {}) };
          for (const p of ["a", "b"] as PersonId[]) {
            const at = progress[p].attempts.find((x) => x.duelId === id);
            if (at) results[p] = { correct: at.correct, total: at.total, durationSec: at.durationSec, date: at.date };
          }
          return { ...duel, results };
        })
        .sort((x, y) => y.createdAt - x.createdAt),
    [docs.duels, progress],
  );
  const createDuel = useCallback(
    (d: Omit<Duel, "id" | "createdAt" | "createdBy" | "results">) => {
      if (!me) return null;
      const duel: Duel = { ...d, id: uid("d-"), createdAt: Date.now(), createdBy: me, results: {} };
      write("duels", duel.id, duel as unknown as Record<string, unknown>);
      return duel;
    },
    [me, write],
  );
  const submitDuel = useCallback(
    (id: string, result: { correct: number; total: number; durationSec: number }) => {
      if (!me) return;
      const d = docs.duels[id] as unknown as Duel | undefined;
      if (!d) return;
      write("duels", id, { ...d, results: { ...d.results, [me]: { ...result, date: Date.now() } } } as unknown as Record<string, unknown>);
    },
    [docs.duels, me, write],
  );

  /* ---------- respaldo ---------- */
  const exportBackup = useCallback(() => JSON.stringify({ app: "cuaderno-ead", version: 1, exportedAt: new Date().toISOString(), docs }, null, 2), [docs]);
  const importBackup = useCallback(
    (json: string) => {
      const parsed = JSON.parse(json) as { app?: string; docs?: Partial<AllDocs> };
      if (parsed.app !== "cuaderno-ead" || !parsed.docs) throw new Error("El archivo no es un respaldo del Cuaderno EAD.");
      let count = 0;
      for (const col of COLLECTIONS) {
        for (const [id, data] of Object.entries(parsed.docs[col] ?? {})) {
          write(col, id, data as Record<string, unknown>);
          count++;
        }
      }
      return count;
    },
    [write],
  );

  const setSupabase = useCallback((cfg: SupabaseConfig | null) => {
    lsSet(SB_KEY, cfg);
    setSupabaseState(cfg);
  }, []);

  const value: StoreValue = {
    ready: !!backend,
    backend: backend?.kind ?? "pendiente",
    backendLabel: backend?.label ?? "Conectando…",
    sync,
    syncDetail,
    me,
    setMe,
    meta,
    names: meta.people,
    setMeta,
    pages,
    pageById,
    savePage,
    createPage,
    deletePage,
    restorePage,
    questions,
    noteQuestions,
    addQuestions,
    deleteQuestion,
    cards,
    addCards,
    deleteCard,
    infographics,
    saveInfographic,
    deleteInfographic,
    progress,
    qstats,
    recordAttempt,
    reviewCard,
    markRead,
    resetMyProgress,
    duels,
    createDuel,
    submitDuel,
    supabase,
    setSupabase,
    exportBackup,
    importBackup,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Une los códigos del temario con la página que los explica (algunos temas comparten página). */
const TOPIC_ALIAS: Record<string, string> = {
  "2.7.4": "2.7.3",
  "2.7.5": "2.7.3",
  "2.7.2.1": "2.7.2",
  "3.1.7": "3.1.6",
  "3.1.9": "3.1.8",
  "4.2.2": "4.2.1",
  "4.2.3": "4.2.1",
  "4.2.5": "4.2.4",
  "4.2.6": "4.2.4",
  "4.2.8": "4.2.7",
  "4.2.9": "4.2.7",
  "4.1.1": "4.1",
};

/** Páginas de las que salen tarjetas y preguntas automáticas: temas del programa y páginas propias
 *  dentro de una unidad. Se excluyen guías de procedimiento (p. ej. la de la exposición). */
export function isStudyPage(p: PageDoc) {
  return !!(p.unit && p.parent && (p.code || p.custom));
}

export function pageForTopic(pages: PageDoc[], topic: string): PageDoc | undefined {
  const code = TOPIC_ALIAS[topic] ?? topic;
  return pages.find((p) => p.code === code && p.unit);
}
