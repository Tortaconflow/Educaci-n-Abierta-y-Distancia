import { useEffect, useRef, useState } from "react";
import { useStore } from "../lib/store";
import { takeIntent } from "../lib/intent";
import { AiError, detectProvider, generate, IS_ARTIFACT_BUILD, type GenKind, type Provider } from "../lib/ai";
import { cardsFromPage, infographicFromPage, questionsFromPages } from "../lib/generators";
import { FitStage, InfographicView } from "../components/InfographicView";
import { Icon, useToast } from "../components/ui";
import { UNITS } from "../data/syllabus";
import type { Flashcard, Infographic, Question } from "../lib/types";

const KINDS: { id: GenKind; label: string; hint: string }[] = [
  { id: "questions", label: "Preguntas de examen", hint: "Opción múltiple y verdadero/falso con explicación" },
  { id: "cards", label: "Tarjetas", hint: "Para repetición espaciada" },
  { id: "infographic", label: "Infografía", hint: "Elige plantilla y redacta los textos" },
];

export default function Generate({ go }: { go: (r: string) => void }) {
  const { pages, pageById, addQuestions, addCards, saveInfographic } = useStore();
  const toast = useToast();
  const intent = useRef(takeIntent("generar")).current;
  const [provider, setProvider] = useState<Provider | "buscando">("buscando");
  const [source, setSource] = useState<"page" | "text">("page");
  const [pageId, setPageId] = useState(intent?.pageId ?? "u1-04");
  const [text, setText] = useState("");
  const [unit, setUnit] = useState(1);
  const [kind, setKind] = useState<GenKind>("questions");
  const [count, setCount] = useState(8);
  const [difficulty, setDifficulty] = useState<"básica" | "media" | "alta">("media");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ questions?: Question[]; cards?: Flashcard[]; infographic?: Infographic } | null>(null);
  const [keep, setKeep] = useState<Record<string, boolean>>({});
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    let alive = true;
    detectProvider().then((p) => alive && setProvider(p));
    return () => {
      alive = false;
      abort.current?.abort();
    };
  }, []);

  const page = pageById.get(pageId);
  const studyPages = pages.filter((p) => p.unit);
  const material = source === "page" ? (page ? `# ${page.code ?? ""} ${page.title}\n\n${page.markdown}` : "") : text;
  const label = source === "page" ? (page ? `${page.code ?? ""} ${page.title}`.trim() : "") : "el material proporcionado";
  const unitN = source === "page" ? page?.unit ?? 1 : unit;
  const topic = source === "page" ? page?.code ?? "" : "";

  const show = (r: typeof result) => {
    setResult(r);
    const k: Record<string, boolean> = {};
    r?.questions?.forEach((q) => (k[q.id] = true));
    r?.cards?.forEach((c) => (k[c.id] = true));
    setKeep(k);
  };

  const runAi = async () => {
    if (!provider || provider === "buscando" || material.trim().length < 80) return;
    setBusy(true);
    setError("");
    setResult(null);
    abort.current = new AbortController();
    try {
      const r = await generate({ kind, text: material.slice(0, 60000), topicLabel: label, unit: unitN, topic, count, difficulty }, provider, abort.current.signal);
      show(r);
    } catch (e) {
      setError(e instanceof AiError ? e.message : "No se pudo generar. Intenta de nuevo.");
    } finally {
      setBusy(false);
    }
  };

  const runOffline = () => {
    setError("");
    if (source !== "page" || !page) {
      setError("La generación sin IA funciona a partir de una página de apuntes.");
      return;
    }
    if (kind === "questions") {
      const qs = questionsFromPages(pages.filter((p) => p.unit), [page.id]);
      if (!qs.length) setError("Esta página no tiene definiciones con la forma «**Término**: definición». Agrégalas en el apunte o usa IA.");
      else show({ questions: qs.map((q) => ({ ...q, id: `${q.id}-g${Date.now().toString(36)}`, source: "manual" })) });
    } else if (kind === "cards") {
      const cs = cardsFromPage(page);
      if (!cs.length) setError("Esta página no tiene definiciones con la forma «**Término**: definición».");
      else show({ cards: cs.map((c) => ({ ...c, id: `${c.id}-g${Date.now().toString(36)}`, source: "manual" })) });
    } else show({ infographic: infographicFromPage(page) });
  };

  const save = () => {
    if (!result) return;
    if (result.questions) {
      const qs = result.questions.filter((q) => keep[q.id]);
      addQuestions(qs);
      toast(`${qs.length} preguntas guardadas en el banco compartido`);
    }
    if (result.cards) {
      const cs = result.cards.filter((c) => keep[c.id]);
      addCards(cs);
      toast(`${cs.length} tarjetas agregadas al mazo`);
    }
    if (result.infographic) {
      saveInfographic(result.infographic);
      go(`i-${result.infographic.id}`);
      return;
    }
    setResult(null);
  };

  return (
    <div className="content narrow">
      <header className="stack" style={{ gap: 6 }}>
        <span className="eyebrow">Generador</span>
        <h1>Generar con IA</h1>
        <p className="muted">Convierte un apunte (o un texto que peguen) en preguntas, tarjetas o una infografía. Revisa lo que se genera antes de guardarlo: queda disponible para ambas personas.</p>
      </header>

      {provider === "buscando" ? null : provider ? (
        <p className="notice info">
          {provider === "claude-artifact" ? "IA disponible: usa Claude con tu propia cuenta. La primera vez te pedirá permiso." : "IA disponible con tu clave de la API de Claude (guardada solo en este navegador)."}
        </p>
      ) : (
        <p className="notice">
          {IS_ARTIFACT_BUILD
            ? "La IA no está disponible en esta vista. Puedes usar la generación sin IA, que funciona con las definiciones de los apuntes."
            : <>Para generar con IA, agrega una clave de la API de Claude en <a href="#ajustes">Ajustes</a>. Mientras tanto puedes usar la generación sin IA, que funciona con las definiciones de los apuntes.</>}
        </p>
      )}

      <section className="panel stack" style={{ gap: 16 }}>
        <div className="field">
          <span>Material</span>
          <div className="chips">
            <button className="chip" aria-pressed={source === "page"} onClick={() => setSource("page")}>Una página de apuntes</button>
            <button className="chip" aria-pressed={source === "text"} onClick={() => setSource("text")}>Pegar texto (lectura, diapositivas…)</button>
          </div>
        </div>
        {source === "page" ? (
          <label className="field">
            <span>Página</span>
            <select className="select" id="gen-page" value={pageId} onChange={(e) => setPageId(e.target.value)}>
              {studyPages.map((p) => <option key={p.id} value={p.id}>{p.code ? `${p.code} · ` : ""}{p.title}</option>)}
            </select>
          </label>
        ) : (
          <>
            <label className="field">
              <span>Texto</span>
              <textarea id="gen-text" className="textarea" style={{ minHeight: 180 }} placeholder="Pega aquí el fragmento de la lectura o tus notas de clase" value={text} onChange={(e) => setText(e.target.value)} />
            </label>
            <label className="field">
              <span>Unidad a la que pertenece</span>
              <select className="select" id="gen-unit" value={unit} onChange={(e) => setUnit(Number(e.target.value))}>
                {UNITS.map((u) => <option key={u.n} value={u.n}>Unidad {u.roman} · {u.short}</option>)}
              </select>
            </label>
          </>
        )}
        <div className="field">
          <span>¿Qué quieres crear?</span>
          <div className="chips">
            {KINDS.map((k) => <button key={k.id} className="chip" title={k.hint} aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>{k.label}</button>)}
          </div>
        </div>
        {kind !== "infographic" && (
          <div className="grid cols-2">
            <div className="field">
              <span>Cantidad</span>
              <div className="chips">{[5, 8, 12, 20].map((n) => <button key={n} className="chip num" aria-pressed={count === n} onClick={() => setCount(n)}>{n}</button>)}</div>
            </div>
            {kind === "questions" && (
              <div className="field">
                <span>Dificultad</span>
                <div className="chips">{(["básica", "media", "alta"] as const).map((d) => <button key={d} className="chip" aria-pressed={difficulty === d} onClick={() => setDifficulty(d)}>{d}</button>)}</div>
              </div>
            )}
          </div>
        )}
        {error && <p className="notice bad">{error}</p>}
        <div className="row end">
          <button className="btn" onClick={runOffline} disabled={busy || source !== "page"}>Generar sin IA</button>
          {busy ? (
            <button className="btn" onClick={() => abort.current?.abort()}>Cancelar</button>
          ) : null}
          <button className="btn primary" onClick={runAi} disabled={busy || !provider || provider === "buscando" || material.trim().length < 80}>
            <Icon name="sparkles" className="" /> {busy ? "Generando…" : "Generar con IA"}
          </button>
        </div>
      </section>

      {result && (
        <section className="stack">
          <div className="row between">
            <h2>Revisa antes de guardar</h2>
            <div className="row">
              <button className="btn ghost" onClick={() => setResult(null)}>Descartar</button>
              <button className="btn primary" onClick={save}>{result.infographic ? "Guardar y editar" : `Guardar ${Object.values(keep).filter(Boolean).length}`}</button>
            </div>
          </div>
          {result.questions?.map((q) => (
            <label key={q.id} className="panel row" style={{ alignItems: "flex-start", flexWrap: "nowrap", cursor: "pointer" }}>
              <input type="checkbox" checked={!!keep[q.id]} onChange={(e) => setKeep({ ...keep, [q.id]: e.target.checked })} style={{ marginTop: 4 }} />
              <span className="stack" style={{ gap: 4, minWidth: 0 }}>
                <b style={{ whiteSpace: "pre-line" }}>{q.prompt}</b>
                <ol type="A" style={{ margin: 0, paddingLeft: 20, fontSize: "0.9rem" }}>
                  {q.options.map((o, i) => <li key={i} style={{ fontWeight: i === q.answer ? 700 : 400, color: i === q.answer ? "var(--ok)" : undefined }}>{o}</li>)}
                </ol>
                <span className="muted" style={{ fontSize: "0.85rem" }}>{q.explanation}</span>
              </span>
            </label>
          ))}
          {result.cards?.map((c) => (
            <label key={c.id} className="panel row" style={{ alignItems: "flex-start", flexWrap: "nowrap", cursor: "pointer" }}>
              <input type="checkbox" checked={!!keep[c.id]} onChange={(e) => setKeep({ ...keep, [c.id]: e.target.checked })} style={{ marginTop: 4 }} />
              <span className="stack" style={{ gap: 2 }}>
                <b>{c.front}</b>
                <span className="muted" style={{ fontSize: "0.9rem" }}>{c.back}</span>
              </span>
            </label>
          ))}
          {result.infographic && (
            <FitStage><InfographicView inf={result.infographic} /></FitStage>
          )}
        </section>
      )}
    </div>
  );
}
