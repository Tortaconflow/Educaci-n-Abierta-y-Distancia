import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "../lib/store";
import { takeIntent } from "../lib/intent";
import { UNITS, unitName } from "../data/syllabus";
import { ConfirmButton, Icon, useToast } from "../components/ui";
import { dueToday, isMastered, isNew, previewIntervals, RATINGS } from "../lib/srs";
import { shuffle, uid } from "../lib/util";
import type { Flashcard } from "../lib/types";

export default function Flashcards({ go }: { go: (r: string) => void }) {
  const { cards, me, progress, reviewCard, addCards, deleteCard, pageById } = useStore();
  const toast = useToast();
  const intent = useRef(takeIntent("tarjetas")).current;
  const [units, setUnits] = useState<number[]>(intent?.pageId ? [pageById.get(intent.pageId)?.unit ?? 1] : [1, 2, 3, 4]);
  const [pageFilter, setPageFilter] = useState<string | undefined>(intent?.pageId);
  const [session, setSession] = useState<{ queue: Flashcard[]; i: number; flipped: boolean; done: number } | null>(null);
  const [tab, setTab] = useState<"estudiar" | "explorar">("estudiar");
  const [draft, setDraft] = useState({ front: "", back: "", unit: 1 });
  const [filter, setFilter] = useState("");

  const state = me ? progress[me].cards : {};
  const deck = useMemo(() => {
    let d = cards.filter((c) => units.includes(c.unit));
    if (pageFilter) {
      const p = pageById.get(pageFilter);
      d = d.filter((c) => c.id.startsWith(`ap-${pageFilter}-`) || (p?.code && c.topic === p.code));
    }
    return d;
  }, [cards, units, pageFilter, pageById]);
  const today = dueToday(deck, state);
  const due = [...today.reviews, ...shuffle(today.fresh).slice(0, today.newAllowed)];
  const newOnes = today.fresh;
  const mastered = deck.filter((c) => isMastered(state[c.id]));

  const start = (list: Flashcard[]) => {
    // primero las vencidas que ya se estudiaron, luego nuevas (máx. 20 nuevas por sesión)
    const reviews = shuffle(list.filter((c) => !isNew(state[c.id])));
    const fresh = shuffle(list.filter((c) => isNew(state[c.id])));
    const queue = [...reviews, ...fresh];
    if (queue.length) setSession({ queue, i: 0, flipped: false, done: 0 });
  };

  const current = session ? session.queue[session.i] : undefined;
  const intervals = useMemo(() => (current ? previewIntervals(state[current.id]) : {}), [current, state]);

  const rate = (grade: (typeof RATINGS)[number]["grade"]) => {
    if (!session || !current) return;
    reviewCard(current.id, grade);
    const queue = session.queue.slice();
    // "Otra vez" la vuelve a poner al final de la sesión
    if (grade === 1) queue.push(current);
    const i = session.i + 1;
    if (i >= queue.length) {
      setSession(null);
      toast(`Sesión terminada: ${session.done + 1} repasos`);
    } else setSession({ queue, i, flipped: false, done: session.done + 1 });
  };

  useEffect(() => {
    if (!session) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        setSession((s) => (s ? { ...s, flipped: !s.flipped } : s));
      } else if (session.flipped && ["1", "2", "3", "4"].includes(e.key)) rate(Number(e.key) as 1 | 2 | 3 | 4);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (session && current) {
    return (
      <div className="content narrow">
        <div className="row between">
          <span className="muted" style={{ fontSize: "0.85rem" }}>
            <span className="num">{session.i + 1}</span> de <span className="num">{session.queue.length}</span> · {unitName(current.unit)} {current.topic}
            {isNew(state[current.id]) && <span className="pill info" style={{ marginLeft: 6 }}>Nueva</span>}
          </span>
          <button className="btn ghost sm" onClick={() => setSession(null)}>Terminar</button>
        </div>
        <div className="progress-line"><i style={{ width: `${(session.i / session.queue.length) * 100}%` }} /></div>
        <div className={`flash ${session.flipped ? "flipped" : ""}`}>
          <div className="flash-inner" onClick={() => setSession({ ...session, flipped: !session.flipped })} role="button" tabIndex={0} aria-label={session.flipped ? "Ver pregunta" : "Ver respuesta"}>
            <div className="flash-face" aria-hidden={session.flipped}>
              <span className="eyebrow" style={{ textAlign: "center" }}>Pregunta</span>
              <p className="front-text">{current.front}</p>
              <span className="faint" style={{ textAlign: "center", fontSize: "0.8rem" }}>Toca la tarjeta<span className="kbd-hint">&nbsp;o presiona <span className="kbd">Espacio</span></span> para voltearla</span>
            </div>
            <div className="flash-face back" aria-hidden={!session.flipped}>
              <span className="eyebrow">Respuesta</span>
              <p className="front-text" style={{ textAlign: "left", fontSize: "1.1rem" }}>{current.front}</p>
              <p className="back-text">{current.back}</p>
            </div>
          </div>
        </div>
        {session.flipped ? (
          <div className="rate-row">
            {RATINGS.map((r) => (
              <button key={r.grade} className="rate-btn" data-g={r.grade} onClick={() => rate(r.grade)}>
                {r.label}
                <small>{intervals[r.grade]} · {r.key}</small>
              </button>
            ))}
          </div>
        ) : (
          <button className="btn primary" onClick={() => setSession({ ...session, flipped: true })}>Mostrar respuesta</button>
        )}
      </div>
    );
  }

  const shown = deck.filter((c) => !filter || (c.front + " " + c.back).toLowerCase().includes(filter.toLowerCase()));
  return (
    <div className="content narrow">
      <header className="stack" style={{ gap: 6 }}>
        <span className="eyebrow">Repetición espaciada · FSRS</span>
        <h1>Tarjetas</h1>
        <p className="muted">El algoritmo programa cada tarjeta justo antes de que la olvides. Cada persona lleva su propio calendario de repaso.</p>
      </header>

      <div className="chips">
        <button className="chip" aria-pressed={tab === "estudiar"} onClick={() => setTab("estudiar")}>Estudiar</button>
        <button className="chip" aria-pressed={tab === "explorar"} onClick={() => setTab("explorar")}>Explorar y crear ({deck.length})</button>
      </div>

      <section className="panel stack" style={{ gap: 14 }}>
        <div className="chips">
          {UNITS.map((u) => (
            <button key={u.n} className="chip" aria-pressed={units.includes(u.n)} onClick={() => { setPageFilter(undefined); setUnits((x) => (x.includes(u.n) ? (x.length > 1 ? x.filter((y) => y !== u.n) : x) : [...x, u.n].sort())); }}>Unidad {u.roman}</button>
          ))}
          {pageFilter && (
            <button className="chip" aria-pressed onClick={() => setPageFilter(undefined)}>
              Solo «{pageById.get(pageFilter)?.title}» <Icon name="x" size={14} className="" />
            </button>
          )}
        </div>
        {tab === "estudiar" && (
          <>
            <div className="grid cols-3">
              <div className="stack" style={{ gap: 2 }}><span className="eyebrow">Para hoy</span><span className="score-big num" style={{ fontSize: "2rem" }}>{due.length}</span></div>
              <div className="stack" style={{ gap: 2 }}><span className="eyebrow">Sin estudiar</span><span className="score-big num" style={{ fontSize: "2rem" }}>{newOnes.length}</span></div>
              <div className="stack" style={{ gap: 2 }}><span className="eyebrow">Dominadas</span><span className="score-big num" style={{ fontSize: "2rem", color: "var(--ok)" }}>{mastered.length}</span></div>
            </div>
            <div className="row end">
              <button className="btn" onClick={() => start(shuffle(deck).slice(0, 30))} disabled={!me || !deck.length}>Repaso libre (30)</button>
              <button className="btn primary" onClick={() => start(due)} disabled={!me || !due.length}><Icon name="cards" className="" /> Estudiar {due.length}</button>
            </div>
            <p className="faint" style={{ fontSize: "0.8rem" }}>Para hoy: {today.reviews.length} repasos pendientes + hasta {Math.min(today.newAllowed, today.fresh.length)} nuevas (máximo 20 nuevas al día para no saturarte).</p>
            {due.length === 0 && deck.length > 0 && <p className="notice info">Al día. Vuelve más tarde o haz un repaso libre.</p>}
          </>
        )}
      </section>

      {tab === "explorar" && (
        <>
          <section className="panel stack">
            <h2>Nueva tarjeta</h2>
            <label className="field"><span>Frente (pregunta o concepto)</span><input id="card-front" className="input" value={draft.front} onChange={(e) => setDraft({ ...draft, front: e.target.value })} /></label>
            <label className="field"><span>Reverso (respuesta)</span><textarea id="card-back" className="textarea" style={{ minHeight: 80 }} value={draft.back} onChange={(e) => setDraft({ ...draft, back: e.target.value })} /></label>
            <div className="row between">
              <select className="select" id="card-unit" style={{ width: "auto" }} value={draft.unit} onChange={(e) => setDraft({ ...draft, unit: Number(e.target.value) })}>
                {UNITS.map((u) => <option key={u.n} value={u.n}>Unidad {u.roman}</option>)}
              </select>
              <button className="btn primary" disabled={!draft.front.trim() || !draft.back.trim()} onClick={() => { addCards([{ id: uid("cm-"), unit: draft.unit, topic: "", front: draft.front.trim(), back: draft.back.trim(), source: "manual" }]); setDraft({ ...draft, front: "", back: "" }); toast("Tarjeta agregada al mazo compartido"); }}>Agregar</button>
            </div>
            <p className="faint" style={{ fontSize: "0.8rem" }}>Tip: en los apuntes, cada línea con la forma <b>**Término**: definición</b> se convierte sola en tarjeta. También puedes <a href="#generar" onClick={() => go("generar")}>generarlas con IA</a>.</p>
          </section>
          <section className="stack">
            <input className="input" id="card-filter" placeholder="Filtrar tarjetas…" value={filter} onChange={(e) => setFilter(e.target.value)} />
            {shown.slice(0, 200).map((c) => (
              <div key={c.id} className="panel stack" style={{ gap: 4, padding: 12 }}>
                <div className="row between">
                  <b>{c.front}</b>
                  <span className="row" style={{ gap: 4 }}>
                    <span className="pill">{unitName(c.unit)}{c.topic ? ` · ${c.topic}` : ""}</span>
                    {c.source && c.source !== "base" && <span className="pill info">{c.source === "apuntes" ? "De los apuntes" : c.source === "ia" ? "IA" : "Nuestra"}</span>}
                    {isMastered(state[c.id]) && <span className="pill ok">Dominada</span>}
                    {(c.source === "ia" || c.source === "manual") && <ConfirmButton className="btn icon sm ghost" onConfirm={() => deleteCard(c.id)}><Icon name="trash" size={14} className="" /></ConfirmButton>}
                  </span>
                </div>
                <p className="muted" style={{ fontSize: "0.88rem" }}>{c.back}</p>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
