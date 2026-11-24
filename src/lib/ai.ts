// Generación con IA (opcional).
//  - Dentro de un Artifact de Claude: usa la capacidad `sample` (cuenta de Claude de quien la usa, sin clave).
//  - En la versión web (GitHub Pages): usa la API de Claude con una clave propia que se guarda SOLO en este navegador.
import type { Flashcard, Infographic, InfoTemplate, Question } from "./types";
import { getCapability, inClaudeViewer, lsGet, lsSet } from "./backends";
import { uid } from "./util";

export const IS_ARTIFACT_BUILD = import.meta.env.MODE === "artifact";
const KEY_STORAGE = "ead:anthropic-key";
const MODEL = "claude-opus-5-5";

export type Provider = "claude-artifact" | "api-key" | null;

type SampleFn = {
  json: <T>(input: string, opts?: { modelTier?: "quick" | "default" | "complex"; signal?: AbortSignal }) => Promise<T>;
};

export function getApiKey(): string {
  return lsGet<string>(KEY_STORAGE, "");
}
export function setApiKey(key: string) {
  lsSet(KEY_STORAGE, key.trim());
}

export async function detectProvider(): Promise<Provider> {
  if (inClaudeViewer()) {
    const s = await getCapability<SampleFn>("sample");
    if (s) return "claude-artifact";
  }
  if (!IS_ARTIFACT_BUILD && getApiKey()) return "api-key";
  return null;
}

export type GenKind = "questions" | "cards" | "infographic";

export interface GenRequest {
  kind: GenKind;
  text: string;
  topicLabel: string;
  unit: number;
  topic: string;
  count: number;
  difficulty: "básica" | "media" | "alta";
}

const CONTEXT =
  "Eres asistente de estudio de dos estudiantes de 7° semestre de la Licenciatura en Ciencias de la Educación (ICE-UABJO, Oaxaca, México) que preparan el examen de la unidad formativa «Educación Abierta y a Distancia». Escribe en español de México, claro y preciso. Usa SOLO la información del material proporcionado; si algo no está en el material, no lo inventes.";

function instructions(r: GenRequest): string {
  if (r.kind === "questions")
    return `Crea ${r.count} preguntas de examen de dificultad ${r.difficulty} sobre «${r.topicLabel}». Mezcla opción múltiple (4 opciones, una sola correcta, distractores plausibles) y algunas de verdadero/falso (opciones exactamente ["Verdadero","Falso"]). Varía la posición de la respuesta correcta. "answer" es el índice (desde 0) de la opción correcta. "explanation" explica en 1-2 oraciones por qué es correcta.`;
  if (r.kind === "cards")
    return `Crea ${r.count} tarjetas de memoria (flashcards) sobre «${r.topicLabel}». "front": una pregunta o concepto breve. "back": respuesta concisa (máximo 45 palabras) con los datos clave (autores, fechas, definiciones).`;
  return `Diseña el contenido de UNA infografía sobre «${r.topicLabel}». Elige "template" entre: "timeline" (si hay fechas en orden), "compare" (si hay dos cosas que contrastar; llena "columns" con los dos nombres y en cada item "left" y "right"), "steps" (proceso o secuencia), "pillars" (3-5 componentes de un sistema), "grid" (conceptos). Entre 3 y 8 items. "title" de cada item: máximo 5 palabras. "text": máximo 18 palabras. "tag": año, número o etiqueta corta (puede ir vacío). Si no usas "compare", deja "columns" como ["",""] y "left"/"right" vacíos.`;
}

const SCHEMAS: Record<GenKind, Record<string, unknown>> = {
  questions: {
    type: "object",
    additionalProperties: false,
    required: ["questions"],
    properties: {
      questions: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["type", "prompt", "options", "answer", "explanation"],
          properties: {
            type: { type: "string", enum: ["mcq", "tf"] },
            prompt: { type: "string" },
            options: { type: "array", items: { type: "string" } },
            answer: { type: "integer" },
            explanation: { type: "string" },
          },
        },
      },
    },
  },
  cards: {
    type: "object",
    additionalProperties: false,
    required: ["cards"],
    properties: {
      cards: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["front", "back"],
          properties: { front: { type: "string" }, back: { type: "string" } },
        },
      },
    },
  },
  infographic: {
    type: "object",
    additionalProperties: false,
    required: ["title", "subtitle", "template", "columns", "items"],
    properties: {
      title: { type: "string" },
      subtitle: { type: "string" },
      template: { type: "string", enum: ["timeline", "compare", "steps", "pillars", "grid"] },
      columns: { type: "array", items: { type: "string" } },
      items: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["title", "text", "tag", "left", "right"],
          properties: {
            title: { type: "string" },
            text: { type: "string" },
            tag: { type: "string" },
            left: { type: "string" },
            right: { type: "string" },
          },
        },
      },
    },
  },
};

const FORMAT_HINT: Record<GenKind, string> = {
  questions: '{"questions":[{"type":"mcq","prompt":"…","options":["…","…","…","…"],"answer":2,"explanation":"…"}]}',
  cards: '{"cards":[{"front":"…","back":"…"}]}',
  infographic:
    '{"title":"…","subtitle":"…","template":"timeline","columns":["",""],"items":[{"title":"…","text":"…","tag":"1969","left":"","right":""}]}',
};

export class AiError extends Error {}

