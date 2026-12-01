import { useState } from "react";
import { useStore } from "../lib/store";
import { Avatar, ConfirmButton, Icon, useToast } from "../components/ui";
import { inClaudeViewer, SUPABASE_SQL } from "../lib/backends";
import { getApiKey, IS_ARTIFACT_BUILD, setApiKey } from "../lib/ai";
import { saveFile } from "../lib/exporter";
import { DevicesPanel } from "../components/InstallApp";
import type { PersonId } from "../lib/types";

export default function Settings({ go: _go }: { go: (r: string) => void }) {
  const store = useStore();
  const { names, me, setMe, setMeta, meta, backend, backendLabel, sync, syncDetail, supabase, setSupabase } = store;
  const toast = useToast();
  const [a, setA] = useState(names.a);
  const [b, setB] = useState(names.b);
  const [examDate, setExamDate] = useState(meta.examDate ?? "");
  const [examLabel, setExamLabel] = useState(meta.examLabel ?? "Examen ordinario");
  const [sb, setSb] = useState({ url: supabase?.url ?? "", anonKey: supabase?.anonKey ?? "", workspace: supabase?.workspace ?? "" });
  const [key, setKey] = useState(getApiKey());
  const [importMsg, setImportMsg] = useState("");
  const viewer = inClaudeViewer();

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast("Copiado");
    } catch {
      toast("No se pudo copiar; selecciona el texto manualmente");
    }
  };

  return (
    <div className="content narrow">
      <header className="stack" style={{ gap: 6 }}>
        <span className="eyebrow">Configuración</span>
        <h1>Ajustes</h1>
      </header>

      <section className="panel stack">
        <h2>Personas</h2>
        <div className="duo">
          {(["a", "b"] as PersonId[]).map((p) => (
            <div key={p} className="stack" style={{ gap: 8 }}>
              <div className="row"><Avatar person={p} name={p === "a" ? a : b} /> <b>{p === "a" ? "Persona 1 (jade)" : "Persona 2 (rosa)"}</b></div>
              <input className="input" id={`set-name-${p}`} aria-label={`Nombre de la persona ${p === "a" ? 1 : 2}`} value={p === "a" ? a : b} onChange={(e) => (p === "a" ? setA : setB)(e.target.value)} />
              <button className={`btn sm ${me === p ? "primary" : ""}`} onClick={() => setMe(p)}>{me === p ? "Eres tú en este dispositivo" : "Usar como yo en este dispositivo"}</button>
            </div>
          ))}
        </div>
        <div className="row end">
          <button className="btn primary" disabled={a === names.a && b === names.b} onClick={() => { setMeta({ people: { a: a.trim() || "Estudiante A", b: b.trim() || "Estudiante B" } }); toast("Nombres guardados"); }}>Guardar nombres</button>
        </div>
      </section>

      <DevicesPanel />

      <section className="panel stack">
        <h2>Fecha del examen</h2>
        <p className="muted" style={{ fontSize: "0.88rem" }}>Aparece en la cuenta regresiva del Inicio para ambas personas.</p>
        <div className="grid cols-2">
          <label className="field"><span>Nombre</span><input id="exam-label" className="input" value={examLabel} onChange={(e) => setExamLabel(e.target.value)} /></label>
          <label className="field"><span>Fecha</span><input id="exam-date" type="date" className="input" value={examDate} onChange={(e) => setExamDate(e.target.value)} /></label>
        </div>
        <div className="row end">
          {meta.examDate && <button className="btn ghost" onClick={() => { setMeta({ examDate: undefined, examLabel: undefined }); setExamDate(""); }}>Quitar</button>}
          <button className="btn primary" disabled={!examDate} onClick={() => { setMeta({ examDate, examLabel: examLabel.trim() || "Examen" }); toast("Fecha guardada"); }}>Guardar fecha</button>
        </div>
      </section>

      <section className="panel stack">
        <h2>Compartir entre ambas personas</h2>
        <div className="row" style={{ fontSize: "0.9rem" }}>
          <span className="sync-dot" data-s={sync} /> <b>{backendLabel}</b>
          {syncDetail && <span className="muted">· {syncDetail}</span>}
        </div>
        {viewer ? (
          <div className="stack" style={{ fontSize: "0.9rem" }}>
            <p>Esta página es un Artifact de Claude con base de datos compartida: lo que una persona escribe, la otra lo ve en vivo.</p>
            <ol style={{ margin: 0, paddingLeft: 20 }}>
              <li>La dueña abre el menú <b>Compartir</b> del Artifact.</li>
              <li>Invita a la otra persona con permiso de <b>Colaborador</b> (o Editor) para que pueda guardar.</li>
              <li>Cada una elige su nombre la primera vez que entra.</li>
            </ol>
          </div>
        ) : (
          <div className="stack">
            <p className="muted" style={{ fontSize: "0.88rem" }}>
              {backend === "local"
                ? "Ahora todo se guarda solo en este navegador. Para compartir en vivo entre dos dispositivos, conecta un proyecto gratuito de Supabase (5 minutos) o usa la versión Artifact de Claude."
                : "Conectado a Supabase: ambas personas ven los mismos datos (se actualiza cada pocos segundos)."}
            </p>
            <details>
              <summary style={{ cursor: "pointer", fontWeight: 600 }}>Cómo conectar Supabase</summary>
              <ol style={{ paddingLeft: 20, fontSize: "0.88rem" }}>
                <li>Crea un proyecto en supabase.com (plan gratuito).</li>
                <li>En <b>SQL Editor</b>, ejecuta este script:</li>
              </ol>
              <pre style={{ background: "var(--sunken)", padding: 10, borderRadius: 8, overflowX: "auto", fontSize: "0.75rem" }}>{SUPABASE_SQL}</pre>
              <button className="btn sm" onClick={() => copy(SUPABASE_SQL)}><Icon name="copy" size={14} className="" /> Copiar SQL</button>
              <ol start={3} style={{ paddingLeft: 20, fontSize: "0.88rem" }}>
                <li>En <b>Project Settings → API</b> copia la URL y la clave pública (anon / publishable).</li>
                <li>Inventa un <b>código de espacio</b> largo (funciona como contraseña compartida) y escriban los mismos tres datos en los dos dispositivos.</li>
              </ol>
            </details>
            <label className="field"><span>URL del proyecto</span><input id="sb-url" className="input" placeholder="https://xxxx.supabase.co" value={sb.url} onChange={(e) => setSb({ ...sb, url: e.target.value })} /></label>
            <label className="field"><span>Clave pública (anon)</span><input id="sb-key" className="input" value={sb.anonKey} onChange={(e) => setSb({ ...sb, anonKey: e.target.value })} /></label>
            <label className="field"><span>Código de espacio</span><input id="sb-ws" className="input" placeholder="p. ej. ead-ana-y-luisa-7f3k9q" value={sb.workspace} onChange={(e) => setSb({ ...sb, workspace: e.target.value })} /></label>
            <div className="row end">
              {supabase && <button className="btn ghost" onClick={() => { setSupabase(null); toast("Volviste al modo local"); }}>Desconectar</button>}
              <button className="btn primary" disabled={!sb.url.startsWith("https://") || !sb.anonKey || sb.workspace.length < 8} onClick={() => { setSupabase({ url: sb.url.trim(), anonKey: sb.anonKey.trim(), workspace: sb.workspace.trim() }); toast("Conectando con Supabase…"); }}>
                Conectar
              </button>
            </div>
            {backend === "local" && <p className="faint" style={{ fontSize: "0.8rem" }}>Al conectar, lo que ya tienes en este navegador no se sube solo: descarga un respaldo antes y luego impórtalo.</p>}
          </div>
        )}
      </section>

      {!IS_ARTIFACT_BUILD && !viewer && (
        <section className="panel stack">
          <h2>IA (opcional)</h2>
          <p className="muted" style={{ fontSize: "0.88rem" }}>Para generar preguntas, tarjetas e infografías con Claude desde esta versión web, pega una clave de la API de Claude (console.anthropic.com). Se guarda solo en este navegador y nunca se comparte con la otra persona ni se sube a ningún lado.</p>
          <label className="field"><span>Clave de la API</span><input id="api-key" type="password" className="input" autoComplete="off" placeholder="sk-ant-…" value={key} onChange={(e) => setKey(e.target.value)} /></label>
          <div className="row end">
            {getApiKey() && <button className="btn ghost" onClick={() => { setApiKey(""); setKey(""); toast("Clave borrada"); }}>Borrar clave</button>}
            <button className="btn primary" disabled={!key.trim()} onClick={() => { setApiKey(key); toast("Clave guardada en este navegador"); }}>Guardar clave</button>
          </div>
        </section>
      )}

      <section className="panel stack">
        <h2>Respaldo</h2>
        <p className="muted" style={{ fontSize: "0.88rem" }}>Descarga todo (apuntes editados, preguntas, tarjetas, infografías, progreso y duelos) en un archivo JSON, o importa uno.</p>
        <div className="row">
          <button className="btn" onClick={async () => { const r = await saveFile(`cuaderno-ead-${new Date().toISOString().slice(0, 10)}.json`, store.exportBackup(), "application/json"); toast(r === "ok" ? "Respaldo listo" : r === "cancelado" ? "Descarga cancelada" : "Las descargas no están disponibles aquí"); }}>
            <Icon name="download" className="" /> Descargar respaldo
          </button>
          <label className="btn" style={{ cursor: "pointer" }}>
            <Icon name="upload" className="" /> Importar respaldo
            <input
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  const n = store.importBackup(await f.text());
                  setImportMsg(`Se importaron ${n} elementos.`);
                } catch (err) {
                  setImportMsg(err instanceof Error ? err.message : "No se pudo importar.");
                }
                e.target.value = "";
              }}
            />
          </label>
        </div>
        {importMsg && <p className="notice info">{importMsg}</p>}
      </section>

      <section className="panel stack">
        <h2>Zona de cuidado</h2>
        <div className="row between">
          <span style={{ fontSize: "0.9rem" }}>Borrar mi progreso ({me ? names[me] : "—"}): intentos, tarjetas y páginas leídas.</span>
          <ConfirmButton className="btn danger" confirmLabel="Sí, borrar mi progreso" onConfirm={() => { store.resetMyProgress(); toast("Progreso reiniciado"); }}>Reiniciar</ConfirmButton>
        </div>
      </section>
    </div>
  );
}
