import type { QStat } from "./store";
import type { Question } from "./types";

export interface Mastery {
  ok: number;
  bad: number;
  pct: number;
  seen: number;
}

export function masteryBy(stats: Record<string, QStat>, questions: Question[], key: (q: Question) => string | number): Record<string, Mastery> {
  const out: Record<string, Mastery> = {};
  for (const q of questions) {
    const s = stats[q.id];
    const k = String(key(q));
    out[k] ??= { ok: 0, bad: 0, pct: 0, seen: 0 };
    if (s) {
      out[k].ok += s.ok;
      out[k].bad += s.bad;
      out[k].seen += 1;
    }
  }
  for (const m of Object.values(out)) m.pct = m.ok + m.bad ? Math.round((m.ok / (m.ok + m.bad)) * 100) : 0;
  return out;
}

/** Temas con más errores (mínimo 2 respuestas). */
export function weakTopics(stats: Record<string, QStat>, questions: Question[], n = 5) {
  const by = masteryBy(stats, questions, (q) => q.topic);
  return Object.entries(by)
    .filter(([, m]) => m.ok + m.bad >= 2)
    .sort((a, b) => a[1].pct - b[1].pct)
    .slice(0, n)
    .map(([topic, m]) => ({ topic, ...m }));
}
