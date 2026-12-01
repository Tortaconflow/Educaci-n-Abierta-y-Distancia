import { useEffect, useMemo, useState } from "react";
import { useStore } from "../lib/store";
import { UNITS } from "../data/syllabus";
import QuestionCard from "../components/QuestionCard";
import { Avatar, ConfirmButton, Icon, useToast } from "../components/ui";
import { assembleExam, weightedPick } from "../lib/generators";
import { shuffle } from "../lib/util";
import { inClaudeViewer } from "../lib/backends";
import { fmtDuration, pct, timeAgo } from "../lib/util";
import type { Duel, PersonId, Question } from "../lib/types";

interface Run {
  qs: Question[];
  answers: (number | undefined)[];
  i: number;
  start: number;
  minutes: number;
  duelId?: string;
}

export default function Exam({ go, duelId }: { go: (r: string) => void; duelId?: string }) {
  const { questions, noteQuestions, me, names, recordAttempt, duels, createDuel, submitDuel, qstats } = useStore();
  const toast = useToast();
  const [units, setUnits] = useState([1, 2, 3, 4]);
  const [count, setCount] = useState(30);
  const [minutes, setMinutes] = useState(40);
  const [withNotes, setWithNotes] = useState(false);
  const [run, setRun] = useState<Run | null>(null);
  const [result, setResult] = useState<Run | null>(null);
  const [printing, setPrinting] = useState<Question[] | null>(null);

  const all = useMemo(() => [...questions, ...noteQuestions], [questions, noteQuestions]);
  const byId = useMemo(() => new Map(all.map((q) => [q.id, q])), [all]);
  const pool = useMemo(() => [...questions, ...(withNotes ? noteQuestions : [])], [questions, noteQuestions, withNotes]);
  const duel = duelId ? duels.find((d) => d.id === duelId) : undefined;

  const build = () => assembleExam(pool, units, count, Date.now() % 2147483647);

  const startSolo = () => setRun({ qs: build(), answers: [], i: 0, start: Date.now(), minutes });
  // Modo profe exigente: 40 preguntas en 35 minutos, sin preguntas automáticas de los apuntes.
  // Hasta 25 difíciles (literales, con trampa y de aplicación) y el resto del banco, priorizando tus errores.
  const startStrict = () => {
    const stats = me ? qstats[me] : {};
    const hard = weightedPick(questions.filter((q) => q.difficulty === "alta"), 25, stats);
    const rest = weightedPick(questions.filter((q) => q.difficulty !== "alta" && !hard.includes(q)), 40 - hard.length, stats);
    setRun({ qs: shuffle([...hard, ...rest]), answers: [], i: 0, start: Date.now(), minutes: 35 });
  };
  const startDuel = () => {
    const qs = build();
    const d = createDuel({ title: `${units.length === 4 ? "Todo el curso" : units.map((u) => `U${UNITS[u - 1].roman}`).join(" + ")} · ${qs.length} preguntas`, questionIds: qs.map((q) => q.id), minutes });
    if (d) {
      toast("Duelo creado: la otra persona lo verá en su Inicio");
      setRun({ qs, answers: [], i: 0, start: Date.now(), minutes, duelId: d.id });
    }
  };
  const acceptDuel = (d: Duel) => {
    const qs = d.questionIds.map((id) => byId.get(id)).filter(Boolean) as Question[];
    setRun({ qs, answers: [], i: 0, start: Date.now(), minutes: d.minutes, duelId: d.id });
  };

  const submit = (r: Run) => {
    const answered = r.qs.map((q, i) => ({ id: q.id, ok: r.answers[i] === q.answer }));
    const correct = answered.filter((a) => a.ok).length;
    const durationSec = Math.round((Date.now() - r.start) / 1000);
    recordAttempt({ kind: r.duelId ? "duel" : "exam", units: [...new Set(r.qs.map((q) => q.unit))], total: r.qs.length, correct, durationSec, wrongIds: answered.filter((a) => !a.ok).map((a) => a.id), answered, duelId: r.duelId });
    if (r.duelId) submitDuel(r.duelId, { correct, total: r.qs.length, durationSec });
    setRun(null);
    setResult(r);
  };

  // Cronómetro
  const [, tick] = useState(0);
  useEffect(() => {
    if (!run) return;
    const iv = window.setInterval(() => tick((x) => x + 1), 1000);
    return () => window.clearInterval(iv);
  }, [run]);
  const remaining = run ? Math.max(0, run.minutes * 60 - Math.round((Date.now() - run.start) / 1000)) : 0;
  useEffect(() => {
    if (run && remaining === 0) {
      toast("Se acabó el tiempo: examen entregado");
      submit(run);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining === 0 && !!run]);

  /* ---------- Impresión (solo versión web) ---------- */
  if (printing) {
    return (
      <div className="content narrow">
        <div className="row between no-print">
          <button className="btn" onClick={() => setPrinting(null)}><Icon name="left" className="" /> Volver</button>
          <button className="btn primary" onClick={() => window.print()}><Icon name="print" className="" /> Imprimir</button>
        </div>
        <header className="stack">
          <span className="eyebrow">Educación Abierta y a Distancia · Examen de práctica</span>
          <h1>Examen de práctica</h1>
          <p className="muted">Nombre: ______________________ Fecha: __________ Aciertos: ____ / {printing.length}</p>
        </header>
        <ol className="stack" style={{ paddingLeft: 20 }}>
          {printing.map((q) => (
            <li key={q.id} style={{ breakInside: "avoid" }}>
              <p style={{ fontWeight: 600, whiteSpace: "pre-line" }}>{q.prompt}</p>
              <ol type="A" style={{ margin: "4px 0 0" }}>
                {q.options.map((o, i) => <li key={i}>{o}</li>)}
              </ol>
            </li>
          ))}
        </ol>
        <section className="stack" style={{ breakBefore: "page" }}>
          <h2>Clave de respuestas</h2>
          <p className="num" style={{ lineHeight: 2 }}>{printing.map((q, i) => `${i + 1}-${"ABCDEF"[q.answer]}`).join("   ")}</p>
        </section>
      </div>
    );
  }

  /* ---------- Resultado ---------- */
  if (result) {
    const correct = result.qs.filter((q, i) => result.answers[i] === q.answer).length;
    const p = pct(correct, result.qs.length);
    const d = result.duelId ? duels.find((x) => x.id === result.duelId) : undefined;
    return (
      <div className="content narrow">
        <section className="panel stack" style={{ alignItems: "center", textAlign: "center", padding: 28 }}>
          <span className="eyebrow">{result.duelId ? "Duelo entregado" : "Simulacro entregado"}</span>
          <span className="score-big num" style={{ color: p >= 80 ? "var(--ok)" : p >= 60 ? "var(--marigold)" : "var(--bad)" }}>{(p / 10).toFixed(1)}</span>
          <p className="muted">{correct} de {result.qs.length} correctas ({p} %) en {fmtDuration(Math.round((Date.now() - result.start) / 1000))}</p>
          <div className="row" style={{ justifyContent: "center" }}>
            <button className="btn primary" onClick={() => setResult(null)}>Otro examen</button>
            <button className="btn" onClick={() => go("progreso")}>Ver progreso</button>
          </div>
        </section>
        {d && <DuelScore duel={d} />}
        <section className="panel stack">
          <h2>Resultado por unidad</h2>
          {UNITS.filter((u) => result.qs.some((q) => q.unit === u.n)).map((u) => {
            const qs = result.qs.map((q, i) => ({ q, i })).filter((x) => x.q.unit === u.n);
            const ok = qs.filter((x) => result.answers[x.i] === x.q.answer).length;
            return (
              <div key={u.n} className="row between" style={{ fontSize: "0.9rem" }}>
                <span>Unidad {u.roman} · {u.short}</span>
                <span className="num">{ok}/{qs.length}</span>
              </div>
            );
          })}
        </section>
        <section className="stack">
          <h2>Revisión</h2>
          {result.qs.map((q, i) => (
            <div className="panel" key={q.id}>
              <QuestionCard q={q} chosen={result.answers[i]} onChoose={() => undefined} reveal index={i} total={result.qs.length} />
            </div>
          ))}
        </section>
      </div>
    );
  }

  /* ---------- En curso ---------- */
  if (run) {
    const q = run.qs[run.i];
    const answeredCount = run.answers.filter((a) => a !== undefined).length;
    return (
      <div className="content narrow">
        <div className="row between">
          <span className="row"><span className={`timer ${remaining < 120 ? "low" : ""}`} aria-label="Tiempo restante">{fmtDuration(remaining)}</span> <span className="muted" style={{ fontSize: "0.85rem" }}>{answeredCount}/{run.qs.length} respondidas</span></span>
          <ConfirmButton className="btn primary" confirmLabel={answeredCount < run.qs.length ? `Entregar con ${run.qs.length - answeredCount} sin responder` : "Sí, entregar"} onConfirm={() => submit(run)}>
            Entregar
          </ConfirmButton>
        </div>
        <nav className="exam-nav" aria-label="Preguntas">
          {run.qs.map((_, i) => (
            <button key={i} data-answered={run.answers[i] !== undefined} aria-current={i === run.i} onClick={() => setRun({ ...run, i })}>{i + 1}</button>
          ))}
        </nav>
        <section className="panel">
          <QuestionCard q={q} chosen={run.answers[run.i]} reveal={false} index={run.i} total={run.qs.length} onChoose={(c) => { const answers = run.answers.slice(); answers[run.i] = c; setRun({ ...run, answers }); }} />
        </section>
        <div className="row between">
          <button className="btn" disabled={run.i === 0} onClick={() => setRun({ ...run, i: run.i - 1 })}><Icon name="left" className="" /> Anterior</button>
          <button className="btn" disabled={run.i + 1 >= run.qs.length} onClick={() => setRun({ ...run, i: run.i + 1 })}>Siguiente <Icon name="right" className="" /></button>
        </div>
      </div>
    );
  }

  /* ---------- Duelo específico ---------- */
  if (duelId) {
    if (!duel) return <div className="content narrow"><div className="empty"><p>No encontré ese duelo.</p><a className="btn" href="#examen">Volver</a></div></div>;
    const mine = me ? duel.results[me] : undefined;
    return (
      <div className="content narrow">
        <header className="stack" style={{ gap: 6 }}>
          <span className="eyebrow">Duelo de {names[duel.createdBy]} · {timeAgo(duel.createdAt)}</span>
          <h1>{duel.title}</h1>
          <p className="muted">Mismas preguntas para ambas personas, {duel.minutes} minutos. Gana quien acierte más; si empatan, quien tarde menos.</p>
        </header>
        <DuelScore duel={duel} />
        {!mine && <button className="btn primary" onClick={() => acceptDuel(duel)} disabled={!me}><Icon name="duel" className="" /> Empezar mi parte</button>}
        <a className="btn ghost" href="#examen">Volver a simulacros</a>
      </div>
    );
  }

  /* ---------- Configuración ---------- */
  const available = pool.filter((q) => units.includes(q.unit)).length;
  return (
    <div className="content narrow">
      <header className="stack" style={{ gap: 6 }}>
        <span className="eyebrow">Condiciones de examen</span>
        <h1>Simulacro y duelo</h1>
        <p className="muted">Sin retroalimentación hasta entregar, con tiempo límite. En modo duelo ambas personas responden exactamente el mismo examen y comparan resultados.</p>
      </header>
      <section className="panel stack" style={{ gap: 16 }}>
        <div className="field">
          <span>Unidades</span>
          <div className="chips">
            {UNITS.map((u) => (
              <button key={u.n} className="chip" aria-pressed={units.includes(u.n)} onClick={() => setUnits((x) => (x.includes(u.n) ? (x.length > 1 ? x.filter((y) => y !== u.n) : x) : [...x, u.n].sort()))}>Unidad {u.roman}</button>
            ))}
          </div>
        </div>
        <div className="grid cols-2">
          <div className="field">
            <span>Preguntas</span>
            <div className="chips">{[10, 20, 30, 40].map((n) => <button key={n} className="chip num" aria-pressed={count === n} onClick={() => setCount(n)}>{n}</button>)}</div>
          </div>
          <div className="field">
            <span>Minutos</span>
            <div className="chips">{[15, 25, 40, 60].map((n) => <button key={n} className="chip num" aria-pressed={minutes === n} onClick={() => setMinutes(n)}>{n}</button>)}</div>
          </div>
        </div>
        <label className="row" style={{ fontSize: "0.88rem" }}>
          <input type="checkbox" id="exam-notes" checked={withNotes} onChange={(e) => setWithNotes(e.target.checked)} />
          Incluir preguntas generadas de los apuntes
        </label>
        <div className="row between">
          <span className="muted" style={{ fontSize: "0.85rem" }}>{available} preguntas en el banco para estas unidades</span>
          <div className="row">
            {!inClaudeViewer() && <button className="btn ghost" onClick={() => setPrinting(build())}><Icon name="print" className="" /> Versión imprimible</button>}
            <button className="btn" disabled={!available || !me} onClick={startDuel}><Icon name="duel" className="" /> Retar a {me ? names[me === "a" ? "b" : "a"] : "la otra"}</button>
            <button className="btn primary" disabled={!available || !me} onClick={startSolo}><Icon name="timer" className="" /> Simulacro</button>
          </div>
        </div>
        <div className="notice bad row between" style={{ alignItems: "center" }}>
          <span><b>Modo profe exigente:</b> 40 preguntas en 35 minutos, con datos literales (autores, años, artículos), distractores que cambian un solo detalle y casos de aplicación. Sin retroalimentación hasta entregar.</span>
          <div className="row">
            <button className="btn primary" disabled={!me} onClick={startStrict}><Icon name="flag" className="" /> Empezar</button>
          </div>
        </div>
      </section>

      <section className="stack">
        <h2>Duelos</h2>
        {duels.length === 0 ? (
          <div className="empty"><p>Todavía no hay duelos. Crea uno y la otra persona lo verá en su Inicio.</p></div>
        ) : (
          duels.slice(0, 12).map((d) => (
            <a key={d.id} href={`#duelo-${d.id}`} className="panel row between" style={{ textDecoration: "none", color: "var(--fg)" }}>
              <span className="stack" style={{ gap: 2 }}>
                <b>{d.title}</b>
                <span className="faint" style={{ fontSize: "0.78rem" }}>Creado por {names[d.createdBy]} · {timeAgo(d.createdAt)}</span>
              </span>
              <span className="row">
                {(["a", "b"] as PersonId[]).map((p) => (
                  <span key={p} className={`pill ${d.results[p] ? p : ""}`}>{names[p]}: {d.results[p] ? `${d.results[p]!.correct}/${d.results[p]!.total}` : "pendiente"}</span>
                ))}
              </span>
            </a>
          ))
        )}
      </section>
    </div>
  );
}

function DuelScore({ duel }: { duel: Duel }) {
  const { names } = useStore();
  const ra = duel.results.a;
  const rb = duel.results.b;
  let winner: PersonId | "empate" | null = null;
  if (ra && rb) {
    if (ra.correct !== rb.correct) winner = ra.correct > rb.correct ? "a" : "b";
    else if (ra.durationSec !== rb.durationSec) winner = ra.durationSec < rb.durationSec ? "a" : "b";
    else winner = "empate";
  }
  return (
    <section className="duo">
      {(["a", "b"] as PersonId[]).map((p) => {
        const r = duel.results[p];
        return (
          <div key={p} className="panel stack" style={{ alignItems: "center", textAlign: "center", borderColor: winner === p ? (p === "a" ? "var(--accent)" : "var(--rosa)") : undefined, borderWidth: winner === p ? 2 : 1 }}>
            <Avatar person={p} name={names[p]} lg />
            <b>{names[p]}</b>
            {r ? (
              <>
                <span className="score-big num" style={{ fontSize: "2.4rem", color: p === "a" ? "var(--accent)" : "var(--rosa)" }}>{r.correct}/{r.total}</span>
                <span className="muted num" style={{ fontSize: "0.85rem" }}>{fmtDuration(r.durationSec)} min</span>
                {winner === p && <span className={`pill ${p}`}>Gana el duelo</span>}
                {winner === "empate" && <span className="pill">Empate</span>}
              </>
            ) : (
              <span className="pill warn">Pendiente</span>
            )}
          </div>
        );
      })}
      {!(ra && rb) && <p className="muted" style={{ gridColumn: "1 / -1", fontSize: "0.85rem" }}>El resultado final aparece cuando ambas personas terminen.</p>}
    </section>
  );
}
