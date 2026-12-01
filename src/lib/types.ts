export type PersonId = "a" | "b";

export interface Person {
  id: PersonId;
  name: string;
}

/** Página de apuntes (estilo Notion). Las páginas base vienen del temario; las ediciones se guardan como override. */
export interface PageDoc {
  id: string;
  title: string;
  parent: string | null;
  /** Número del temario (p. ej. "1.4") o vacío para páginas propias. */
  code?: string;
  unit?: number;
  order?: number;
  /** Contenido en formato BlockNote (si fue editado). */
  blocks?: unknown[];
  /** Copia en Markdown (para búsqueda y generadores). */
  markdown: string;
  updatedAt?: number;
  updatedBy?: PersonId;
  deleted?: boolean;
  /** true si es una página creada por las usuarias (no del temario base). */
  custom?: boolean;
}

export type QType = "mcq" | "tf";

export interface Question {
  id: string;
  unit: number;
  topic: string; // código del tema, p. ej. "1.2"
  type: QType;
  prompt: string;
  options: string[];
  answer: number; // índice de la opción correcta
  explanation: string;
  source?: "base" | "ia" | "apuntes" | "manual";
  /** Etiquetas libres, p. ej. "cidiks" para las preguntas de aplicación del proyecto. */
  tags?: string[];
  /** "alta" = preguntas del modo profe exigente. */
  difficulty?: "alta";
  kind?: "literal" | "trampa" | "aplicacion";
}

export interface Flashcard {
  id: string;
  unit: number;
  topic: string;
  front: string;
  back: string;
  source?: "base" | "ia" | "apuntes" | "manual";
}

export type InfoTemplate = "timeline" | "compare" | "pillars" | "steps" | "grid";
export type InfoPalette = "jade" | "rosa" | "tinta" | "cempasuchil";

export interface InfoItem {
  title: string;
  text: string;
  tag: string;
  /** Solo para la plantilla de comparación. */
  left?: string;
  right?: string;
}

export interface Infographic {
  id: string;
  title: string;
  subtitle: string;
  template: InfoTemplate;
  palette: InfoPalette;
  unit?: number;
  items: InfoItem[];
  columns?: [string, string];
  footer?: string;
  source?: "base" | "ia" | "apuntes" | "manual";
  updatedBy?: PersonId;
  updatedAt?: number;
}

export interface Attempt {
  id: string;
  kind: "quiz" | "exam" | "duel";
  date: number;
  units: number[];
  total: number;
  correct: number;
  durationSec: number;
  wrongIds: string[];
  /** ids de las preguntas respondidas (para dominio por tema) */
  answered: { id: string; ok: boolean }[];
  duelId?: string;
}

/** Estado FSRS serializado de una tarjeta. */
export interface CardState {
  due: number;
  stability: number;
  difficulty: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: number;
  last_review?: number;
  /** Primera vez que se estudió (para el límite de nuevas por día). */
  first_review?: number;
}

export interface Progress {
  attempts: Attempt[];
  cards: Record<string, CardState>;
  read: Record<string, number>;
  days: string[]; // días con actividad (YYYY-MM-DD)
}

export interface Duel {
  id: string;
  createdBy: PersonId;
  createdAt: number;
  title: string;
  questionIds: string[];
  minutes: number;
  results: Partial<Record<PersonId, { correct: number; total: number; durationSec: number; date: number }>>;
}

export interface Meta {
  people: Record<PersonId, string>;
  examDate?: string; // YYYY-MM-DD
  examLabel?: string;
}

export type Collection = "pages" | "questions" | "cards" | "infographics" | "progress" | "meta" | "duels";

export type SyncState = "local" | "conectando" | "sincronizado" | "sin-conexion" | "error";
