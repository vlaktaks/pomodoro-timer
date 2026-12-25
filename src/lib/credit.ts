import type { DayRecord, Mode, Task, TimerState } from '../types';
import { emptyDay } from '../types';

/**
 * Remember which finished session was already credited so boot, tick and
 * resume paths cannot credit the same deadline twice.
 */
export function claimSession(seen: { current: string | null }, state: TimerState): boolean {
  const key = `${state.mode}:${state.startedAt ?? ''}:${state.endsAt ?? ''}`;
  if (seen.current === key) return false;
  seen.current = key;
  return true;
}

/**
 * Credit a finished session to a specific day. The day is passed in (the day the
 * session started, not the day it finished) so a session that crosses midnight
 * lands on the correct day. Pure, so the risky write path is testable.
 */
export function creditSession(
  history: Record<string, DayRecord>,
  tasks: Task[],
  mode: Mode,
  seconds: number,
  taskId: string | null,
  day: string,
): { history: Record<string, DayRecord>; tasks: Task[] } {
  const cur = history[day] ?? emptyDay();
  const nextHistory: Record<string, DayRecord> = {
    ...history,
    [day]: {
      ...cur,
      focusedSeconds: cur.focusedSeconds + (mode === 'focus' ? seconds : 0),
      sessions: cur.sessions + 1,
      counts: { ...cur.counts, [mode]: cur.counts[mode] + 1 },
    },
  };
  const nextTasks =
    mode === 'focus' && taskId
      ? tasks.map((t) => (t.id === taskId ? { ...t, focusedSeconds: t.focusedSeconds + seconds } : t))
      : tasks;
  return { history: nextHistory, tasks: nextTasks };
}
