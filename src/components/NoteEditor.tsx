import { useEffect, useMemo, useRef } from "react";
import { useCreateBlockNote } from "@blocknote/react";
import { BlockNoteView } from "@blocknote/mantine";
import { es } from "@blocknote/core/locales";
import type { PartialBlock } from "@blocknote/core";
import "@blocknote/mantine/style.css";
import type { PageDoc, PersonId } from "../lib/types";
import { debounce } from "../lib/util";

interface Props {
  page: PageDoc;
  me: PersonId | null;
  theme: "light" | "dark";
  onSave: (blocks: unknown[], markdown: string) => void;
}

/** Editor por bloques tipo Notion (BlockNote): "/" abre el menú de bloques, seleccionar texto muestra el formato. */
export default function NoteEditor({ page, me, theme, onSave }: Props) {
  const initial = useMemo(
    () => (Array.isArray(page.blocks) && page.blocks.length ? (page.blocks as PartialBlock[]) : undefined),
    // Solo al montar: cada página tiene su propio editor (key = id).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const editor = useCreateBlockNote({
    dictionary: {
      ...es,
      placeholders: { ...es.placeholders, emptyDocument: "Escribe o usa «/» para insertar un bloque", default: "Escribe o usa «/» para comandos" },
    },
    initialContent: initial,
  });
  const suppress = useRef(false);
  const lastLocalEdit = useRef(0);
  const lastApplied = useRef(page.updatedAt ?? 0);

  const load = (p: PageDoc) => {
    suppress.current = true;
    try {
      const blocks = Array.isArray(p.blocks) && p.blocks.length ? (p.blocks as PartialBlock[]) : editor.tryParseMarkdownToBlocks(p.markdown || "");
      editor.replaceBlocks(editor.document, blocks.length ? blocks : [{ type: "paragraph" }]);
    } finally {
      window.setTimeout(() => (suppress.current = false), 0);
    }
  };

  // Contenido base (Markdown del temario) en la primera carga
  useEffect(() => {
    if (!initial) load(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cambios que llegan de la otra persona: se aplican si no estás escribiendo en este momento
  useEffect(() => {
    const t = page.updatedAt ?? 0;
    if (t > lastApplied.current && page.updatedBy && page.updatedBy !== me && Date.now() - lastLocalEdit.current > 4000) {
      lastApplied.current = t;
      load(page);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page.updatedAt, page.updatedBy]);

  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;
  const pending = useRef(false);
  const save = useMemo(
    () =>
      debounce(() => {
        pending.current = false;
        const blocks = editor.document;
        const markdown = editor.blocksToMarkdownLossy(blocks);
        lastApplied.current = Date.now();
        onSaveRef.current(JSON.parse(JSON.stringify(blocks)), markdown);
      }, 700),
    [editor],
  );
  // Al salir de la página se guarda lo pendiente
  useEffect(() => () => { if (pending.current) save.flush(); }, [save]);

  // En pantallas táctiles no hay cursor que pase por encima del bloque ni tecla "/" a la mano:
  // este botón abre el mismo menú de bloques al final de la nota (o donde esté el cursor).
  const openBlockMenu = () => {
    try {
      if (!editor.isFocused()) {
        const last = editor.document[editor.document.length - 1];
        if (last) editor.setTextCursorPosition(last, "end");
      }
      editor.focus();
      const menu = editor.extensions.get("suggestionMenu") as unknown as { openSuggestionMenu?: (c: string) => void } | undefined;
      menu?.openSuggestionMenu?.("/");
    } catch {
      editor.focus();
    }
  };

  return (
    <div className="editor-shell">
      <div className="touch-only editor-touchbar">
        <button type="button" className="btn sm" onMouseDown={(e) => e.preventDefault()} onClick={openBlockMenu}>
          + Insertar bloque
        </button>
        <span className="faint" style={{ fontSize: "0.8rem" }}>Mantén presionado el texto para darle formato.</span>
      </div>
      <BlockNoteView
        editor={editor}
        theme={theme}
        onChange={() => {
          if (suppress.current) return;
          lastLocalEdit.current = Date.now();
          pending.current = true;
          save();
        }}
      />
    </div>
  );
}
