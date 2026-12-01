// Datos tomados de la Secuencia Didáctica "Educación Abierta y a Distancia" (ICE-UABJO, 7° semestre, 2026-2027).

export const COURSE = {
  name: "Educación Abierta y a Distancia",
  short: "EAD",
  clave: "EDC-EAD-07",
  semestre: "VII",
  campo: "Currículo",
  caracter: "Electiva",
  creditos: 4.86,
  horas: "4 HC · 1 HTS",
  docente: "D.E. Gabriel Angeles Hernández",
  programa: "Licenciatura en Ciencias de la Educación · Plan 2013",
  exentar: "Para exentar el ordinario: promedio general de 8 y haber concluido un curso en la plataforma MéxicoX.",
};

export interface Unit {
  n: number;
  roman: string;
  title: string;
  short: string;
  problem: string;
  aprendizajes: string[];
  evidencias: string[];
  evaluacion: { label: string; pct: number }[];
  periodo: string;
}

export const UNITS: Unit[] = [
  {
    n: 1,
    roman: "I",
    title: "Historia de la educación abierta, educación a distancia y usos de la tecnología: una tríada para el progreso educativo",
    short: "Historia y fundamentos",
    problem:
      "¿Qué elementos y aspectos teóricos y metodológicos se deben considerar en la construcción de entornos digitales de aprendizaje como parte de una propuesta diseñada desde esta modalidad educativa?",
    aprendizajes: [
      "Conoce los elementos que intervienen en la construcción de entornos virtuales de aprendizaje.",
      "Conoce las teorías que fundamentan la educación abierta y a distancia.",
      "Identifica los paradigmas pedagógicos de la educación abierta y a distancia.",
      "Identifica el papel de las teorías del aprendizaje en la EaD.",
      "Explica cómo concebir y construir comunidades virtuales.",
    ],
    evidencias: [
      "Cuadro comparativo",
      "Tres mapas conceptuales",
      "Síntesis colaborativa",
      "Línea del tiempo colaborativa",
      "10 preguntas literales colaborativas",
      "Dos infografías",
      "Dos presentaciones en Genially",
      "Cuestionario en Google Forms (9 sep 2026)",
    ],
    evaluacion: [
      { label: "Asistencia", pct: 10 },
      { label: "Once productos de aprendizaje", pct: 80 },
      { label: "Formulario", pct: 10 },
    ],
    periodo: "25 ago – 11 sep 2026",
  },
  {
    n: 2,
    roman: "II",
    title: "El tutor, el estudiante y su nuevo rol frente a la ausencia de normatividad",
    short: "Tutor, estudiante y normatividad",
    problem: "¿Qué importancia tiene considerar la normatividad en el diseño de cursos en educación a distancia?",
    aprendizajes: [
      "Muestra disposición para trabajar en equipo de manera colaborativa en grupos multi e interdisciplinarios.",
      "Identifica los roles para desempeñarse como facilitador de contenidos en plataformas educativas.",
      "Motiva a directivos y coordinadores para implementar contenidos educativos a distancia.",
    ],
    evidencias: ["Tres actividades lúdicas en Educaplay", "Dos infografías", "Una presentación en Genially", "Constancia de un curso de MéxicoX (PDF)"],
    evaluacion: [
      { label: "Asistencia", pct: 10 },
      { label: "Productos de aprendizaje", pct: 60 },
      { label: "Curso MéxicoX", pct: 30 },
    ],
    periodo: "22 sep – 14 oct 2026",
  },
  {
    n: 3,
    roman: "III",
    title: "Evaluación y calidad en entornos de aprendizaje",
    short: "Evaluación y calidad",
    problem: "¿Qué aspectos formativos se deben considerar para evaluar contenidos de aprendizaje en educación abierta y a distancia?",
    aprendizajes: [
      "Diseña instrumentos de evaluación de aprendizajes para contenidos mixtos y en línea.",
      "Considera los modelos de diseño instruccional para diseñar instrumentos de evaluación.",
    ],
    evidencias: ["Diseño de cuatro instrumentos de evaluación (individual)"],
    evaluacion: [
      { label: "Asistencia", pct: 10 },
      { label: "Instrumentos de evaluación", pct: 40 },
    ],
    periodo: "21 oct – 11 nov 2026",
  },
  {
    n: 4,
    roman: "IV",
    title: "Diversificación e implementación educativa en línea",
    short: "Plataformas y AVA",
    problem: "¿Cómo decidir qué plataforma educativa es la más adecuada para albergar contenidos formativos?",
    aprendizajes: [
      "Explica las características técnicas y metodológicas de las plataformas educativas más populares.",
      "Diseña la interfaz educativa considerando las características de las plataformas.",
    ],
    evidencias: ["Exposición por equipo en Genially (URL en Classroom)"],
    evaluacion: [
      { label: "Asistencia", pct: 10 },
      { label: "Exposición", pct: 40 },
    ],
    periodo: "Hasta el 9 dic 2026",
  },
];

