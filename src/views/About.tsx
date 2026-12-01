const TOOLS = [
  { name: "Notion", does: "Páginas por bloques, bases de datos, plantillas, trabajo compartido. Notion AI genera resúmenes y tarjetas.", gap: "La IA completa requiere plan de pago; no tiene repetición espaciada ni simulacros con tiempo.", here: "Editor por bloques con «/», árbol de páginas, edición compartida." },
  { name: "NotebookLM (Google)", does: "A partir de tus fuentes crea resúmenes, tarjetas, cuestionarios, mapas mentales e infografías (2025-2026).", gap: "Límites diarios; el progreso no se compara entre dos personas; sin calendario del curso.", here: "Generación de preguntas, tarjetas e infografías desde los apuntes (con o sin IA)." },
  { name: "Anki", does: "Tarjetas con repetición espaciada (FSRS), muy configurable.", gap: "No crea tarjetas a partir de tus apuntes; curva de aprendizaje alta.", here: "FSRS con calendario por persona; tarjetas automáticas desde «**Término**: definición»." },
  { name: "Quizlet / Knowt", does: "Mazos, modos de práctica y pruebas; Knowt genera tarjetas con IA gratis.", gap: "Funciones de IA y repaso espaciado limitadas en planes gratuitos; anuncios.", here: "Banco de ≈130 preguntas del temario, repaso inteligente de errores." },
  { name: "RemNote", does: "Notas y tarjetas en el mismo lugar, con FSRS.", gap: "Pensado para una persona; plan Pro de pago.", here: "Apuntes y tarjetas unidos, compartidos entre dos." },
  { name: "Kahoot / Wayground / Educaplay", does: "Juegos de preguntas en vivo y actividades lúdicas.", gap: "Generación con IA de pago; orientado a docentes.", here: "Modo duelo: mismo examen para las dos y marcador." },
  { name: "Piktochart / Napkin / Canva / Genially", does: "Infografías y diagramas a partir de texto.", gap: "Créditos limitados; no conectan con tu avance de estudio.", here: "5 plantillas de infografía exportables a PNG, enlazadas a cada tema." },
  { name: "AppFlowy / AFFiNE / Docmost", does: "Alternativas abiertas a Notion para hospedar uno mismo.", gap: "Requieren servidor y no traen herramientas de examen.", here: "Sitio estático sin servidor; sincronización opcional (Artifact o Supabase)." },
];

export default function About({ go: _go }: { go: (r: string) => void }) {
  return (
    <div className="content narrow">
      <header className="stack" style={{ gap: 6 }}>
        <span className="eyebrow">Por qué está hecha así</span>
        <h1>Investigación y ayuda</h1>
        <p className="muted">Antes de construir el Cuaderno revisamos las herramientas de estudio más usadas en 2026. Tomamos lo que mejor funciona de cada una y lo juntamos en un solo lugar pensado para dos personas y para este temario.</p>
      </header>

      <section className="panel stack">
        <h2>Herramientas revisadas</h2>
        <div className="table-wrap">
          <table className="simple">
            <thead>
              <tr><th>Herramienta</th><th>Qué hace bien</th><th>Qué le falta para este curso</th><th>Qué tomamos</th></tr>
            </thead>
            <tbody>
              {TOOLS.map((t) => (
                <tr key={t.name}><td><b>{t.name}</b></td><td>{t.does}</td><td>{t.gap}</td><td>{t.here}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="faint" style={{ fontSize: "0.8rem" }}>El informe completo, con fuentes, está en el repositorio: docs/investigacion-herramientas.md.</p>
      </section>

      <section className="panel stack">
        <h2>Cómo estudiar con el Cuaderno</h2>
        <ol style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 6 }}>
          <li><b>Lean el tema</b> en Apuntes y márquenlo como leído. Agreguen lo que diga el facilitador; la otra persona verá los cambios.</li>
          <li><b>Practiquen</b> con el botón «Practicar» de cada tema (retroalimentación inmediata).</li>
          <li><b>Repasen tarjetas a diario</b>: son pocas cada día y el algoritmo decide cuándo volver a mostrarlas.</li>
          <li><b>Hagan un simulacro</b> con tiempo una vez por semana, o rétense a un duelo.</li>
          <li><b>Revisen «Temas a reforzar»</b> en Progreso y repártanse esos temas para explicárselos mutuamente.</li>
          <li><b>Usen las infografías</b> como base para las evidencias de clase (exportan a PNG).</li>
        </ol>
      </section>

      <section className="panel stack">
        <h2>Atajos de teclado (laptop)</h2>
        <table className="simple">
          <tbody>
            <tr><td><span className="kbd">/</span> en un apunte</td><td>Menú de bloques (títulos, listas, tablas, citas, casillas)</td></tr>
            <tr><td><span className="kbd">1</span>–<span className="kbd">4</span></td><td>Elegir opción en cuestionarios · calificar tarjeta</td></tr>
            <tr><td><span className="kbd">Enter</span></td><td>Siguiente pregunta</td></tr>
            <tr><td><span className="kbd">Espacio</span></td><td>Voltear tarjeta</td></tr>
          </tbody>
        </table>
      </section>

      <section className="notice">
        El contenido de los apuntes resume las lecturas del programa y fuentes públicas. Algunos datos (artículos de ley, listados de pilares, fechas de organismos) están marcados para verificar con el facilitador o el texto vigente.
      </section>
    </div>
  );
}
