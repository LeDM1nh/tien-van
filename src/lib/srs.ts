// Spaced repetition for the notebook, using FSRS (the scheduler Anki uses by default) through
// ts-fsrs (https://github.com/open-spaced-repetition/ts-fsrs, MIT). Cards are stored inside each
// vocabulary entry as plain numbers so they survive IndexedDB and JSON backups unchanged.
import { createEmptyCard, fsrs, Rating, type Card, type Grade } from 'ts-fsrs';

export type Grade4 = 1 | 2 | 3 | 4; // Again, Hard, Good, Easy

export interface SrsCard {
  due: number; // ms
  stability: number;
  difficulty: number;
  scheduledDays: number;
  learningSteps: number;
  reps: number;
  lapses: number;
  state: number; // ts-fsrs State: 0 new, 1 learning, 2 review, 3 relearning
  lastReview: number | null;
}

const scheduler = fsrs({ request_retention: 0.9, maximum_interval: 3650, enable_fuzz: true });

/** A word whose next review is at least this many days away counts as known. */
export const MATURE_DAYS = 21;

export const GRADE_LABEL: Record<Grade4, string> = { 1: 'Quên', 2: 'Khó', 3: 'Nhớ', 4: 'Dễ' };

function toCard(s: SrsCard | null | undefined, now: Date): Card {
  if (!s) return createEmptyCard(now);
  return {
    due: new Date(s.due),
    stability: s.stability,
    difficulty: s.difficulty,
    elapsed_days: 0,
    scheduled_days: s.scheduledDays,
    learning_steps: s.learningSteps,
    reps: s.reps,
    lapses: s.lapses,
    state: s.state,
    last_review: s.lastReview === null ? undefined : new Date(s.lastReview),
  };
}

function fromCard(c: Card): SrsCard {
  return {
    due: c.due.getTime(),
    stability: c.stability,
    difficulty: c.difficulty,
    scheduledDays: c.scheduled_days,
    learningSteps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state,
    lastReview: c.last_review ? c.last_review.getTime() : null,
  };
}

export function rate(s: SrsCard | null | undefined, grade: Grade4, now = Date.now()): SrsCard {
  return fromCard(scheduler.next(toCard(s, new Date(now)), new Date(now), grade as unknown as Grade).card);
}

/** When each answer would bring the word back, e.g. { 1: '1 phút', 3: '3 ngày' }. */
export function previewIntervals(s: SrsCard | null | undefined, now = Date.now()): Record<Grade4, string> {
  const rec = scheduler.repeat(toCard(s, new Date(now)), new Date(now));
  const out = {} as Record<Grade4, string>;
  for (const g of [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy] as const) out[g as Grade4] = intervalLabel(rec[g].card.due.getTime() - now);
  return out;
}

export function intervalLabel(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60000));
  if (min < 60) return `${min} phút`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} giờ`;
  const d = Math.round(h / 24);
  if (d < 31) return `${d} ngày`;
  const m = Math.round(d / 30);
  if (m < 12) return `${m} tháng`;
  return `${(d / 365).toFixed(1).replace('.0', '')} năm`;
}

export function isMature(s: SrsCard | null | undefined): boolean {
  return !!s && s.state === 2 && s.scheduledDays >= MATURE_DAYS;
}

export function isDue(s: SrsCard | null | undefined, now = Date.now()): boolean {
  return !!s && s.due <= now;
}
