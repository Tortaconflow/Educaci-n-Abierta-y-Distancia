import { useStore } from "../lib/store";
import { UNITS } from "../data/syllabus";
import { Icon } from "../components/ui";
import type { PersonId } from "../lib/types";
import { timeAgo } from "../lib/util";

export default function NotesIndex({ go }: { go: (r: string) => void }) {
  const { pages, progress, names, createPage } = useStore();
  const custom = pages.filter((p) => p.custom && !p.parent).sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
  const dot = (p: PersonId, id: string) => (
    <span
      className="read-dot"
      title={`${names[p]}: ${progress[p].read[id] ? "leído" : "sin leer"}`}
      style={{ background: progress[p].read[id] ? (p === "a" ? "var(--accent)" : "var(--rosa)") : "var(--line)" }}
    />
  );

  return (
    <div className="content">
      <header className="row between">
        <div className="stack" style={{ gap: 6 }}>
          <span className="eyebrow">Apuntes compartidos</span>
          <h1>Apuntes del temario</h1>
          <p className="muted">Un tema por página, con el número del programa. Ambas personas pueden editar; los puntos muestran quién ya lo leyó.</p>
        </div>
        <div className="row">
          <a className="btn" href="#n-guia"><Icon name="file" className="" /> Guía del curso</a>
          <button className="btn primary" onClick={() => go(`n-${createPage(null)}`)}><Icon name="plus" className="" /> Nueva página</button>
        </div>
      </header>

      <div className="grid cols-2">
        {UNITS.map((u) => {
          const topics = pages.filter((p) => p.parent === `unidad-${u.n}`).sort((a, b) => (a.custom === b.custom ? (a.order ?? 0) - (b.order ?? 0) : a.custom ? 1 : -1));
          return (
            <section className="panel stack" key={u.n} style={{ gap: 8 }}>
              <a href={`#n-unidad-${u.n}`} style={{ textDecoration: "none", color: "var(--fg)" }} className="stack">
                <span className="eyebrow">Unidad {u.roman} · {u.periodo}</span>
                <h2 style={{ fontSize: "1.1rem" }}>{u.title}</h2>
              </a>
              <div className="stack" style={{ gap: 0 }}>
                {topics.map((t) => (
                  <a key={t.id} href={`#n-${t.id}`} className="tree-row" style={{ minHeight: 32 }}>
                    <span className="code">{t.code || "·"}</span>
                    <span className="title">{t.title}</span>
                    <span className="row" style={{ gap: 3, flexWrap: "nowrap" }}>{dot("a", t.id)}{dot("b", t.id)}</span>
                  </a>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      <section className="stack">
        <h2>Nuestras páginas</h2>
        {custom.length === 0 ? (
          <div className="empty">
            <p>Aquí van sus resúmenes, dudas para el facilitador o guiones de exposición.</p>
            <button className="btn" onClick={() => go(`n-${createPage(null, "Dudas para la próxima clase")}`)}><Icon name="plus" className="" /> Crear la primera</button>
          </div>
        ) : (
          <div className="grid cols-3">
            {custom.map((p) => (
              <a key={p.id} href={`#n-${p.id}`} className="action-card" style={{ minHeight: 0 }}>
                <b>{p.title}</b>
                <span className="faint" style={{ fontSize: "0.78rem" }}>{p.updatedBy ? `${names[p.updatedBy]} · ` : ""}{timeAgo(p.updatedAt)}</span>
              </a>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
