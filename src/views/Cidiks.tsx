import { useMemo, useState } from "react";
import { pageForTopic, useStore } from "../lib/store";
import { CIDIKS_DEFAULT, QUESTIONS, proposalMarkdown, recommend, type Answers } from "../lib/cidiks";
import { setIntent } from "../lib/intent";
import { lsGet, lsSet } from "../lib/backends";
import { Icon, useToast } from "../components/ui";

const KEY = "ead:cidiks-answers";

export default function Cidiks({ go }: { go: (r: string) => void }) {
  const { pages, createPage, questions } = useStore();
  const toast = useToast();
  const [a, setA] = useState<Answers>(() => ({ ...CIDIKS_DEFAULT, ...lsGet<Partial<Answers>>(KEY, {}) }));
  const decisions = useMemo(() => recommend(a), [a]);
  const labelOf = (k: keyof Answers, v: string) => QUESTIONS.find((q) => q.key === k)?.options.find((o) => o.value === v)?.label ?? v;
  const allTopics = [...new Set(decisions.flatMap((d) => d.topics))].sort((x, y) => x.localeCompare(y, "es", { numeric: true }));
  const appQuestions = questions.filter((q) => q.tags?.includes("cidiks")).length;
  const sections = pages.filter((p) => p.parent === "proyecto-cidiks").sort((x, y) => (x.order ?? 0) - (y.order ?? 0));

  const set = (k: keyof Answers, v: string) => {
    const next = { ...a, [k]: v } as Answers;
    setA(next);
    lsSet(KEY, next);
  };

  return (
    <div className="content">
      <header className="stack" style={{ gap: 6 }}>
        <span className="eyebrow">Aterrizar el curso · CÍDIKS</span>
        <h1>Propuesta de educación a distancia</h1>
        <p className="muted">
          Responde el diagnóstico y el asistente arma la propuesta con reglas explícitas. Viene precargado con el diplomado de 120 horas para docentes de telesecundaria. Cada decisión cita los temas del programa que la justifican: prepararla también es estudiar para el ordinario.
        </p>
      </header>

      <div className="cdk-layout">
        <section className="panel stack" aria-label="Diagnóstico" style={{ gap: 14 }}>
          <div className="row between">
            <h2>Diagnóstico</h2>
            <button className="btn sm ghost" onClick={() => { setA(CIDIKS_DEFAULT); lsSet(KEY, CIDIKS_DEFAULT); }}>Volver al caso CÍDIKS</button>
          </div>
          {QUESTIONS.map((q) => (
            <div className="field" key={q.key}>
              <span>{q.label}</span>
              <div className="chips" role="radiogroup" aria-label={q.label}>
                {q.options.map((o) => (
                  <button key={o.value} className="chip" role="radio" aria-checked={a[q.key] === o.value} aria-pressed={a[q.key] === o.value} onClick={() => set(q.key, o.value)}>
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>

        <section className="stack" aria-label="Propuesta">
          {decisions.map((d) => (
            <article key={d.area} className="panel stack cdk-decision" style={{ gap: 6 }}>
              <span className="eyebrow">{d.area}</span>
              <b style={{ fontSize: "1.02rem" }}>{d.decision}</b>
              <p className="muted" style={{ fontSize: "0.9rem" }}>{d.why}</p>
              <div className="row" style={{ gap: 4 }}>
                {d.topics.map((t) => {
                  const p = pageForTopic(pages, t);
                  return p ? (
                    <a key={t} className="pill info" href={`#n-${p.id}`} title={p.title}>Tema {t}</a>
                  ) : (
                    <span key={t} className="pill">Tema {t}</span>
                  );
                })}
              </div>
            </article>
          ))}

          <div className="panel stack">
            <h2>Siguiente paso</h2>
            <div className="row">
              <button
                className="btn primary"
                onClick={() => {
                  const id = createPage("proyecto-cidiks", "Mi propuesta CÍDIKS", proposalMarkdown(a, decisions, labelOf));
                  toast("Propuesta guardada como página");
                  go(`n-${id}`);
                }}
              >
                <Icon name="file" className="" /> Guardar como página
              </button>
              {appQuestions > 0 && (
                <button className="btn" onClick={() => { setIntent("cuestionario", { tag: "cidiks" }); go("cuestionario"); }}>
                  <Icon name="quiz" className="" /> Practicar la defensa ({appQuestions})
                </button>
              )}
            </div>
            <p className="faint" style={{ fontSize: "0.82rem" }}>Temas del examen que tocas con esta propuesta: {allTopics.join(" · ")}</p>
          </div>

          <div className="panel stack">
            <h2>Apartados de la propuesta</h2>
            <div className="stack" style={{ gap: 0 }}>
              {sections.map((p) => (
                <a key={p.id} href={`#n-${p.id}`} className="tree-row">
                  <span className="code">{p.code}</span>
                  <span className="title">{p.title}</span>
                  <Icon name="right" size={14} className="" />
                </a>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
