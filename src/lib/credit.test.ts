import { describe, expect, it } from 'vitest';
import { creditSession } from './credit';
import { emptyDay, type Task } from '../types';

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
});
