import { useMemo } from "react";
import { useStore } from "../lib/store";
import { COURSE, KEY_DATES, UNITS } from "../data/syllabus";
import { Avatar, Bar, Icon } from "../components/ui";
import TodayPlan from "../components/TodayPlan";
import { daysUntil, fmtDate, timeAgo } from "../lib/util";
import { dueToday, isMastered } from "../lib/srs";
import { masteryBy } from "../lib/stats";
import type { PersonId } from "../lib/types";

export default function Home({ go }: { go: (r: string) => void }) {
  const { me, names, meta, progress, cards, questions, noteQuestions, qstats, pages, duels } = useStore();
  const person: PersonId = me ?? "a";
  const all = useMemo(() => [...questions, ...noteQuestions], [questions, noteQuestions]);

  const dates = useMemo(() => {
    const list = KEY_DATES.map((d) => ({ ...d }));
    if (meta.examDate) list.push({ date: meta.examDate, label: meta.examLabel || "Examen", unit: undefined });
    return list.sort((a, b) => a.date.localeCompare(b.date));
  }, [meta.examDate, meta.examLabel]);
  const upcoming = dates.filter((d) => daysUntil(d.date) >= 0).slice(0, 4);
  const recentPast = dates.filter((d) => daysUntil(d.date) < 0).slice(-1);

  const due = dueToday(cards, progress[person].cards).total;
  const mastered = cards.filter((c) => isMastered(progress[person].cards[c.id])).length;
  const unitM = { a: masteryBy(qstats.a, all, (q) => q.unit), b: masteryBy(qstats.b, all, (q) => q.unit) };

  const studyPages = pages.filter((p) => p.unit && p.parent?.startsWith("unidad-")).sort((x, y) => (x.unit! - y.unit!) || (x.order ?? 0) - (y.order ?? 0));
  const nextPage = studyPages.find((p) => !progress[person].read[p.id]);
  const readCount = studyPages.filter((p) => progress[person].read[p.id]).length;
  const lastEdited = pages.filter((p) => p.updatedAt).sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0)).slice(0, 4);
  const pendingDuel = duels.find((d) => me && !d.results[me]);

  const hour = new Date().getHours();
  const greet = hour < 12 ? "Buenos días" : hour < 19 ? "Buenas tardes" : "Buenas noches";

  return (
    <div className="content">
      <header className="stack" style={{ gap: 6 }}>
        <span className="eyebrow">{new Date().toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" })}</span>
        <h1>{greet}{me ? `, ${names[me]}` : ""}</h1>
        <p className="muted">Educación Abierta y a Distancia · {COURSE.clave} · 7° semestre. Tu avance: {readCount} de {studyPages.length} temas leídos.</p>
      </header>

      <TodayPlan go={go} />

      {pendingDuel && (
        <a className="notice info row between" href={`#duelo-${pendingDuel.id}`} style={{ textDecoration: "none", color: "var(--fg)" }}>
          <span className="row"><Icon name="duel" className="" /> <b>{names[pendingDuel.createdBy]}</b> te retó a un duelo: «{pendingDuel.title}» ({pendingDuel.questionIds.length} preguntas).</span>
          <span className="btn sm primary">Aceptar reto</span>
        </a>
      )}

      <section className="hero-home">
        <div className="panel stack">
          <div className="row between">
            <h2>Próximas fechas</h2>
            <button className="btn sm ghost" onClick={() => go("ajustes")}>{meta.examDate ? "Cambiar fecha de examen" : "Agregar fecha de examen"}</button>
          </div>
          <div className="countdown">
            {upcoming.length === 0 && <p className="muted">No hay fechas próximas registradas. Agrega la fecha del examen en Ajustes.</p>}
            {[...recentPast, ...upcoming].map((d) => {
              const n = daysUntil(d.date);
              return (
                <div className="cd-item" key={d.date + d.label}>
                  <div className={`cd-days ${n < 0 ? "past" : ""}`}>
                    {n < 0 ? "✓" : n}
                    <small>{n < 0 ? "pasó" : n === 0 ? "hoy" : n === 1 ? "día" : "días"}</small>
                  </div>
                  <div>
                    <b style={{ fontSize: "0.92rem" }}>{d.label}</b>
                    <div className="muted" style={{ fontSize: "0.8rem" }}>
                      {fmtDate(d.date, { weekday: "long", day: "numeric", month: "long" })}{d.unit ? ` · Unidad ${UNITS[d.unit - 1].roman}` : ""}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="notice" style={{ fontSize: "0.82rem" }}><b>Para exentar:</b> promedio general de 8 y un curso concluido en MéxicoX.</p>
        </div>

        <div className="stack">
          <button className="action-card" onClick={() => go("tarjetas")}>
            <span className="eyebrow">Tarjetas para hoy</span>
            <span className="big num">{due}</span>
            <span className="muted" style={{ fontSize: "0.85rem" }}>{mastered} dominadas de {cards.length}. Repetición espaciada (FSRS).</span>
          </button>
          <div className="duo">
            <button className="action-card" onClick={() => go("cuestionario")} style={{ minHeight: 96 }}>
              <Icon name="quiz" className="" />
              <b>Cuestionario rápido</b>
              <span className="muted" style={{ fontSize: "0.8rem" }}>10 preguntas, prioriza tus errores</span>
            </button>
            <button className="action-card" onClick={() => go("examen")} style={{ minHeight: 96 }}>
              <Icon name="timer" className="" />
              <b>Simulacro o duelo</b>
              <span className="muted" style={{ fontSize: "0.8rem" }}>Con tiempo, como el examen</span>
            </button>
          </div>
        </div>
      </section>

      <section className="grid cols-2">
        <div className="panel stack">
          <div className="row between">
            <h2>Dominio por unidad</h2>
            <a className="btn sm ghost" href="#progreso">Ver detalle</a>
          </div>
          <div className="row" style={{ gap: 14 }}>
            {(["a", "b"] as PersonId[]).map((p) => (
              <span key={p} className="row" style={{ gap: 6, fontSize: "0.82rem" }}><Avatar person={p} name={names[p]} /> {names[p]}</span>
            ))}
          </div>
          {UNITS.map((u) => (
            <div className="unit-row" key={u.n}>
              <a href={`#n-unidad-${u.n}`} style={{ color: "var(--fg)", textDecoration: "none" }}>
                <b>U. {u.roman}</b>
                <div className="faint" style={{ fontSize: "0.72rem" }}>{u.short}</div>
              </a>
              <div className="unit-bars">
                {(["a", "b"] as PersonId[]).map((p) => {
                  const m = unitM[p][u.n];
                  return (
                    <div key={p} className="row" style={{ flexWrap: "nowrap", gap: 8 }}>
                      <div style={{ flex: 1 }}><Bar value={m?.pct ?? 0} person={p} label={`${names[p]} unidad ${u.roman}`} /></div>
                      <span className="num faint" style={{ fontSize: "0.72rem", width: 34, textAlign: "right" }}>{m && m.ok + m.bad ? `${m.pct}%` : "—"}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="stack">
          <div className="panel stack">
            <h2>Sigue leyendo</h2>
            {nextPage ? (
              <a href={`#n-${nextPage.id}`} className="action-card" style={{ minHeight: 0 }}>
                <span className="page-code">{nextPage.code}</span>
                <b>{nextPage.title}</b>
                <span className="muted" style={{ fontSize: "0.82rem" }}>Unidad {UNITS[(nextPage.unit ?? 1) - 1].roman} · siguiente tema sin marcar como leído</span>
              </a>
            ) : (
              <p className="muted">Marcaste todos los temas como leídos. Toca repasar con tarjetas y simulacros.</p>
            )}
          </div>
          <div className="panel stack">
            <h2>Cambios recientes</h2>
            {lastEdited.length === 0 ? (
              <p className="muted" style={{ fontSize: "0.88rem" }}>Cuando alguien edite un apunte, aparecerá aquí.</p>
            ) : (
              lastEdited.map((p) => (
                <a key={p.id} href={`#n-${p.id}`} className="row between" style={{ color: "var(--fg)", textDecoration: "none", fontSize: "0.88rem" }}>
                  <span className="row" style={{ gap: 6, minWidth: 0 }}>
                    {p.updatedBy && <Avatar person={p.updatedBy} name={names[p.updatedBy]} />}
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.title}</span>
                  </span>
                  <span className="faint" style={{ fontSize: "0.75rem" }}>{timeAgo(p.updatedAt)}</span>
                </a>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