async function callArtifact(r: GenRequest, signal?: AbortSignal): Promise<unknown> {
  const sample = await getCapability<SampleFn>("sample");
  if (!sample) throw new AiError("La IA de Claude no está disponible en esta vista.");
  const prompt = `${CONTEXT}\n\n${instructions(r)}\n\nResponde solo con un objeto JSON con esta forma:\n${FORMAT_HINT[r.kind]}\n\nMATERIAL DE ESTUDIO:\n"""\n${r.text}\n"""`;
  try {
    return await sample.json(prompt, { modelTier: "default", signal });
  } catch (e) {
    const code = (e as { code?: string })?.code;
    if (code === "not_granted") throw new AiError("No se dio permiso para usar Claude en esta página.");
    if (code === "rate_limited") throw new AiError("Se alcanzó el límite de uso por ahora. Intenta en unos minutos.");
    if (code === "cancelled") throw new AiError("Generación cancelada.");
    if (code === "invalid_json") throw new AiError("La respuesta no llegó en el formato esperado. Intenta de nuevo o pide menos elementos.");
    throw new AiError((e as { message?: string })?.message ?? "No se pudo generar.");
  }
}

async function callApi(r: GenRequest, signal?: AbortSignal): Promise<unknown> {
  if (IS_ARTIFACT_BUILD) throw new AiError("Sin proveedor de IA.");
  const apiKey = getApiKey();
  if (!apiKey) throw new AiError("Agrega tu clave de la API de Claude en Ajustes.");
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  try {
    const response = await client.beta.messages.create(
      {
        model: MODEL,
        max_tokens: 16000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: CONTEXT,
        output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMAS[r.kind] } },
        messages: [{ role: "user", content: `${instructions(r)}\n\nMATERIAL DE ESTUDIO:\n"""\n${r.text}\n"""` }],
      },
      { signal },
    );
    if (response.stop_reason === "refusal") throw new AiError("Claude no pudo generar este contenido. Prueba con otro tema.");
    if (response.stop_reason === "max_tokens") throw new AiError("La respuesta se cortó. Pide menos elementos.");
    const text = response.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    return JSON.parse(text);
  } catch (e) {
    if (e instanceof AiError) throw e;
    if (e instanceof Anthropic.AuthenticationError) throw new AiError("La clave de la API no es válida.");
    if (e instanceof Anthropic.RateLimitError) throw new AiError("Límite de uso de la API alcanzado. Intenta más tarde.");
    if (e instanceof Anthropic.BadRequestError) throw new AiError(`Solicitud rechazada: ${e.message}`);
    if (e instanceof Anthropic.APIError) throw new AiError(`Error de la API (${e.status ?? "red"}): ${e.message}`);
    if (e instanceof SyntaxError) throw new AiError("La respuesta no se pudo leer como JSON.");
    throw new AiError(e instanceof Error ? e.message : "No se pudo generar.");
  }
}

export async function generate(r: GenRequest, provider: Provider, signal?: AbortSignal) {
  const raw = (provider === "claude-artifact" ? await callArtifact(r, signal) : await callApi(r, signal)) as Record<string, unknown>;
  return normalize(r, raw);
}

/* Valida y normaliza lo que regresa el modelo antes de guardarlo. */
function normalize(r: GenRequest, raw: Record<string, unknown>): { questions?: Question[]; cards?: Flashcard[]; infographic?: Infographic } {
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  if (r.kind === "questions") {
    const list = Array.isArray(raw?.questions) ? raw.questions : [];
    const questions: Question[] = [];
    for (const q of list as Record<string, unknown>[]) {
      const options = Array.isArray(q.options) ? (q.options as unknown[]).map(str).filter(Boolean) : [];
      const answer = Number(q.answer);
      if (!str(q.prompt) || options.length < 2 || !Number.isInteger(answer) || answer < 0 || answer >= options.length) continue;
      questions.push({
        id: uid("qa-"),
        unit: r.unit,
        topic: r.topic,
        type: q.type === "tf" ? "tf" : "mcq",
        prompt: str(q.prompt),
        options,
        answer,
        explanation: str(q.explanation),
        source: "ia",
      });
    }
    if (!questions.length) throw new AiError("No llegaron preguntas válidas. Intenta de nuevo.");
    return { questions };
  }
  if (r.kind === "cards") {
    const list = Array.isArray(raw?.cards) ? raw.cards : [];
    const cards = (list as Record<string, unknown>[])
      .filter((c) => str(c.front) && str(c.back))
      .map((c) => ({ id: uid("ca-"), unit: r.unit, topic: r.topic, front: str(c.front), back: str(c.back), source: "ia" as const }));
    if (!cards.length) throw new AiError("No llegaron tarjetas válidas. Intenta de nuevo.");
    return { cards };
  }
  const templates: InfoTemplate[] = ["timeline", "compare", "steps", "pillars", "grid"];
  const template = templates.includes(raw?.template as InfoTemplate) ? (raw.template as InfoTemplate) : "grid";
  const items = (Array.isArray(raw?.items) ? raw.items : [])
    .slice(0, 8)
    .map((it: Record<string, unknown>) => ({ title: str(it.title), text: str(it.text), tag: str(it.tag), left: str(it.left), right: str(it.right) }))
    .filter((it: { title: string }) => it.title);
  if (!items.length) throw new AiError("La infografía llegó vacía. Intenta de nuevo.");
  const cols = Array.isArray(raw?.columns) ? (raw.columns as unknown[]).map(str) : [];
  return {
    infographic: {
      id: uid("inf-"),
      title: str(raw.title) || r.topicLabel,
      subtitle: str(raw.subtitle),
      template,
      palette: "jade",
      unit: r.unit,
      items,
      columns: template === "compare" ? [cols[0] || "A", cols[1] || "B"] : undefined,
      source: "ia",
    },
  };
}
