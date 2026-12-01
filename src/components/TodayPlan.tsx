import { useMemo } from "react";
import { useStore } from "../lib/store";
import { DEFAULT_EXAM, KEY_DATES, UNITS } from "../data/syllabus";
import { dueToday } from "../lib/srs";
import { masteryBy } from "../lib/stats";
import { setIntent } from "../lib/intent";
import { daysUntil, fmtDate } from "../lib/util";
import { Icon } from "./ui";
import type { PersonId } from "../lib/types";

/**
 * Plan del día calculado (no se guarda): reparte los temas sin leer entre los días que faltan
 * para el examen, pide las tarjetas pendientes, un cuestionario de la unidad más floja y,
 * en la última semana o en sábado, un simulacro. Cada punto se marca solo al cumplirse.
 */
export default function TodayPlan({ go }: { go: (r: string) => void }) {
  const { me, meta, pages, progress, cards, questions, noteQuestions, qstats } = useStore();
  const person: PersonId = me ?? "a";
  const pr = progress[person];

  const plan = useMemo(() => {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const t0 = startOfDay.getTime();

    const target = meta.examDate
      ? { date: meta.examDate, label: meta.examLabel || "Examen" }
      : daysUntil(DEFAULT_EXAM.date) >= 0
        ? DEFAULT_EXAM
        : (() => {
            const next = KEY_DATES.find((d) => daysUntil(d.date) >= 0);
            if (!next) return null;
            return { date: next.date, label: next.label.replace(/\s*\(.*\)$/, "") };
          })();
    const days = target ? Math.max(1, daysUntil(target.date)) : 14;

    const study = pages
      .filter((p) => p.unit && p.parent?.startsWith("unidad-"))
      .sort((a, b) => a.unit! - b.unit! || (a.order ?? 0) - (b.order ?? 0));
    const unread = study.filter((p) => !pr.read[p.id]);
    const readToday = study.filter((p) => (pr.read[p.id] ?? 0) >= t0).length;
    const perDay = unread.length + readToday === 0 ? 0 : Math.min(6, Math.max(1, Math.ceil((unread.length + readToday) / days)));
    const toRead = unread.slice(0, Math.max(0, perDay - readToday));

    const cardsDue = dueToday(cards, pr.cards).total;
    const reviewedToday = Object.values(pr.cards).filter((s) => (s.last_review ?? 0) >= t0).length;

    const all = [...questions, ...noteQuestions];
    const m = masteryBy(qstats[person], all, (q) => q.unit);
    const weakest =
      UNITS.map((u) => {
        const mu = m[u.n];
        return { u, pct: mu && mu.ok + mu.bad > 0 ? mu.pct : -1 };
      })
        .sort((a, b) => a.pct - b.pct)[0]?.u ?? UNITS[0];
    const todays = pr.attempts.filter((a) => a.date >= t0);
    const quizDone = todays.some((a) => a.kind === "quiz");
    const examDone = todays.some((a) => a.kind !== "quiz");
    const wantExam = days <= 7 || new Date().getDay() === 6;

    return { target, days, perDay, readToday, toRead, unreadCount: unread.length, cardsDue, reviewedToday, weakest, quizDone, examDone, wantExam };
  }, [meta.examDate, meta.examLabel, pages, pr, cards, questions, noteQuestions, qstats, person]);

  const items: { done: boolean; title: string; detail: string; action?: { label: string; run: () => void } }[] = [];
  if (plan.perDay > 0)
    items.push({
      done: plan.toRead.length === 0,
      title: plan.toRead.length === 0 ? `Lectura del día lista (${plan.readToday} tema${plan.readToday === 1 ? "" : "s"})` : `Leer ${plan.toRead.length} tema${plan.toRead.length === 1 ? "" : "s"}`,
      detail: plan.toRead.length ? plan.toRead.map((p) => `${p.code} ${p.title}`).join(" · ") : `Quedan ${plan.unreadCount} temas sin leer en total.`,
      action: plan.toRead[0] ? { label: "Empezar", run: () => go(`n-${plan.toRead[0].id}`) } : undefined,
    });
  items.push({
    done: plan.cardsDue === 0,
    title: plan.cardsDue === 0 ? `Tarjetas al día${plan.reviewedToday ? ` (${plan.reviewedToday} repasadas hoy)` : ""}` : `Repasar ${plan.cardsDue} tarjetas`,
    detail: "Repetición espaciada: unos minutos diarios rinden más que una sesión larga.",
    action: plan.cardsDue ? { label: "Repasar", run: () => go("tarjetas") } : undefined,
  });
  items.push({
    done: plan.quizDone,
    title: plan.quizDone ? "Cuestionario del día hecho" : `Cuestionario de la Unidad ${plan.weakest.roman}`,
    detail: `${plan.weakest.short}: es tu unidad con menor dominio o sin práctica todavía.`,
    action: plan.quizDone ? undefined : { label: "Practicar", run: () => { setIntent("cuestionario", { unit: plan.weakest.n }); go("cuestionario"); } },
  });
  if (plan.wantExam)
    items.push({
      done: plan.examDone,
      title: plan.examDone ? "Simulacro o duelo hecho" : "Simulacro con tiempo (o reta a la otra persona)",
      detail: plan.days <= 7 ? "Última semana: practica en condiciones de examen." : "Sábado de simulacro.",
      action: plan.examDone ? undefined : { label: "Ir", run: () => go("examen") },
    });
  const done = items.filter((i) => i.done).length;

  return (
    <section className="panel stack" aria-labelledby="plan-title">
      <div className="row between">
        <div className="stack" style={{ gap: 2 }}>
          <h2 id="plan-title">Plan de hoy</h2>
          <span className="muted" style={{ fontSize: "0.85rem" }}>
            {plan.target
              ? <>Faltan <b className="num">{plan.days}</b> día{plan.days === 1 ? "" : "s"} · {plan.target.label} ({fmtDate(plan.target.date, { day: "numeric", month: "long" })})</>
              : "Sin fecha próxima: agrega la del examen en Ajustes."}
          </span>
        </div>
        <span className={`pill ${done === items.length ? "ok" : "warn"} num`}>{done}/{items.length}</span>
      </div>
      <ul className="plan-list">
        {items.map((it) => (
          <li key={it.title} className={`plan-item ${it.done ? "done" : ""}`}>
            <span className="plan-check" aria-hidden="true">{it.done ? <Icon name="check" size={14} className="" /> : null}</span>
            <div className="plan-body">
              <b>{it.title}</b>
              <span className="muted">{it.detail}</span>
            </div>
            {it.action && <button className="btn sm" onClick={it.action.run}>{it.action.label}</button>}
            <span className="sr-only">{it.done ? "Hecho" : "Pendiente"}</span>
          </li>
        ))}
      </ul>
      {!meta.examDate && (
        <p className="faint" style={{ fontSize: "0.8rem" }}>
          El plan apunta al inicio de ordinarios según el calendario oficial de la UABJO (5 al 16 de enero). Cuando el facilitador confirme el día, <a href="#ajustes">regístralo en Ajustes</a>.
        </p>
      )}
    </section>
  );
}
