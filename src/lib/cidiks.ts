// Asistente de decisión para aterrizar una oferta de educación a distancia (caso CÍDIKS).
// Reglas explícitas y explicables: cada recomendación cita los temas del programa que la justifican.

export interface Answers {
  objetivo: "actualizar" | "certificar" | "comunidad" | "formal";
  publico: "docentes" | "menores" | "emprendedores" | "universitarios";
  horas: "lt2" | "2a5" | "5a10" | "gt10";
  conexion: "buena" | "limitada" | "muy-limitada" | "sin";
  reconocimiento: "ninguno" | "constancia" | "aval" | "oficial";
  tamano: "chico" | "mediano" | "masivo";
  presupuesto: "sin" | "bajo" | "medio";
  interaccion: "autodidacta" | "tutor" | "comunidad";
}

/** Escenario del diplomado de 120 h para docentes de telesecundaria. */
export const CIDIKS_DEFAULT: Answers = {
  objetivo: "actualizar",
  publico: "docentes",
  horas: "5a10",
  conexion: "limitada",
  reconocimiento: "constancia",
  tamano: "mediano",
  presupuesto: "bajo",
  interaccion: "tutor",
};

export const QUESTIONS: { key: keyof Answers; label: string; options: { value: string; label: string }[] }[] = [
  { key: "objetivo", label: "¿Qué busca la oferta?", options: [
    { value: "actualizar", label: "Actualizar a profesionales en servicio" },
    { value: "certificar", label: "Certificar una competencia concreta" },
    { value: "comunidad", label: "Formar comunidad y abrir acceso gratuito" },
    { value: "formal", label: "Un programa formal (grado académico)" },
  ] },
  { key: "publico", label: "¿Para quién es?", options: [
    { value: "docentes", label: "Docentes de telesecundaria" },
    { value: "menores", label: "Estudiantes de telesecundaria (menores)" },
    { value: "emprendedores", label: "Emprendedores y negocios" },
    { value: "universitarios", label: "Estudiantes universitarios" },
  ] },
  { key: "horas", label: "¿Cuántas horas por semana puede dedicar cada participante?", options: [
    { value: "lt2", label: "Menos de 2" },
    { value: "2a5", label: "De 2 a 5" },
    { value: "5a10", label: "De 5 a 10" },
    { value: "gt10", label: "Más de 10" },
  ] },
  { key: "conexion", label: "¿Qué conexión tienen la mayoría?", options: [
    { value: "buena", label: "Buena (≈50 Mbps)" },
    { value: "limitada", label: "Limitada (≈5 Mbps, datos móviles)" },
    { value: "muy-limitada", label: "Muy limitada (≈0.5 Mbps)" },
    { value: "sin", label: "Sin conexión frecuente" },
  ] },
  { key: "reconocimiento", label: "¿Qué reconocimiento necesitan?", options: [
    { value: "ninguno", label: "Ninguno" },
    { value: "constancia", label: "Constancia con horas" },
    { value: "aval", label: "Aval de una institución" },
    { value: "oficial", label: "Validez oficial (RVOE)" },
  ] },
  { key: "tamano", label: "¿Cuántas personas por generación?", options: [
    { value: "chico", label: "Menos de 30" },
    { value: "mediano", label: "De 30 a 100" },
    { value: "masivo", label: "Cientos o miles" },
  ] },
  { key: "presupuesto", label: "¿Qué presupuesto hay?", options: [
    { value: "sin", label: "Ninguno" },
    { value: "bajo", label: "Bajo (cuota de recuperación)" },
    { value: "medio", label: "Medio (financiamiento o aliado)" },
  ] },
  { key: "interaccion", label: "¿Qué tipo de acompañamiento?", options: [
    { value: "autodidacta", label: "Autodidacta, con materiales" },
    { value: "tutor", label: "Con tutor que da seguimiento" },
    { value: "comunidad", label: "Comunidad de práctica entre pares" },
  ] },
];

export interface Decision {
  area: string;
  decision: string;
  why: string;
  topics: string[];
}

const HOURS_PER_WEEK: Record<Answers["horas"], number> = { lt2: 1.5, "2a5": 4, "5a10": 8, gt10: 12 };