export interface KeyDate {
  date: string; // YYYY-MM-DD
  label: string;
  unit?: number;
}

export const KEY_DATES: KeyDate[] = [
  { date: "2026-08-25", label: "Inicio de la Unidad I", unit: 1 },
  { date: "2026-09-09", label: "Cuestionario de la Unidad I (Google Forms)", unit: 1 },
  { date: "2026-09-11", label: "Cierre de evidencias de la Unidad I", unit: 1 },
  { date: "2026-09-22", label: "Inicio de la Unidad II", unit: 2 },
  { date: "2026-09-25", label: "Constancia de MéxicoX (23:59 h)", unit: 2 },
  { date: "2026-10-14", label: "Cierre de productos de la Unidad II (23:59 h)", unit: 2 },
  { date: "2026-10-21", label: "Inicio de la Unidad III", unit: 3 },
  { date: "2026-11-11", label: "Entrega de los cuatro instrumentos de evaluación (23:59 h)", unit: 3 },
  { date: "2026-12-09", label: "Entrega de la exposición en Genially (23:59 h)", unit: 4 },
  // Calendario Escolar Semestral 2026-2027, Nivel Superior (Dirección de Servicios Escolares, UABJO)
  { date: "2026-11-30", label: "Semana de parciales UABJO (30 nov – 5 dic)" },
  { date: "2026-12-12", label: "Fin de curso (calendario UABJO)" },
  { date: "2026-12-18", label: "Vacaciones (18 dic – 3 ene)" },
  { date: "2027-01-05", label: "Inicio de ordinarios (5 – 16 ene; el día exacto lo fija el facilitador)" },
  { date: "2027-01-16", label: "Fin de ordinarios" },
  { date: "2027-01-18", label: "Extraordinarios (18 – 23 ene)" },
];

/** Objetivo del plan de estudio mientras no se registre la fecha exacta del examen. */
export const DEFAULT_EXAM = { date: "2027-01-05", label: "Inicio de ordinarios" };

export const CALENDAR_SOURCE = {
  label: "Calendario Escolar Semestral 2026-2027, Nivel Superior (UABJO)",
  url: "https://www.uabjo.mx/calendario-semestral-2026-2027-nivel-superior",
};

export const RESOURCES = [
  { label: "Conferencia del Dr. Lorenzo García Aretio (Cátedra UNESCO de EaD, 2012)", url: "https://youtu.be/VDCs7QXii2s" },
  { label: "MéxicoX / Aprende (cursos en línea de la SEP)", url: "https://mexicox.gob.mx" },
  { label: "Google Classroom", url: "https://classroom.google.com" },
  { label: "Calendario Escolar Semestral 2026-2027, Nivel Superior (UABJO)", url: "https://www.uabjo.mx/calendario-semestral-2026-2027-nivel-superior" },
];

export const FILMS = [
  "Película: La red social",
  "Película: Piratas de Silicon Valley",
  "Documental: Discutamos México. Educación superior",
  "Documental: El afán educativo (SNTE)",
  "Clip: El virus de la actitud; los diez principios de la E-D",
];

export const SOURCES = [
  "Almera Casas, J. J. La educación a distancia soportada en nuevas tecnologías: un modelo generador de mitos. Revista Iberoamericana de Educación.",
  "García Aretio, L. Historia de la educación a distancia. UNED.",
  "Modelo Académico del Sistema de Enseñanza Abierta. COBAO, Oaxaca, 2002.",
  "Sánchez Soler, M. D. (1998). Encuentro internacional de educación a distancia.",
  "Carnoy, M. (2004). Las TIC en la enseñanza: posibilidades y retos. UOC.",
  "Lupion Torres, P. y Rama, C. (coords.) (2010). La educación superior a distancia en América Latina y el Caribe. Unisul.",
  "Roquet García, G. Pilares de la educación abierta y a distancia. UNAM.",
  "Sangrà Morer, A. (2002). Educación a distancia, educación presencial y usos de la tecnología: una tríada para el progreso educativo. Edutec, 15.",
  "Salinas, J. (2004). Innovación docente y uso de las TIC en la enseñanza universitaria. RUSC, 1(1).",
  "Torres Nabel, L. C. (2007). La educación a distancia en México: ¿quién y cómo la hace? Apertura, UdeG.",
  "Tovar, D. M., López, A. y Ramírez, M. S. (2014). Estrategias de comunicación para potenciar el uso de REA a través de repositorios y metaconectores. Innovar, 24(52), 67-78.",
];

export function unitName(n: number) {
  const u = UNITS.find((x) => x.n === n);
  return u ? `Unidad ${u.roman}` : "General";
}
