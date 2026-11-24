import { forwardRef, useLayoutEffect, useRef, useState } from "react";
import type { Infographic } from "../lib/types";
import { unitName } from "../data/syllabus";

/** Lienzo de 760 px con colores propios (no depende del tema) para que el PNG exportado se vea igual siempre. */
export const InfographicView = forwardRef<HTMLDivElement, { inf: Infographic }>(function InfographicView({ inf }, ref) {
  const items = inf.items.filter((i) => i.title || i.text || i.left || i.right);
  return (
    <div className="ig" data-p={inf.palette} ref={ref}>
      <header className="ig-head">
        <span className="ig-kicker">Educación Abierta y a Distancia{inf.unit ? ` · ${unitName(inf.unit)}` : ""}</span>
        <div className="ig-title">{inf.title || "Sin título"}</div>
        {inf.subtitle && <div className="ig-sub">{inf.subtitle}</div>}
      </header>

      {inf.template === "timeline" && (
        <div className="ig-tl">
          {items.map((it, i) => (
            <div className="ig-tl-item" key={i}>
              <span className="ig-tl-tag">{it.tag}</span>
              <div className="ig-tl-title">{it.title}</div>
              {it.text && <div className="ig-tl-text">{it.text}</div>}
            </div>
          ))}
        </div>
      )}

      {inf.template === "steps" && (
        <div className="ig-steps">
          {items.map((it, i) => (
            <div className="ig-step" key={i}>
              <span className="ig-step-n">{i + 1}</span>
              <div>
                <div className="ig-step-title">{it.title}</div>
                {it.text && <div className="ig-step-text">{it.text}</div>}
              </div>
              {it.tag ? <span className="ig-step-tag">{it.tag}</span> : <span />}
            </div>
          ))}
        </div>
      )}

      {inf.template === "grid" && (
        <div className={`ig-grid ${items.length % 3 === 0 && items.length > 4 ? "three" : ""}`}>
          {items.map((it, i) => (
            <div className="ig-cell" key={i}>
              {it.tag && <span className="ig-cell-tag">{it.tag}</span>}
              <div className="ig-cell-title">{it.title}</div>
              {it.text && <div className="ig-cell-text">{it.text}</div>}
            </div>
          ))}
        </div>
      )}

      {inf.template === "pillars" && (
        <div className="ig-pillars">
          <div className="ig-roof">{inf.title.length < 40 ? inf.title : ""}</div>
          <div className="ig-beam" />
          <div className="ig-cols" data-n={items.length}>
            {items.map((it, i) => (
              <div className="ig-col" key={i}>
                <div className="ig-col-title">{it.title}</div>
                {it.text && <div className="ig-col-text">{it.text}</div>}
              </div>
            ))}
          </div>
          <div className="ig-base" />
        </div>
      )}

      {inf.template === "compare" && (
        <div className="ig-cmp">
          <div className="h" />
          <div className="h">{inf.columns?.[0] ?? "A"}</div>
          <div className="h">{inf.columns?.[1] ?? "B"}</div>
          {items.map((it, i) => [
            <div className="rowh" key={`h${i}`}>{it.title}</div>,
            <div className="r" key={`l${i}`}>{it.left}</div>,
            <div className="r" key={`r${i}`}>{it.right}</div>,
          ])}
        </div>
      )}

      <footer className="ig-foot">
        <span>{inf.footer || "Cuaderno EAD · ICE-UABJO 2026-2027"}</span>
        <span>EDC-EAD-07</span>
      </footer>
    </div>
  );
});

/** Escala la infografía (760 px) para que quepa en su contenedor sin cambiar su tamaño real al exportar. */
export function FitStage({ children }: { children: React.ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ scale: 1, h: 0 });
  useLayoutEffect(() => {
    const measure = () => {
      if (!outer.current || !inner.current) return;
      const scale = Math.min(1, outer.current.clientWidth / 760);
      setBox({ scale, h: inner.current.offsetHeight * scale });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (outer.current) ro.observe(outer.current);
    if (inner.current) ro.observe(inner.current);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={outer} className="ig-fit" style={{ height: box.h || undefined }}>
      <div ref={inner} style={{ width: 760, transform: `scale(${box.scale})`, transformOrigin: "top left" }}>
        {children}
      </div>
    </div>
  );
}
