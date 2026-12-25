import { describe, expect, it } from 'vitest';
import { claimSession, creditSession } from './credit';
import { emptyDay, type DayRecord, type Task, type TimerState } from '../types';

const task = (id: string, focusedSeconds: number): Task => ({
  id,
  title: id,
  priority: 'normaal',
  due: null,
  subtasks: [],
  labels: [],
  status: 'todo',
  focusedSeconds,
});

describe('creditSession', () => {
  it('credits to the given day, not today (midnight session)', () => {
    const history = { '2026-12-20': emptyDay() };
    const { history: next } = creditSession(history, [], 'focus', 1500, null, '2026-12-20');
    expect(next['2026-12-20'].focusedSeconds).toBe(1500);
    expect(next['2026-12-21']).toBeUndefined();
  });

  it('adds focus seconds to the focused task', () => {
    const { tasks: next } = creditSession({}, [task('a', 60)], 'focus', 1500, 'a', '2026-12-20');
    expect(next[0].focusedSeconds).toBe(1560);
  });

  it('counts the session but adds no focus seconds for breaks', () => {
    const { history: next } = creditSession({}, [], 'short', 300, null, '2026-12-20');
    expect(next['2026-12-20'].focusedSeconds).toBe(0);
    expect(next['2026-12-20'].sessions).toBe(1);
    expect(next['2026-12-20'].counts.short).toBe(1);
  });

  it('does not add break time to the focused task', () => {
    const { tasks: next } = creditSession({}, [task('a', 60)], 'short', 300, 'a', '2026-12-20');
    expect(next[0].focusedSeconds).toBe(60);
  });
});

describe('claimSession', () => {
  const expired: TimerState = {
    mode: 'focus',
    running: true,
    endsAt: 1000,
    remainingMs: 0,
    startedAt: 0,
  };

  it('credits one expired deadline at most once across boot and tick calls', () => {
    const seen = { current: null as string | null };
    let credits = 0;
    let history: Record<string, DayRecord> = {};
    let tasks = [task('a', 60)];
    const processFinished = () => {
      if (!claimSession(seen, expired)) return 0;
      credits += 1;
      const result = creditSession(history, tasks, expired.mode, 1500, 'a', '2026-12-20');
      history = result.history;
      tasks = result.tasks;
      return 1;
    };
    expect(processFinished()).toBe(1); // boot
    expect(processFinished()).toBe(0); // first tick with the same deadline
    expect(credits).toBe(1);
    expect(history['2026-12-20'].focusedSeconds).toBe(1500);
    expect(tasks[0].focusedSeconds).toBe(1560);

    const nextSession: TimerState = { ...expired, endsAt: 2000, startedAt: 1500 };
    expect(claimSession(seen, nextSession)).toBe(true);
  });
});
