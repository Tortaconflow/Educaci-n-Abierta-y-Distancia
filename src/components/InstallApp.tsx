import { useState } from "react";
import { Icon, Modal, useToast } from "./ui";
import { installSteps, useInstall, type Platform } from "../lib/pwa";
import { inClaudeViewer } from "../lib/backends";
import { useStore } from "../lib/store";

const PLATFORM_NAME: Record<Platform, string> = {
  ios: "iPhone o iPad",
  android: "Android",
  mac: "Mac",
  windows: "Windows",
  linux: "Linux",
  chromeos: "Chromebook",
  otro: "este dispositivo",
};

/** Botón de la barra lateral: instala directo donde el navegador lo permite; si no, muestra los pasos. */
export function InstallButton() {
  const install = useInstall();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  if (!install.available) return null;
  return (
    <>
      <button
        className="nav-item"
        onClick={async () => {
          if (install.canPrompt) {
            if (await install.prompt()) toast("Cuaderno instalado");
          } else setOpen(true);
        }}
      >
        <Icon name="download" /> Instalar app
      </button>
      {open && <InstallModal platform={install.platform} onClose={() => setOpen(false)} />}
    </>
  );
}

function InstallModal({ platform, onClose }: { platform: Platform; onClose: () => void }) {
  return (
    <Modal label="Instalar el Cuaderno" onClose={onClose}>
      <div className="stack" style={{ gap: 6 }}>
        <span className="eyebrow">{PLATFORM_NAME[platform]}</span>
        <h2>Instalar el Cuaderno</h2>
        <p className="muted">Queda como una app con su ícono, se abre a pantalla completa y funciona sin conexión.</p>
      </div>
      <ol className="stack" style={{ paddingLeft: 20, margin: 0, gap: 8 }}>
        {installSteps(platform).map((s) => <li key={s}>{s}</li>)}
      </ol>
      <div className="row end">
        <button className="btn primary" onClick={onClose}>Entendido</button>
      </div>
    </Modal>
  );
}

/** Sección de Ajustes: cómo usar el Cuaderno en Android, iPhone/iPad y laptop. */
export function DevicesPanel() {
  const install = useInstall();
  const { backend } = useStore();
  const toast = useToast();
  const viewer = inClaudeViewer();
  return (
    <section className="panel stack">
      <h2>Usar en tus dispositivos</h2>
      {viewer ? (
        <div className="stack" style={{ fontSize: "0.9rem" }}>
          <p>Estás en la versión de Claude. Funciona igual en los tres tipos de dispositivo y los datos se comparten en vivo:</p>
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            <li><b>Android y iPhone/iPad</b>: abre el enlace en la app de Claude o en el navegador.</li>
            <li><b>Laptop</b>: ábrelo en claude.ai desde cualquier navegador.</li>
          </ul>
          <p className="muted">Para tenerla como app instalada y sin conexión, usen la versión web (GitHub Pages).</p>
        </div>
      ) : install.installed ? (
        <p className="notice info">Ya la estás usando como app instalada en {PLATFORM_NAME[install.platform]}.</p>
      ) : (
        <div className="stack">
          <p className="muted" style={{ fontSize: "0.9rem" }}>
            Esta versión web se instala como app en Android, iPhone/iPad y laptop: un solo código para los tres, con ícono propio y sin conexión.
          </p>
          <div className="row between">
            <b>En {PLATFORM_NAME[install.platform]}:</b>
            {install.canPrompt && (
              <button className="btn primary" onClick={async () => (await install.prompt()) && toast("Cuaderno instalado")}>
                <Icon name="download" className="" /> Instalar ahora
              </button>
            )}
          </div>
          <ol style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 4, fontSize: "0.9rem" }}>
            {installSteps(install.platform).map((s) => <li key={s}>{s}</li>)}
          </ol>
          {install.platform === "ios" && backend === "local" && (
            <p className="notice">
              En iPhone y iPad, Safari puede borrar los datos de un sitio que no abres en 7 días. Instálala en la pantalla de inicio o conecta el modo compartido para no perder tu avance.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
