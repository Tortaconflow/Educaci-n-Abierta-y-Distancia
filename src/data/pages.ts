import type { PageDoc } from "../lib/types";
import { COURSE, FILMS, KEY_DATES, RESOURCES, SOURCES, UNITS } from "./syllabus";
import u1 from "./notes/u1.md?raw";
import u2 from "./notes/u2.md?raw";
import u3 from "./notes/u3.md?raw";
import u4 from "./notes/u4.md?raw";
import cidiks from "./notes/cidiks.md?raw";

const HEADER = /<!--\s*page\s+id="([^"]+)"\s+code="([^"]*)"\s+title="([^"]+)"\s*-->/g;

function parseNotes(md: string, unit: number | undefined, parent = `unidad-${unit}`): PageDoc[] {
  const out: PageDoc[] = [];
  const matches = [...md.matchAll(HEADER)];
  matches.forEach((m, i) => {
    const start = (m.index ?? 0) + m[0].length;
    const end = i + 1 < matches.length ? matches[i + 1].index : md.length;
    out.push({
      id: m[1],
      code: m[2],
      title: m[3],
      unit,
      parent,
      order: i,
      markdown: md.slice(start, end).trim(),
    });
  });
  return out;
}

const fmtDate = (iso: string) =>
  new Date(iso + "T12:00:00").toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "long" });

function unitOverview(n: number): PageDoc {
  const u = UNITS.find((x) => x.n === n)!;
  const dates = KEY_DATES.filter((d) => d.unit === n);
  const md = [
    `## Problema significativo`,
    `> ${u.problem}`,
    ``,
    `## Aprendizajes esperados`,
    ...u.aprendizajes.map((a) => `- ${a}`),
    ``,
    `## Evidencias de aprendizaje`,
    ...u.evidencias.map((e) => `- [ ] ${e}`),
    ``,
    `## Criterios de evaluación`,
    `| Criterio | Ponderación |`,
    `| --- | --- |`,
    ...u.evaluacion.map((e) => `| ${e.label} | ${e.pct} % |`),
    ``,
    `## Fechas`,
    `Periodo: **${u.periodo}**`,
    ...dates.map((d) => `- **${fmtDate(d.date)}**: ${d.label}`),
  ].join("\n");
  return { id: `unidad-${n}`, code: u.roman, title: `Unidad ${u.roman}. ${u.short}`, unit: n, parent: null, order: n, markdown: md };
}

function courseGuide(): PageDoc {
  const md = [
    `## Datos de identificación`,
    `| Dato | Valor |`,
    `| --- | --- |`,
    `| Clave | ${COURSE.clave} |`,
    `| Semestre | ${COURSE.semestre} |`,
    `| Campo formativo | ${COURSE.campo} |`,
    `| Carácter | ${COURSE.caracter} |`,
    `| Créditos | ${COURSE.creditos} |`,
    `| Horas por semana | ${COURSE.horas} |`,
    `| Docente | ${COURSE.docente} |`,
    ``,
    `## Propósito`,
    `Analizar y emplear los principales fundamentos teóricos y metodológicos que intervienen en la construcción de una propuesta de educación abierta y a distancia: antecedentes y normatividad, roles del tutor y del estudiante (SUAyED, UnADM, CECAD), instrumentos de evaluación en entornos virtuales y el diseño de un Ambiente Virtual de Aprendizaje (AVA).`,
    ``,
    `## Cómo exentar`,
    `> ${COURSE.exentar}`,
    ``,
    `## Unidades`,
    ...UNITS.map((u) => `${u.n}. **Unidad ${u.roman}**: ${u.title} (${u.periodo})`),
    ``,
    `## Calendario de entregas`,
    ...KEY_DATES.map((d) => `- [ ] **${fmtDate(d.date)}**: ${d.label}`),
    ``,
    `## Materiales audiovisuales`,
    ...FILMS.map((f) => `- ${f}`),
    ``,
    `## Enlaces`,
    ...RESOURCES.map((r) => `- [${r.label}](${r.url})`),
    ``,
    `## Fuentes de consulta`,
    ...SOURCES.map((s) => `- ${s}`),
  ].join("\n");
  return { id: "guia", code: "", title: "Guía del curso", parent: null, order: 0, markdown: md };
}

function cidiksOverview(): PageDoc {
  const md = [
    `## Qué es`,
    `Un apartado para **aterrizar el curso en una propuesta real**: llevar el diplomado de 120 horas para docentes de telesecundaria de CÍDIKS a una oferta de educación a distancia. Cada decisión se justifica con los temas del programa, así que preparar la propuesta también es estudiar para el ordinario.`,
    ``,
    `> CÍDIKS: «Comprender la raíz. Construir con sentido». Educación gratuita y servicios digitales desde Oaxaca.`,
    ``,
    `## Cómo usarlo`,
    `1. Abre el **asistente de decisión** (menú «Proyecto CÍDIKS») y responde 8 preguntas: te dice qué tipo de oferta, modalidad, plataforma, tutoría y evaluación conviene, y qué temas del examen respaldan cada decisión.`,
    `2. Lee los apartados P1 a P9 y complétalos con los datos internos del diplomado (se guardan en su base compartida, no en el repositorio público).`,
    `3. Ensaya la **defensa** (P9) y practica las preguntas de aplicación en Cuestionarios.`,
    ``,
    `## Mapa: apartado → temas del examen`,
    `| Apartado | Temas |`,
    `| --- | --- |`,
    `| P1 Diagnóstico y factibilidad | 1.2.1, 1.7, 1.9, 4.1 |`,
    `| P2 Fundamentos y tendencias curriculares | 1.1, 1.2, 1.2.2, 1.3, 1.5, 1.6, 1.11, 1.12 |`,
    `| P3 Marco normativo | 2.6, 2.7.1, 2.7.2, 2.7.3–2.7.5, 2.8, 2.9 |`,
    `| P4 Tutoría y roles | 2.1–2.6 |`,
    `| P5 Diseño del AVA | 4.1, 4.1.1 |`,
    `| P6 Plataforma | 4.2–4.2.9 |`,
    `| P7 Evaluación y calidad | 3.1–3.4 |`,
    `| P8 Implementación | 1.9, 3.3 |`,
    `| P9 Defensa | Todo el temario |`,
  ].join("\n");
  return { id: "proyecto-cidiks", code: "P", title: "Proyecto CÍDIKS: propuesta de educación a distancia", parent: null, order: 5, markdown: md };
}

export const BASE_PAGES: PageDoc[] = [
  courseGuide(),
  ...UNITS.map((u) => unitOverview(u.n)),
  ...parseNotes(u1, 1),
  ...parseNotes(u2, 2),
  ...parseNotes(u3, 3),
  ...parseNotes(u4, 4),
  cidiksOverview(),
  ...parseNotes(cidiks, undefined, "proyecto-cidiks"),
];

export const BASE_PAGE_IDS = new Set(BASE_PAGES.map((p) => p.id));
