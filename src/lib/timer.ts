import type { DayRecord, Mode, TimerState } from '../types';

/** Local YYYY-MM-DD key (not UTC, so day boundaries follow the user's clock). */
export function dayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Shift a day key by n days, staying in local time. */
export function addDays(key: string, delta: number): string {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + delta);
  return dayKey(date);
}

export function durationMs(mode: Mode, durations: Record<Mode, number>): number {
  return Math.max(1, durations[mode]) * 60_000;
}

/** Remaining ms derived from the wall-clock deadline, so ticks never drift. */
export function remainingMs(state: TimerState, now: number): number {
  if (state.running && state.endsAt !== null) return Math.max(0, state.endsAt - now);
  return Math.max(0, state.remainingMs);
}

export function isFinished(state: TimerState, now: number): boolean {
  return state.running && state.endsAt !== null && now >= state.endsAt;
}

/** Mode that follows a finished session. focusCount includes the session that just ended. */
export function nextMode(mode: Mode, focusCountToday: number, sessionsUntilLong: number): Mode {
  if (mode === 'focus') {
    return focusCountToday > 0 && focusCountToday % sessionsUntilLong === 0 ? 'long' : 'short';
  }
  return 'focus';
}

/** Days that count toward the streak: any day with focused time. */
export function focusDays(history: Record<string, DayRecord>): Set<string> {
  return new Set(Object.keys(history).filter((k) => history[k].focusedSeconds > 0));
}

export function computeStreak(
  history: Record<string, DayRecord>,
  today: string,
): { current: number; best: number } {
  const days = focusDays(history);
  let best = 0;
  let run = 0;
  const sorted = [...days].sort();
  for (let i = 0; i < sorted.length; i++) {
    if (i === 0 || addDays(sorted[i - 1], 1) !== sorted[i]) run = 1;
    else run += 1;
    best = Math.max(best, run);
  }
  // Today with no focus yet doesn't break the streak; count back from yesterday.
  let current = 0;
  let cursor = days.has(today) ? today : addDays(today, -1);
  while (days.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }
  return { current, best };
}

/** Total focused seconds over the last n days, including today. */
export function focusedSecondsForDays(
  history: Record<string, DayRecord>,
  today: string,
  n: number,
): number {
  let sum = 0;
  for (let i = 0; i < n; i++) sum += history[addDays(today, -i)]?.focusedSeconds ?? 0;
  return sum;
}

/** Per-day focused seconds for the last n days, oldest first, today last. */
export function perDay(
  history: Record<string, DayRecord>,
  today: string,
  n: number,
): { key: string; seconds: number }[] {
  const out: { key: string; seconds: number }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const key = addDays(today, -i);
    out.push({ key, seconds: history[key]?.focusedSeconds ?? 0 });
  }
  return out;
}

export function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${m}:${ss}`;
}

export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h}u ${m}m` : `${m}m`;
}
