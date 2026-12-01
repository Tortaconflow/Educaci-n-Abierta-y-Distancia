import { useEffect } from "react";
import type { Question } from "../lib/types";
import { pageForTopic, useStore } from "../lib/store";
import { unitName } from "../data/syllabus";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

interface Props {
  q: Question;
  chosen: number | undefined;
  onChoose: (i: number) => void;
  /** true: muestra correcta/incorrecta y la explicación */
  reveal: boolean;
  index?: number;
  total?: number;
}

export default function QuestionCard({ q, chosen, onChoose, reveal, index, total }: Props) {
  const { pages } = useStore();
  const page = pageForTopic(pages, q.topic);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || (e.target as HTMLElement)?.isContentEditable) return;
      const n = Number(e.key);
      if (n >= 1 && n <= q.options.length && !reveal) onChoose(n - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [q, reveal, onChoose]);

  return (
    <div className="q-card">
      <div className="row between">
        <span className="row" style={{ gap: 6 }}>
          {index !== undefined && total !== undefined && <span className="pill num">{index + 1} / {total}</span>}
          <span className="pill">{unitName(q.unit)}{q.topic ? ` · ${q.topic}` : ""}</span>
          {q.source === "ia" && <span className="pill info">IA</span>}
          {q.source === "apuntes" && <span className="pill info">De los apuntes</span>}
          {q.source === "manual" && <span className="pill info">Nuestra</span>}
        </span>
        <span className="faint kbd-hint" style={{ fontSize: "0.75rem" }}>Teclas <span className="kbd">1</span>–<span className="kbd">{q.options.length}</span></span>
      </div>
      <p className="q-prompt">{q.prompt}</p>
      <div className="q-options" role="radiogroup" aria-label="Opciones">
        {q.options.map((opt, i) => {
          let state: string | undefined;
          if (reveal) {
            if (i === q.answer) state = "correct";
            else if (i === chosen) state = "wrong";
          } else if (i === chosen) state = "selected";
          return (
            <button key={i} className="q-opt" data-state={state} role="radio" aria-checked={chosen === i} disabled={reveal} onClick={() => onChoose(i)}>
              <span className="letter">{LETTERS[i]}</span>
              <span>{opt}</span>
            </button>
          );
        })}
      </div>
      {reveal && (
        <div className="q-explain">
          <b>{chosen === q.answer ? "¡Correcto! " : chosen === undefined ? "Sin responder. " : "Incorrecto. "}</b>
          {q.explanation}
          {page && (
            <>
              {" "}
              <a href={`#n-${page.id}`}>Repasar «{page.title}»</a>
            </>
          )}
        </div>
      )}
    </div>
  );
}
