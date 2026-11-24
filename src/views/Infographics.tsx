import { useMemo, useRef, useState } from "react";
import { useStore } from "../lib/store";
import { FitStage, InfographicView } from "../components/InfographicView";
import { ConfirmButton, Icon, useToast } from "../components/ui";
import { UNITS, unitName } from "../data/syllabus";
import { infographicFromPage } from "../lib/generators";
import { exportNodePng, slug } from "../lib/exporter";
import { uid } from "../lib/util";
import type { Infographic, InfoItem, InfoPalette, InfoTemplate } from "../lib/types";

const TEMPLATES: { id: InfoTemplate; label: string; hint: string }[] = [
  { id: "timeline", label: "Línea del tiempo", hint: "Fechas en orden" },
  { id: "steps", label: "Pasos", hint: "Proceso o secuencia" },
  { id: "grid", label: "Conceptos", hint: "Tarjetas de ideas clave" },
  { id: "pillars", label: "Pilares", hint: "Componentes de un sistema" },
  { id: "compare", label: "Comparación", hint: "Dos columnas" },
];
const PALETTES: { id: InfoPalette; label: string; color: string }[] = [
  { id: "jade", label: "Jade", color: "#0d7a64" },
  { id: "rosa", label: "Rosa mexicano", color: "#c42566" },
  { id: "tinta", label: "Tinta", color: "#243b6b" },
  { id: "cempasuchil", label: "Cempasúchil", color: "#c47700" },
];

