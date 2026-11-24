// Generadores sin IA: crean tarjetas, preguntas, infografías y exámenes a partir de los apuntes y del banco.
import type { Flashcard, InfoItem, Infographic, InfoTemplate, PageDoc, Question } from "./types";
import { hashString, plain, rng, shuffle, uid } from "./util";

export interface Definition {
  term: string;
  def: string;
  page: PageDoc;
}

const DEF_LINE = /^\s*(?:[-*]|\d+\.)?\s*\*\*([^*]{2,80})\*\*\s*[:—–-]\s*(.{12,})$/;

/** Busca líneas con la forma "**Término**: definición" (o con guion largo). */
export function extractDefinitions(page: PageDoc): Definition[] {
  const out: Definition[] = [];
  for (const line of page.markdown.split("\n")) {
    const m = line.match(DEF_LINE);
    if (m) {
      const term = plain(m[1]).replace(/[.:]$/, "");
      const def = plain(m[2]);
      if (!/^\d{3,4}$/.test(term)) out.push({ term, def, page });
    }
  }
  return out;
}

export function cardsFromPage(page: PageDoc): Flashcard[] {
  return extractDefinitions(page).map((d) => ({
    id: `ap-${page.id}-${hashString(d.term).toString(36)}`,
    unit: page.unit ?? 0,
    topic: page.code ?? "",
    front: d.term,
    back: d.def,
    source: "apuntes" as const,
  }));
}

/** Preguntas de "¿qué concepto corresponde?" usando como distractores otros términos de la misma unidad. */
export function questionsFromPages(pages: PageDoc[], onlyPageIds?: string[]): Question[] {
  const defs = pages.flatMap(extractDefinitions);
  const targets = onlyPageIds ? defs.filter((d) => onlyPageIds.includes(d.page.id)) : defs;
  const out: Question[] = [];
  for (const d of targets) {
    const sameUnit = defs.filter((x) => x.term !== d.term && x.page.unit === d.page.unit);
    const pool = sameUnit.length >= 3 ? sameUnit : defs.filter((x) => x.term !== d.term);
    if (pool.length < 3) continue;
    const r = rng(hashString(d.term));
    const distract = shuffle([...new Set(pool.map((p) => p.term))], r).slice(0, 3);
    const options = shuffle([d.term, ...distract], r);
    const shortDef = d.def.length > 220 ? d.def.slice(0, 217) + "…" : d.def;
    out.push({
      id: `aq-${d.page.id}-${hashString(d.term).toString(36)}`,
      unit: d.page.unit ?? 0,
      topic: d.page.code ?? "",
      type: "mcq",
      prompt: `¿A qué concepto corresponde esta descripción?\n«${shortDef}»`,
      options,
      answer: options.indexOf(d.term),
      explanation: `${d.term}: ${d.def}`,
      source: "apuntes",
    });
  }
  return out;
}

/* ---------- Infografía a partir de una página ---------- */

function firstWords(s: string, n: number) {
  const w = s.split(/\s+/);
  return w.length > n ? w.slice(0, n).join(" ") + "…" : s;
}

function splitTitle(text: string): { title: string; rest: string } {
  const m = text.match(/^([^:.,;]{3,60})[:.,;]\s*(.*)$/);
  if (m) return { title: m[1].trim(), rest: m[2].trim() };
  return { title: firstWords(text, 5), rest: text };
}

