// Repetición espaciada con FSRS (el algoritmo que usan Anki y RemNote), vía ts-fsrs.
import { createEmptyCard, fsrs, generatorParameters, Rating, type Card, type Grade } from "ts-fsrs";
import type { CardState } from "./types";

const scheduler = fsrs(generatorParameters({ enable_fuzz: true, request_retention: 0.9 }));

export const RATINGS: { grade: Grade; label: string; key: string }[] = [
  { grade: Rating.Again, label: "Otra vez", key: "1" },
  { grade: Rating.Hard, label: "Difícil", key: "2" },
  { grade: Rating.Good, label: "Bien", key: "3" },
  { grade: Rating.Easy, label: "Fácil", key: "4" },
];

function toCard(s?: CardState): Card {
  if (!s) return createEmptyCard(new Date());
  return {
    due: new Date(s.due),
    stability: s.stability,
    difficulty: s.difficulty,
    scheduled_days: s.scheduled_days,
    learning_steps: s.learning_steps,
    reps: s.reps,
    lapses: s.lapses,
    state: s.state,
    last_review: s.last_review ? new Date(s.last_review) : undefined,
  } as Card;
}

function fromCard(c: Card): CardState {
  return {
    due: c.due.getTime(),
    stability: Math.round(c.stability * 1000) / 1000,
    difficulty: Math.round(c.difficulty * 1000) / 1000,
    scheduled_days: c.scheduled_days,
    learning_steps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state,
    last_review: c.last_review ? c.last_review.getTime() : undefined,
  };
}

export function review(state: CardState | undefined, grade: Grade, now = new Date()): CardState {
  const next = fromCard(scheduler.next(toCard(state), now, grade).card);
  const first = state ? state.first_review : now.getTime();
  return first ? { ...next, first_review: first } : next;
}

/** Texto del próximo intervalo para cada botón ("10 min", "3 d"). */
export function previewIntervals(state: CardState | undefined, now = new Date()): Record<number, string> {
  const preview = scheduler.repeat(toCard(state), now);
  const out: Record<number, string> = {};
  for (const r of RATINGS) {
    const due = preview[r.grade].card.due.getTime();
    out[r.grade] = humanInterval(due - now.getTime());
  }
  return out;
}

export function humanInterval(ms: number) {
  const min = Math.max(1, Math.round(ms / 60000));
  if (min < 60) return `${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h`;
  const d = Math.round(h / 24);
  if (d < 31) return `${d} d`;
  const mo = Math.round(d / 30);
  return `${mo} mes${mo > 1 ? "es" : ""}`;
}

/** Nuevas por día (como Anki): evita que el primer día aparezcan todas. */
export const NEW_PER_DAY = 20;
export function dueToday<T extends { id: string }>(cards: T[], state: Record<string, CardState>, now = Date.now()) {
  const reviews = cards.filter((c) => state[c.id] && state[c.id].reps > 0 && state[c.id].due <= now);
  const fresh = cards.filter((c) => !state[c.id] || state[c.id].reps === 0);
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const introducedToday = Object.values(state).filter((s) => (s.first_review ?? (s.reps === 1 ? s.last_review : 0) ?? 0) >= startOfDay.getTime()).length;
  const newAllowed = Math.max(0, NEW_PER_DAY - introducedToday);
  return { reviews, fresh, newAllowed, total: reviews.length + Math.min(newAllowed, fresh.length) };
}
export const isDue = (s?: CardState, now = Date.now()) => !s || s.due <= now;
export const isNew = (s?: CardState) => !s || s.reps === 0;
/** "Dominada": estabilidad de al menos 21 días. */
export const isMastered = (s?: CardState) => !!s && s.stability >= 21;