export default function Infographics({ go, openId }: { go: (r: string) => void; openId?: string }) {
  const { infographics, pages, saveInfographic, names } = useStore();
  const toast = useToast();
  const [unit, setUnit] = useState<number | 0>(0);
  const [fromPage, setFromPage] = useState("");

  if (openId) return <Editor id={openId} go={go} />;

  const list = infographics.filter((i) => !unit || i.unit === unit);
  const studyPages = pages.filter((p) => p.unit && p.parent?.startsWith("unidad-"));

  const createBlank = () => {
    const inf: Infographic = { id: uid("inf-"), title: "Nueva infografía", subtitle: "", template: "grid", palette: "jade", unit: unit || undefined, items: [{ title: "Idea 1", text: "", tag: "1" }, { title: "Idea 2", text: "", tag: "2" }], source: "manual" };
    saveInfographic(inf);
    go(`i-${inf.id}`);
  };

  return (
    <div className="content">
      <header className="row between">
        <div className="stack" style={{ gap: 6 }}>
          <span className="eyebrow">Visual y exportable a PNG</span>
          <h1>Infografías</h1>
          <p className="muted">Cinco plantillas. Créalas desde cero, desde una página de apuntes o con IA; sirven para estudiar y como base de las evidencias de clase.</p>
        </div>
        <div className="row">
          <button className="btn" onClick={() => go("generar")}><Icon name="sparkles" className="" /> Con IA</button>
          <button className="btn primary" onClick={createBlank}><Icon name="plus" className="" /> Nueva</button>
        </div>
      </header>

      <section className="panel row between">
        <label className="field" style={{ flex: "1 1 260px" }}>
          <span>Crear desde una página de apuntes</span>
          <select className="select" id="ig-from-page" value={fromPage} onChange={(e) => setFromPage(e.target.value)}>
            <option value="">Elige un tema…</option>
            {studyPages.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.title}</option>)}
          </select>
        </label>
        <button
          className="btn"
          style={{ alignSelf: "flex-end" }}
          disabled={!fromPage}
          onClick={() => {
            const p = pages.find((x) => x.id === fromPage);
            if (!p) return;
            const inf = infographicFromPage(p);
            saveInfographic(inf);
            toast("Infografía creada: revisa y ajusta el texto");
            go(`i-${inf.id}`);
          }}
        >
          Crear
        </button>
      </section>

      <div className="chips">
        <button className="chip" aria-pressed={unit === 0} onClick={() => setUnit(0)}>Todas ({infographics.length})</button>
        {UNITS.map((u) => <button key={u.n} className="chip" aria-pressed={unit === u.n} onClick={() => setUnit(u.n)}>Unidad {u.roman}</button>)}
      </div>

      <div className="gallery">
        {list.map((inf) => (
          <a key={inf.id} className="thumb" href={`#i-${inf.id}`} style={{ textDecoration: "none", color: "var(--fg)" }}>
            <div className="thumb-view"><InfographicView inf={inf} /></div>
            <div className="thumb-meta">
              <b>{inf.title}</b>
              <span className="row" style={{ gap: 4 }}>
                <span className="pill">{TEMPLATES.find((t) => t.id === inf.template)?.label}</span>
                {inf.unit ? <span className="pill">{unitName(inf.unit)}</span> : null}
                {inf.source === "ia" && <span className="pill info">IA</span>}
                {inf.updatedBy && <span className={`pill ${inf.updatedBy}`}>{names[inf.updatedBy]}</span>}
              </span>
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}

function Editor({ id, go }: { id: string; go: (r: string) => void }) {
  const { infographics, saveInfographic, deleteInfographic } = useStore();
  const toast = useToast();
  const stored = infographics.find((i) => i.id === id);
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const inf = useMemo(() => stored, [stored]);

  if (!inf) return <div className="content narrow"><div className="empty"><p>No encontré esa infografía.</p><a className="btn" href="#infografias">Volver a la galería</a></div></div>;

  const update = (patch: Partial<Infographic>) => saveInfographic({ ...inf, ...patch, source: inf.source === "base" ? "base" : inf.source });
  const setItem = (i: number, patch: Partial<InfoItem>) => update({ items: inf.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) });
  const move = (i: number, d: number) => {
    const items = inf.items.slice();
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    [items[i], items[j]] = [items[j], items[i]];
    update({ items });
  };

  const exportPng = async () => {
    if (!ref.current) return;
    setBusy(true);
    try {
      const r = await exportNodePng(ref.current, `infografia-${slug(inf.title)}.png`);
      toast(r === "ok" ? "Imagen lista" : r === "cancelado" ? "Descarga cancelada" : "Las descargas no están disponibles aquí");
    } catch {
      toast("No se pudo crear la imagen");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="content">
      <div className="row between">
        <button className="btn ghost" onClick={() => go("infografias")}><Icon name="left" className="" /> Galería</button>
        <div className="row">
          <button className="btn" onClick={() => { const copy = { ...inf, id: uid("inf-"), title: `${inf.title} (copia)`, source: "manual" as const }; saveInfographic(copy); go(`i-${copy.id}`); }}><Icon name="copy" className="" /> Duplicar</button>
          <ConfirmButton className="btn danger" onConfirm={() => { deleteInfographic(inf.id); go("infografias"); }}><Icon name="trash" className="" /> Borrar</ConfirmButton>
          <button className="btn primary" onClick={exportPng} disabled={busy}><Icon name="download" className="" /> {busy ? "Creando…" : "Descargar PNG"}</button>
        </div>
      </div>
      <div className="ig-editor">
        <section className="panel stack" style={{ gap: 12 }}>
          <label className="field"><span>Título</span><input id="ig-title" className="input" value={inf.title} onChange={(e) => update({ title: e.target.value })} /></label>
          <label className="field"><span>Subtítulo</span><input id="ig-sub" className="input" value={inf.subtitle} onChange={(e) => update({ subtitle: e.target.value })} /></label>
          <div className="field">
            <span>Plantilla</span>
            <div className="chips">
              {TEMPLATES.map((t) => (
                <button key={t.id} className="chip" title={t.hint} aria-pressed={inf.template === t.id} onClick={() => update({ template: t.id, columns: t.id === "compare" ? inf.columns ?? ["A", "B"] : inf.columns })}>{t.label}</button>
              ))}
            </div>
          </div>
          <div className="field">
            <span>Color</span>
            <div className="chips">
              {PALETTES.map((p) => (
                <button key={p.id} className="chip" aria-pressed={inf.palette === p.id} onClick={() => update({ palette: p.id })}>
                  <span style={{ width: 12, height: 12, borderRadius: 3, background: p.color, display: "inline-block" }} /> {p.label}
                </button>
              ))}
            </div>
          </div>
          <label className="field">
            <span>Unidad</span>
            <select className="select" id="ig-unit" value={inf.unit ?? 0} onChange={(e) => update({ unit: Number(e.target.value) || undefined })}>
              <option value={0}>General</option>
              {UNITS.map((u) => <option key={u.n} value={u.n}>Unidad {u.roman}</option>)}
            </select>
          </label>
          {inf.template === "compare" && (
            <div className="duo">
              <label className="field"><span>Columna 1</span><input id="ig-col-a" className="input" value={inf.columns?.[0] ?? ""} onChange={(e) => update({ columns: [e.target.value, inf.columns?.[1] ?? ""] })} /></label>
              <label className="field"><span>Columna 2</span><input id="ig-col-b" className="input" value={inf.columns?.[1] ?? ""} onChange={(e) => update({ columns: [inf.columns?.[0] ?? "", e.target.value] })} /></label>
            </div>
          )}
          <span className="eyebrow">Elementos ({inf.items.length})</span>
          {inf.items.map((it, i) => (
            <div key={i} className="item-edit">
              <div className="row between">
                <span className="pill num">{i + 1}</span>
                <span className="row" style={{ gap: 2 }}>
                  <button className="btn icon sm ghost" aria-label="Subir" onClick={() => move(i, -1)}><Icon name="down" size={14} className="" /></button>
                  <button className="btn icon sm ghost" aria-label="Bajar" onClick={() => move(i, 1)} style={{ transform: "rotate(180deg)" }}><Icon name="down" size={14} className="" /></button>
                  <button className="btn icon sm ghost" aria-label="Quitar" onClick={() => update({ items: inf.items.filter((_, j) => j !== i) })}><Icon name="x" size={14} className="" /></button>
                </span>
              </div>
              <input className="input" aria-label={`Título del elemento ${i + 1}`} id={`ig-it-${i}-t`} placeholder="Título" value={it.title} onChange={(e) => setItem(i, { title: e.target.value })} />
              {inf.template === "compare" ? (
                <>
                  <input className="input" aria-label="Columna 1" id={`ig-it-${i}-l`} placeholder={inf.columns?.[0]} value={it.left ?? ""} onChange={(e) => setItem(i, { left: e.target.value })} />
                  <input className="input" aria-label="Columna 2" id={`ig-it-${i}-r`} placeholder={inf.columns?.[1]} value={it.right ?? ""} onChange={(e) => setItem(i, { right: e.target.value })} />
                </>
              ) : (
                <>
                  <textarea className="textarea" style={{ minHeight: 56 }} aria-label="Texto" id={`ig-it-${i}-x`} placeholder="Texto breve" value={it.text} onChange={(e) => setItem(i, { text: e.target.value })} />
                  {inf.template !== "pillars" && <input className="input" aria-label="Etiqueta" id={`ig-it-${i}-g`} placeholder={inf.template === "timeline" ? "Año" : "Etiqueta (opcional)"} value={it.tag} onChange={(e) => setItem(i, { tag: e.target.value })} />}
                </>
              )}
            </div>
          ))}
          <button className="btn" disabled={inf.items.length >= 10} onClick={() => update({ items: [...inf.items, { title: "", text: "", tag: "", left: "", right: "" }] })}><Icon name="plus" className="" /> Agregar elemento</button>
          <label className="field"><span>Pie (fuente)</span><input id="ig-foot" className="input" value={inf.footer ?? ""} onChange={(e) => update({ footer: e.target.value })} /></label>
        </section>
        <section style={{ minWidth: 0, position: "sticky", top: 60 }}>
          <FitStage>
            <InfographicView inf={inf} ref={ref} />
          </FitStage>
        </section>
      </div>
    </div>
  );
}
