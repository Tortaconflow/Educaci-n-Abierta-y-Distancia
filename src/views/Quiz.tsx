import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "../lib/store";
import { takeIntent } from "../lib/intent";
import { UNITS } from "../data/syllabus";
import QuestionCard from "../components/QuestionCard";
import { Icon } from "../components/ui";
import { weightedPick } from "../lib/generators";
import { pct, shuffle } from "../lib/util";
import type { Question } from "../lib/types";

type Mode = "inteligente" | "aleatorio" | "errores" | "dificiles";

export default function Quiz({ go }: { go: (r: string) => void }) {
  const { questions, noteQuestions, qstats, me, recordAttempt } = useStore();
  const intent = useRef(takeIntent("cuestionario")).current;
  const [units, setUnits] = useState<number[]>(intent?.unit ? [intent.unit] : [1, 2, 3, 4]);
  const [topic, setTopic] = useState<string>(intent?.topic ?? "");
  const [count, setCount] = useState(10);
  const [mode, setMode] = useState<Mode>(intent?.mode ?? "inteligente");
  const [tag, setTag] = useState<string>(intent?.tag ?? "");
  const [withNotes, setWithNotes] = useState(true);
  const [run, setRun] = useState<{ qs: Question[]; i: number; answers: (number | undefined)[]; start: number } | null>(null);
  const [done, setDone] = useState(false);

  const pool = useMemo(() => {
    let all = [...questions, ...(withNotes ? noteQuestions : [])].filter((q) => units.includes(q.unit));
    if (tag) all = all.filter((q) => q.tags?.includes(tag));
    return topic ? all.filter((q) => q.topic === topic || q.topic.startsWith(topic + ".")) : all;
  }, [questions, noteQuestions, withNotes, units, topic, tag]);
  const hardPool = pool.filter((q) => q.difficulty === "alta");
  const myStats = me ? qstats[me] : {};
  const wrongPool = pool.filter((q) => (myStats[q.id]?.bad ?? 0) > (myStats[q.id]?.ok ?? 0));
  const topics = useMemo(() => [...new Set([...questions, ...noteQuestions].filter((q) => units.includes(q.unit)).map((q) => q.topic))].sort((a, b) => a.localeCompare(b, "es", { numeric: true })), [questions, noteQuestions, units]);

  const start = (list?: Question[]) => {
    let qs: Question[];
    if (list) qs = shuffle(list);
    else if (mode === "errores") qs = shuffle(wrongPool).slice(0, count);
    else if (mode === "aleatorio") qs = shuffle(pool).slice(0, count);
    else if (mode === "dificiles") qs = weightedPick(hardPool, count, myStats);
    else qs = weightedPick(pool, count, myStats);
    if (!qs.length) return;
    setRun({ qs, i: 0, answers: [], start: Date.now() });
    setDone(false);
  };

  const finish = () => {
    if (!run) return;
    const answered = run.qs.map((q, i) => ({ id: q.id, ok: run.answers[i] === q.answer }));
    recordAttempt({
      kind: "quiz",
      units: [...new Set(run.qs.map((q) => q.unit))],
      total: run.qs.length,
      correct: answered.filter((a) => a.ok).length,
      durationSec: Math.round((Date.now() - run.start) / 1000),
      wrongIds: answered.filter((a) => !a.ok).map((a) => a.id),
      answered,
    });
    setDone(true);
  };

  // Enter = siguiente
  useEffect(() => {
    if (!run || done) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || run.answers[run.i] === undefined) return;
      if (run.i + 1 < run.qs.length) setRun({ ...run, i: run.i + 1 });
      else finish();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (run && done) {
    const correct = run.qs.filter((q, i) => run.answers[i] === q.answer).length;
    const wrong = run.qs.filter((q, i) => run.answers[i] !== q.answer);
    const p = pct(correct, run.qs.length);
    return (
      <div className="content narrow">
        <section className="panel stack" style={{ alignItems: "center", textAlign: "center", padding: 28 }}>
          <span className="eyebrow">Resultado</span>
          <span className="score-big num" style={{ color: p >= 80 ? "var(--ok)" : p >= 60 ? "var(--marigold)" : "var(--bad)" }}>{p}%</span>
          <p className="muted">{correct} de {run.qs.length} correctas · equivale a {(p / 10).toFixed(1)} en escala de 10</p>
          <div className="row" style={{ justifyContent: "center" }}>
            {wrong.length > 0 && <button className="btn primary" onClick={() => start(wrong)}>Repetir las {wrong.length} falladas</button>}
            <button className="btn" onClick={() => { setRun(null); setDone(false); }}>Nuevo cuestionario</button>
            <button className="btn ghost" onClick={() => go("progreso")}>Ver progreso</button>
          </div>
        </section>
        <section className="stack">
          <h2>Revisión</h2>
          {run.qs.map((q, i) => (
            <div className="panel" key={q.id + i}>
              <QuestionCard q={q} chosen={run.answers[i]} onChoose={() => undefined} reveal index={i} total={run.qs.length} />
            </div>
          ))}
        </section>
      </div>
    );
  }

  if (run) {
    const q = run.qs[run.i];
    const chosen = run.answers[run.i];
    return (
      <div className="content narrow">
        <div className="progress-line"><i style={{ width: `${((run.i + (chosen !== undefined ? 1 : 0)) / run.qs.length) * 100}%` }} /></div>
        <section className="panel">
          <QuestionCard
            q={q}
            chosen={chosen}
            reveal={chosen !== undefined}
            index={run.i}
            total={run.qs.length}
            onChoose={(c) => {
              if (chosen !== undefined) return;
              const answers = run.answers.slice();
              answers[run.i] = c;
              setRun({ ...run, answers });
            }}
          />
        </section>
        <div className="row between">
          <button className="btn ghost" onClick={() => setRun(null)}>Salir</button>
          {chosen !== undefined && (
            run.i + 1 < run.qs.length ? (
              <button className="btn primary" onClick={() => setRun({ ...run, i: run.i + 1 })}>Siguiente <span className="kbd kbd-hint" style={{ color: "inherit", borderColor: "currentColor" }}>Enter</span></button>
            ) : (
              <button className="btn primary" onClick={finish}>Ver resultado</button>
            )
          )}
        </div>
      </div>
    );
  }

  const available = mode === "errores" ? wrongPool.length : mode === "dificiles" ? hardPool.length : pool.length;
  return (
    <div className="content narrow">
      <header className="stack" style={{ gap: 6 }}>
        <span className="eyebrow">Práctica con retroalimentación inmediata</span>
        <h1>Cuestionarios</h1>
        <p className="muted">Cada respuesta muestra la explicación y el apunte del tema. Tus resultados alimentan el repaso inteligente y el tablero de progreso.</p>
      </header>
      <section className="panel stack" style={{ gap: 16 }}>
        {tag && (
          <div className="chips">
            <button className="chip" aria-pressed onClick={() => setTag("")}>
              Solo preguntas de aplicación {tag === "cidiks" ? "(Proyecto CÍDIKS)" : `(${tag})`} <Icon name="x" size={14} className="" />
            </button>
          </div>
        )}
        <div className="field">
          <span>Unidades</span>
          <div className="chips">
            {UNITS.map((u) => (
              <button key={u.n} className="chip" aria-pressed={units.includes(u.n)} onClick={() => { setTopic(""); setUnits((x) => (x.includes(u.n) ? (x.length > 1 ? x.filter((y) => y !== u.n) : x) : [...x, u.n].sort())); }}>
                Unidad {u.roman}
              </button>
            ))}
          </div>
        </div>
        <label className="field">
          <span>Tema (opcional)</span>
          <select className="select" id="quiz-topic" value={topic} onChange={(e) => setTopic(e.target.value)}>
            <option value="">Todos los temas de las unidades elegidas</option>
            {topics.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        <div className="field">
          <span>Modo</span>
          <div className="chips">
            <button className="chip" aria-pressed={mode === "inteligente"} onClick={() => setMode("inteligente")}>Repaso inteligente</button>
            <button className="chip" aria-pressed={mode === "aleatorio"} onClick={() => setMode("aleatorio")}>Aleatorio</button>
            <button className="chip" aria-pressed={mode === "errores"} onClick={() => setMode("errores")}>Solo mis errores ({wrongPool.length})</button>
            <button className="chip" aria-pressed={mode === "dificiles"} onClick={() => setMode("dificiles")}>Profe exigente ({hardPool.length})</button>
          </div>
          <small className="faint">{mode === "inteligente" ? "Prioriza preguntas que fallaste y las que nunca has visto." : mode === "errores" ? "Preguntas en las que llevas más fallas que aciertos." : mode === "dificiles" ? "Datos literales, trampas de un solo detalle y casos de aplicación." : "Selección al azar."}</small>
        </div>
        <div className="field">
          <span>Número de preguntas</span>
          <div className="chips">
            {[5, 10, 20, 30].map((n) => (
              <button key={n} className="chip num" aria-pressed={count === n} onClick={() => setCount(n)}>{n}</button>
            ))}
          </div>
        </div>
        <label className="row" style={{ fontSize: "0.88rem" }}>
          <input type="checkbox" id="quiz-notes" checked={withNotes} onChange={(e) => setWithNotes(e.target.checked)} />
          Incluir preguntas generadas automáticamente de los apuntes ({noteQuestions.filter((q) => units.includes(q.unit)).length})
        </label>
        <div className="row between">
          <span className="muted" style={{ fontSize: "0.85rem" }}>{available} preguntas disponibles</span>
          <button className="btn primary" disabled={!available || !me} onClick={() => start()}>
            <Icon name="quiz" className="" /> Empezar
          </button>
        </div>
      </section>
    </div>
  );
}
