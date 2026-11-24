import { useMemo } from "react";
import { pageForTopic, useStore } from "../lib/store";
import { UNITS } from "../data/syllabus";
import { Avatar, Bar, Icon } from "../components/ui";
import { masteryBy, weakTopics } from "../lib/stats";
import { isMastered } from "../lib/srs";
import { setIntent } from "../lib/intent";
import { fmtDuration, pct } from "../lib/util";
import type { PersonId } from "../lib/types";

export default function ProgressView({ go }: { go: (r: string) => void }) {
  const { names, progress, qstats, questions, noteQuestions, cards, pages, me } = useStore();
  const all = useMemo(() => [...questions, ...noteQuestions], [questions, noteQuestions]);
  const studyPages = pages.filter((p) => p.unit && p.parent?.startsWith("unidad-"));

  const summary = (p: PersonId) => {
    const pr = progress[p];
    const attempts = pr.attempts;
    const answered = attempts.reduce((s, a) => s + a.total, 0);
    const correct = attempts.reduce((s, a) => s + a.correct, 0);
    const exams = attempts.filter((a) => a.kind !== "quiz");
    const lastExam = exams[exams.length - 1];
    const streak = (() => {
      const set = new Set(pr.days);
      let n = 0;
      const d = new Date();
      for (;;) {
        const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        if (!set.has(k)) break;
        n++;
        d.setDate(d.getDate() - 1);
      }
      return n;
    })();
    return {
      answered,
      accuracy: pct(correct, answered),
      read: studyPages.filter((x) => pr.read[x.id]).length,
      mastered: cards.filter((c) => isMastered(pr.cards[c.id])).length,
      reviewed: Object.keys(pr.cards).length,
      lastExam,
      streak,
      days: pr.days.length,
      unit: masteryBy(qstats[p], all, (q) => q.unit),
      weak: weakTopics(qstats[p], all, 5),
    };
  };
  const s = { a: summary("a"), b: summary("b") };

  return (
    <div className="content">
      <header className="stack" style={{ gap: 6 }}>
        <span className="eyebrow">Tablero compartido</span>
        <h1>Progreso compartido</h1>
        <p className="muted">Cada persona ve el avance de la otra para repartirse temas y retarse. Los datos salen de cuestionarios, simulacros, duelos, tarjetas y páginas leídas.</p>
      </header>

      <div className="duo">
        {(["a", "b"] as PersonId[]).map((p) => {
          const x = s[p];
          return (
            <section key={p} className="panel stack" style={{ borderTop: `4px solid ${p === "a" ? "var(--accent)" : "var(--rosa)"}` }}>
              <div className="row">
                <Avatar person={p} name={names[p]} lg />
                <div className="stack" style={{ gap: 0 }}>
                  <h2>{names[p]}{me === p ? " (tú)" : ""}</h2>
                  <span className="muted" style={{ fontSize: "0.82rem" }}>{x.streak > 0 ? `Racha de ${x.streak} día${x.streak > 1 ? "s" : ""}` : "Sin racha activa"} · {x.days} días de estudio</span>
                </div>
              </div>
              <table className="simple">
                <tbody>
                  <tr><td>Preguntas respondidas</td><td className="num" style={{ textAlign: "right" }}>{x.answered}</td></tr>
                  <tr><td>Aciertos</td><td className="num" style={{ textAlign: "right" }}>{x.answered ? `${x.accuracy} %` : "—"}</td></tr>
                  <tr><td>Temas leídos</td><td className="num" style={{ textAlign: "right" }}>{x.read} / {studyPages.length}</td></tr>
                  <tr><td>Tarjetas repasadas · dominadas</td><td className="num" style={{ textAlign: "right" }}>{x.reviewed} · {x.mastered}</td></tr>
                  <tr><td>Último simulacro</td><td className="num" style={{ textAlign: "right" }}>{x.lastExam ? `${((x.lastExam.correct / x.lastExam.total) * 10).toFixed(1)} (${fmtDuration(x.lastExam.durationSec)})` : "—"}</td></tr>
                </tbody>
              </table>
              <span className="eyebrow">Dominio por unidad</span>
              {UNITS.map((u) => (
                <div key={u.n} className="row" style={{ flexWrap: "nowrap", gap: 8, fontSize: "0.85rem" }}>
                  <span style={{ width: 54 }}>U. {u.roman}</span>
                  <div style={{ flex: 1 }}><Bar value={x.unit[u.n]?.pct ?? 0} person={p} label={`Unidad ${u.roman}`} /></div>
                  <span className="num faint" style={{ width: 70, textAlign: "right", fontSize: "0.75rem" }}>{x.unit[u.n]?.seen ? `${x.unit[u.n].pct}% · ${x.unit[u.n].seen}p` : "sin datos"}</span>
                </div>
              ))}
              <span className="eyebrow">Temas a reforzar</span>
              {x.weak.length === 0 ? (
                <p className="muted" style={{ fontSize: "0.85rem" }}>Aparecerán cuando haya al menos dos respuestas por tema.</p>
              ) : (
                x.weak.map((w) => {
                  const pg = pageForTopic(pages, w.topic);
                  return (
                    <div key={w.topic} className="row between" style={{ fontSize: "0.86rem" }}>
                      <span style={{ minWidth: 0 }}><b className="num">{w.topic}</b> {pg?.title ?? ""}</span>
                      <span className="row" style={{ gap: 4 }}>
                        <span className={`pill ${w.pct < 50 ? "bad" : "warn"}`}>{w.pct}%</span>
                        {me === p && (
                          <button className="btn sm" onClick={() => { setIntent("cuestionario", { topic: w.topic }); go("cuestionario"); }}>Practicar</button>
                        )}
                      </span>
                    </div>
                  );
                })
              )}
            </section>
          );
        })}
      </div>

      <section className="panel stack">
        <div className="row between">
          <h2>Historial reciente</h2>
          <button className="btn sm" onClick={() => go("examen")}><Icon name="duel" className="" /> Nuevo duelo</button>
        </div>
        <div className="table-wrap">
          <table className="simple">
            <thead>
              <tr><th>Fecha</th><th>Quién</th><th>Tipo</th><th>Unidades</th><th style={{ textAlign: "right" }}>Resultado</th></tr>
            </thead>
            <tbody>
              {(["a", "b"] as PersonId[])
                .flatMap((p) => progress[p].attempts.map((a) => ({ ...a, p })))
                .sort((x, y) => y.date - x.date)
                .slice(0, 20)
                .map((a) => (
                  <tr key={a.id}>
                    <td className="num">{new Date(a.date).toLocaleDateString("es-MX", { day: "numeric", month: "short" })}</td>
                    <td><span className={`pill ${a.p}`}>{names[a.p]}</span></td>
                    <td>{a.kind === "quiz" ? "Cuestionario" : a.kind === "exam" ? "Simulacro" : "Duelo"}</td>
                    <td className="num">{a.units.map((u) => UNITS[u - 1]?.roman).join(", ")}</td>
                    <td className="num" style={{ textAlign: "right" }}>{a.correct}/{a.total}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