export function recommend(a: Answers): Decision[] {
  const out: Decision[] = [];
  const hpw = HOURS_PER_WEEK[a.horas];
  const offline = a.conexion === "muy-limitada" || a.conexion === "sin";

  // 1. Tipo de oferta
  if (a.reconocimiento === "oficial" || a.objetivo === "formal") {
    out.push({ area: "Tipo de oferta", decision: "Programa formal (con RVOE) mediante una institución que lo otorgue", why: "Un grado académico necesita Reconocimiento de Validez Oficial de Estudios. CÍDIKS por sí sola no puede otorgarlo; tendría que diseñarse con una institución de educación superior.", topics: ["2.8", "2.7.2"] });
  } else if (a.objetivo === "comunidad" || (a.tamano === "masivo" && a.reconocimiento === "ninguno")) {
    out.push({ area: "Tipo de oferta", decision: "Curso abierto masivo (MOOC) o rutas de recursos educativos abiertos", why: "Para abrir acceso a muchas personas sin costo: inscripción libre, materiales con licencia abierta y evaluación automática (modelo de MéxicoX y de las rutas gratuitas de CÍDIKS Comunidad).", topics: ["1.11", "1.12", "1.1"] });
  } else if (hpw < 2) {
    out.push({ area: "Tipo de oferta", decision: "Taller corto (8–20 horas)", why: `Con ~${hpw} h por semana, un programa largo provocaría abandono; un taller atiende una necesidad puntual.`, topics: ["2.3", "1.2.1"] });
  } else if (hpw < 5) {
    out.push({ area: "Tipo de oferta", decision: "Curso (20–60 horas), con salida a diplomado por módulos", why: `Con ~${hpw} h por semana, 120 horas tomarían ${Math.round(120 / hpw)} semanas: mejor un curso o módulos acreditables por separado.`, topics: ["1.2.1", "4.1.1"] });
  } else {
    out.push({ area: "Tipo de oferta", decision: "Diplomado de 120 horas en módulos", why: `Con ~${hpw} h por semana, 120 horas caben en unas ${Math.round(120 / hpw)} semanas. Es el formato de actualización para profesionales en servicio: aprender a lo largo de la vida.`, topics: ["1.2.1", "4.1.1"] });
  }

  // 2. Modalidad
  if (offline) {
    out.push({ area: "Modalidad", decision: "Mixta, sin conexión primero: materiales descargables, sede local y entrega diferida", why: "Donde no hay señal, el impreso o el archivo descargable de la primera generación sigue siendo útil (las generaciones se traslapan). La sede local cumple el papel del CECAD.", topics: ["1.2.2", "1.3", "2.6"] });
  } else if (a.conexion === "limitada") {
    out.push({ area: "Modalidad", decision: "A distancia asíncrona, con sesiones síncronas o presenciales opcionales", why: "Con datos móviles conviene lo asíncrono (foros, WhatsApp, tareas) y videollamadas cortas programadas; es la tríada de Sangrà al servicio del modelo pedagógico.", topics: ["1.3", "1.2.2"] });
  } else {
    out.push({ area: "Modalidad", decision: "En línea, con sesiones síncronas quincenales", why: "Con buena conexión se aprovecha la telemática: interacción síncrona y asíncrona entre participantes.", topics: ["1.2.2", "1.4"] });
  }

  // 3. Plataforma
  if (offline) {
    out.push({ area: "Plataforma", decision: "Sitio ligero instalable (funciona sin conexión) + WhatsApp + paquetes descargables", why: "El criterio decisivo es funcionar sin red; un LMS pesado excluiría a quien más lo necesita.", topics: ["4.2", "1.9"] });
  } else if (a.tamano === "masivo") {
    out.push({ area: "Plataforma", decision: "Plataforma tipo MOOC (Open edX, como MéxicoX)", why: "Escala a miles de personas con evaluación automática y constancias.", topics: ["1.11", "4.2"] });
  } else if (a.presupuesto === "sin" && a.conexion === "buena") {
    out.push({ area: "Plataforma", decision: "Google Classroom", why: "Gratuito, sencillo y ligado a Drive y Forms; suficiente para grupos pequeños con buena conexión.", topics: ["4.2.7", "4.2"] });
  } else {
    out.push({ area: "Plataforma", decision: "Moodle (con su app para descargar contenidos)", why: "Libre (GPL), con glosario, wiki, base de datos y taller para evaluar entre pares; su app permite estudiar con conexión irregular. Requiere quien la administre.", topics: ["4.2.6", "4.2"] });
  }

  // 4. Tutoría
  if (a.interaccion === "autodidacta" || a.tamano === "masivo") {
    out.push({ area: "Tutoría", decision: "Materiales autoinstruccionales + tutoría reactiva + apoyo entre pares", why: "Con muchas personas o estudio independiente, el tutor responde dudas y modera; la comunidad sostiene la permanencia.", topics: ["1.1", "2.2", "3.4"] });
  } else if (a.interaccion === "comunidad") {
    out.push({ area: "Tutoría", decision: "Moderación de una comunidad de práctica + coevaluación", why: "Dominio, comunidad y práctica compartidos (Wenger); el tutor cuida la presencia social y docente.", topics: ["3.4", "2.1"] });
  } else {
    out.push({ area: "Tutoría", decision: "Asíncrona predominante + síncrona quincenal + proactiva (≈1 tutor por 25 participantes)", why: "Cubre los cuatro roles de Berge y ataca el reto principal: la deserción de adultos con carga laboral.", topics: ["2.1", "2.2", "2.3"] });
  }

  // 5. Evaluación
  const evalTopics = ["3.1", "3.2"];
  let evalDecision = "Autoevaluación con retroalimentación inmediata (cuestionarios interactivos)";
  if (a.reconocimiento === "constancia") evalDecision = "Rúbricas analíticas por producto, portafolio de evidencias y proyecto final";
  if (a.reconocimiento === "aval" || a.reconocimiento === "oficial") evalDecision = "Rúbricas y portafolio, instrumentos validados por expertos y evaluación de la calidad del programa (Kirkpatrick, CALED)";
  if (a.reconocimiento !== "ninguno") evalTopics.push("3.1.5");
  if (a.reconocimiento === "aval" || a.reconocimiento === "oficial") evalTopics.push("3.3");
  out.push({ area: "Evaluación", decision: evalDecision, why: "Diagnóstica, formativa y sumativa; auto, co y heteroevaluación. El tipo de reconocimiento define cuánta evidencia formal se necesita.", topics: evalTopics });

  // 6. Normativa
  const norms = ["Art. 3° constitucional", "LGE arts. 84–86 (TIC)", "derechos de autor y licencias abiertas (CPF art. 424 y ss.)", "protección de datos personales"];
  const normTopics = ["2.7.1", "2.7.2", "2.9"];
  if (a.publico === "menores") {
    norms.push("protección de menores en línea (CPF arts. 199 septies, 200–202) y consentimiento de madres, padres o tutores");
  }
  if (a.reconocimiento === "aval") {
    norms.push("convenio de educación continua con una institución (por ejemplo, el CECAD de la UABJO)");
    normTopics.push("2.6");
  }
  if (a.reconocimiento === "oficial" || a.objetivo === "formal") {
    norms.push("LGES 2021 y trámite de RVOE");
    normTopics.push("2.8");
  }
  out.push({ area: "Normativa a revisar", decision: norms.join(" · "), why: "La EaD creció más rápido que las leyes: el diseñador debe conocer el marco para proteger a participantes y contenidos.", topics: normTopics });

  // 7. Sostenibilidad
  const sustain =
    a.presupuesto === "sin"
      ? "Módulo abierto gratuito + alianzas y becas; piloto pequeño antes de crecer"
      : a.presupuesto === "bajo"
        ? "Cuota de recuperación + becas para zonas con más rezago; piloto del módulo 1"
        : "Financiamiento de un aliado institucional; tutores pagados y producción de materiales";
  out.push({ area: "Sostenibilidad", decision: sustain, why: "Separar el impacto educativo de la rentabilidad y medir ambos (permanencia, logro, costo por participante).", topics: ["1.8", "3.3"] });

  // 8. Riesgos
  const risks = ["La plataforma o la IA no garantizan aprendizaje por sí solas (mito)"];
  if (a.conexion !== "buena") risks.push("brecha digital: diseñar para el peor escenario de conexión");
  if (hpw < 5) risks.push("deserción por falta de tiempo: módulos cortos y seguimiento proactivo");
  out.push({ area: "Riesgos y mitos", decision: risks.join(" · "), why: "Anticipar los problemas más documentados de la EaD en México.", topics: ["1.6", "1.4", "1.9"] });

  return out;
}

export function proposalMarkdown(a: Answers, d: Decision[], labelOf: (k: keyof Answers, v: string) => string): string {
  return [
    "## Escenario",
    ...(Object.keys(a) as (keyof Answers)[]).map((k) => `- **${QUESTIONS.find((q) => q.key === k)?.label}** ${labelOf(k, a[k])}`),
    "",
    "## Decisiones",
    ...d.flatMap((x) => [`### ${x.area}`, `**${x.decision}**`, "", x.why, "", `Temas del examen: ${x.topics.join(", ")}`, ""]),
    "## Pendiente",
    "- [ ] Completar contenidos internos de cada módulo",
    "- [ ] Validar instrumentos con expertos",
    "- [ ] Definir sede, aliado institucional y costo",
  ].join("\n");
}