export function infographicFromPage(page: PageDoc): Infographic {
  const lines = page.markdown.split("\n");
  const base = {
    id: uid("inf-"),
    title: page.title,
    subtitle: page.code ? `Tema ${page.code}` : "Desde nuestros apuntes",
    palette: (["jade", "rosa", "tinta", "cempasuchil"] as const)[(page.unit ?? 0) % 4],
    unit: page.unit,
    source: "apuntes" as const,
  };

  // 1) Tabla de 3 columnas → comparación
  const tableRows = lines.filter((l) => /^\|.*\|$/.test(l.trim()) && !/^\|\s*-/.test(l.trim()));
  if (tableRows.length >= 3) {
    const cells = tableRows.map((r) => r.split("|").slice(1, -1).map((c) => plain(c)));
    if (cells[0].length === 3) {
      const [, l, r] = cells[0];
      const items: InfoItem[] = cells.slice(1, 8).map((c) => ({ title: c[0], text: "", tag: "", left: c[1], right: c[2] }));
      return { ...base, template: "compare", columns: [l, r], items };
    }
  }

  // 2) Viñetas que empiezan con un año → línea del tiempo
  const yearItems = lines
    .map((l) => l.match(/^\s*[-*]\s*\*\*(\d{4}(?:[–-]\d{4})?)\*\*\s*[:—–-]\s*(.+)$/))
    .filter(Boolean) as RegExpMatchArray[];
  if (yearItems.length >= 3) {
    const items = yearItems.slice(0, 8).map((m) => {
      const { title, rest } = splitTitle(plain(m[2]));
      return { tag: m[1], title, text: rest };
    });
    return { ...base, template: "timeline", items };
  }

  // 3) Lista numerada → pasos
  const numbered = lines.map((l) => l.match(/^\s*\d+\.\s+(.+)$/)).filter(Boolean) as RegExpMatchArray[];
  if (numbered.length >= 3) {
    const items = numbered.slice(0, 6).map((m, i) => {
      const t = plain(m[1]);
      const d = t.match(/^(.{2,60}?)\s*:\s*(.+)$/);
      return d ? { title: d[1], text: d[2], tag: String(i + 1) } : { ...splitTitle(t), text: splitTitle(t).rest, tag: String(i + 1) };
    });
    const template: InfoTemplate = items.length <= 6 ? "steps" : "grid";
    return { ...base, template, items };
  }

  // 4) Definiciones → tarjetas de conceptos
  const defs = extractDefinitions(page);
  if (defs.length >= 2) {
    const items = defs.slice(0, 6).map((d, i) => ({ title: d.term, text: firstWords(d.def, 22), tag: String(i + 1) }));
    return { ...base, template: "grid", items };
  }

  // 5) Secciones (##) → pilares
  const sections: InfoItem[] = [];
  let current: InfoItem | null = null;
  for (const l of lines) {
    const h = l.match(/^#{2,3}\s+(.+)$/);
    if (h) {
      current = { title: plain(h[1]), text: "", tag: "" };
      sections.push(current);
    } else if (current && !current.text && plain(l)) {
      current.text = firstWords(plain(l), 18);
    }
  }
  return { ...base, template: sections.length <= 5 ? "pillars" : "grid", items: sections.slice(0, 6) };
}

/* ---------- Armado de exámenes ---------- */

/** Selecciona preguntas repartidas proporcionalmente entre las unidades elegidas. Con semilla = reproducible. */
export function assembleExam(bank: Question[], units: number[], count: number, seed: number): Question[] {
  const r = rng(seed);
  const pool = bank.filter((q) => units.includes(q.unit));
  const byUnit = units.map((u) => shuffle(pool.filter((q) => q.unit === u), r));
  const picked: Question[] = [];
  let i = 0;
  while (picked.length < count && byUnit.some((l) => l.length)) {
    const list = byUnit[i % byUnit.length];
    const q = list.shift();
    if (q) picked.push(q);
    i++;
  }
  return shuffle(picked, r);
}

/** Prioriza preguntas falladas y no vistas (para "repaso inteligente"). */
export function weightedPick(bank: Question[], count: number, stats: Record<string, { ok: number; bad: number }>): Question[] {
  const scored = bank.map((q) => {
    const s = stats[q.id];
    const seen = s ? s.ok + s.bad : 0;
    const err = s ? s.bad / Math.max(1, seen) : 0;
    const w = (seen === 0 ? 1.2 : 0.3) + err * 2 + Math.random() * 0.6;
    return { q, w };
  });
  return scored
    .sort((a, b) => b.w - a.w)
    .slice(0, count)
    .map((x) => x.q);
}
