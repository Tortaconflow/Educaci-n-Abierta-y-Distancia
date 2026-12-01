import { useCallback, useLayoutEffect, useMemo, useRef } from "react";
import { isStudyPage, pageForTopic, useStore } from "../lib/store";
import NoteEditor from "../components/NoteEditor";
import { Avatar, ConfirmButton, Icon, useToast } from "../components/ui";
import { cardsFromPage, infographicFromPage } from "../lib/generators";
import { setIntent } from "../lib/intent";
import { timeAgo } from "../lib/util";
import { BASE_PAGE_IDS } from "../data/pages";
import { UNITS } from "../data/syllabus";
import type { PersonId } from "../lib/types";

export default function NoteView({ id, go, theme }: { id: string; go: (r: string) => void; theme: "light" | "dark" }) {
  const store = useStore();
  const { pageById, pages, me, names, progress, savePage, markRead, createPage, deletePage, restorePage, saveInfographic, questions, noteQuestions } = store;
  const toast = useToast();
  const page = pageById.get(id);

  const onSave = useCallback((blocks: unknown[], markdown: string) => savePage(id, { blocks, markdown }), [id, savePage]);

  const subpages = useMemo(() => pages.filter((p) => p.parent === id), [pages, id]);
  const topicQs = useMemo(() => (page?.code && page.unit ? [...questions, ...noteQuestions].filter((q) => pageForTopic(pages, q.topic)?.id === page.id).length : 0), [page, pages, questions, noteQuestions]);
  const topicCards = useMemo(() => (page && isStudyPage(page) ? cardsFromPage(page).length : 0), [page]);

  if (!page) {
    return (
      <div className="content narrow">
        <div className="empty">
          <p>Esta página ya no existe o todavía se está cargando.</p>
          <a className="btn" href="#apuntes">Ir a los apuntes</a>
        </div>
      </div>
    );
  }

  const isBase = BASE_PAGE_IDS.has(page.id);
  const edited = isBase && !!page.updatedAt;
  const read = me ? !!progress[me].read[page.id] : false;
  const isTopic = !!(page.unit && page.code && page.parent);
  const unit = page.unit ? UNITS[page.unit - 1] : undefined;

  return (
    <div className="content narrow">
      <header className="page-head">
        {page.code && <span className="page-code">{page.parent ? `Tema ${page.code}` : `Unidad ${page.code}`}{unit && page.parent ? ` · Unidad ${unit.roman}` : ""}</span>}
        <label className="sr-only" htmlFor="page-title">Título de la página</label>
        <TitleInput value={page.title} onChange={(title) => savePage(page.id, { title })} />
        <div className="page-meta">
          {page.updatedAt && page.updatedBy ? (
            <span className="row" style={{ gap: 6 }}><Avatar person={page.updatedBy} name={names[page.updatedBy]} /> Editado por {names[page.updatedBy]} {timeAgo(page.updatedAt)}</span>
          ) : isBase ? (
            <span className="pill info">Versión original del temario</span>
          ) : null}
          {(["a", "b"] as PersonId[]).map((p) =>
            progress[p].read[page.id] ? <span key={p} className={`pill ${p}`}>{names[p]} lo leyó</span> : null,
          )}
        </div>
        <div className="page-tools no-print">
          <button className={`btn sm ${read ? "" : "primary"}`} onClick={() => markRead(page.id, !read)} disabled={!me}>
            <Icon name="check" size={15} className="" /> {read ? "Leído" : "Marcar como leído"}
          </button>
          {isTopic && topicQs > 0 && (
            <button className="btn sm" onClick={() => { setIntent("cuestionario", { topic: page.code, unit: page.unit }); go("cuestionario"); }}>
              <Icon name="quiz" size={15} className="" /> Practicar ({topicQs})
            </button>
          )}
          {topicCards > 0 && (
            <button className="btn sm" onClick={() => { setIntent("tarjetas", { pageId: page.id }); go("tarjetas"); }}>
              <Icon name="cards" size={15} className="" /> Tarjetas ({topicCards})
            </button>
          )}
          <button
            className="btn sm"
            onClick={() => {
              const inf = infographicFromPage(page);
              saveInfographic(inf);
              toast("Infografía creada a partir de esta página");
              go(`i-${inf.id}`);
            }}
          >
            <Icon name="image" size={15} className="" /> Infografía
          </button>
          <button className="btn sm" onClick={() => { setIntent("generar", { pageId: page.id }); go("generar"); }}>
            <Icon name="sparkles" size={15} className="" /> Generar con IA
          </button>
          <button className="btn sm ghost" onClick={() => go(`n-${createPage(page.id, "Subpágina")}`)}>
            <Icon name="plus" size={15} className="" /> Subpágina
          </button>
          {edited && (
            <ConfirmButton className="btn sm ghost" confirmLabel="Sí, restaurar" onConfirm={() => { restorePage(page.id); toast("Se restauró la versión original"); go("apuntes"); }}>
              <Icon name="refresh" size={15} className="" /> Restaurar original
            </ConfirmButton>
          )}
          {!isBase && (
            <ConfirmButton onConfirm={() => { deletePage(page.id); toast("Página borrada"); go("apuntes"); }}>
              <Icon name="trash" size={15} className="" /> Borrar
            </ConfirmButton>
          )}
        </div>
      </header>

      <NoteEditor key={page.id} page={page} me={me} theme={theme} onSave={onSave} />

      {subpages.length > 0 && (
        <nav className="subpages" aria-label="Subpáginas">
          <span className="eyebrow">{page.parent === null && page.unit ? "Temas de la unidad" : "Subpáginas"}</span>
          {subpages
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
            .map((s) => (
              <a key={s.id} href={`#n-${s.id}`} className="tree-row">
                {s.code && <span className="code">{s.code}</span>}
                <span className="title">{s.title}</span>
                <Icon name="right" size={14} className="" />
              </a>
            ))}
        </nav>
      )}
    </div>
  );
}

/** Título que crece en varias líneas (un <input> no se ajusta en pantallas angostas). */
function TitleInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      id="page-title"
      rows={1}
      className="page-title-input"
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\n/g, " "))}
      onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
    />
  );
}
