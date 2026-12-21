import { describe, expect, it } from 'vitest';
import {
  addDays,
  computeStreak,
  dayKey,
  durationMs,
  focusedSecondsForDays,
  formatClock,
  formatDuration,
  isFinished,
  nextMode,
  perDay,
  remainingMs,
} from './timer';
import type { DayRecord, TimerState } from '../types';
import { emptyDay } from '../types';

const durations = { focus: 25, short: 5, long: 15 };

function day(seconds: number): DayRecord {
  const d = emptyDay();
  d.focusedSeconds = seconds;
  return d;
}

describe('dayKey / addDays', () => {
  it('formats a local day key', () => {
    expect(dayKey(new Date(2026, 11, 21))).toBe('2026-12-21');
  });
  it('shifts across month boundaries', () => {
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('remainingMs', () => {
  it('runs down against the wall-clock deadline', () => {
    const state: TimerState = { mode: 'focus', running: true, endsAt: 100000, remainingMs: 0, startedAt: null };
    expect(remainingMs(state, 40000)).toBe(60000);
    expect(remainingMs(state, 95000)).toBe(5000);
  });
  it('never goes negative', () => {
    const state: TimerState = { mode: 'focus', running: true, endsAt: 1000, remainingMs: 0, startedAt: null };
    expect(remainingMs(state, 5000)).toBe(0);
  });
  it('paused timers keep their remaining value', () => {
    const state: TimerState = { mode: 'short', running: false, endsAt: null, remainingMs: 120000, startedAt: null };
    expect(remainingMs(state, 999999)).toBe(120000);
  });
});

describe('isFinished', () => {
  it('finishes exactly at the deadline', () => {
    const state: TimerState = { mode: 'focus', running: true, endsAt: 1000, remainingMs: 0, startedAt: null };
    expect(isFinished(state, 999)).toBe(false);
    expect(isFinished(state, 1000)).toBe(true);
  });
  it('paused timers are never finished', () => {
    const state: TimerState = { mode: 'focus', running: false, endsAt: 1, remainingMs: 0, startedAt: null };
    expect(isFinished(state, 5000)).toBe(false);
  });
});

describe('nextMode', () => {
  it('focus goes to a short break until the long-break count is reached', () => {
    expect(nextMode('focus', 1, 4)).toBe('short');
    expect(nextMode('focus', 3, 4)).toBe('short');
    expect(nextMode('focus', 4, 4)).toBe('long');
    expect(nextMode('focus', 8, 4)).toBe('long');
  });
  it('breaks go back to focus', () => {
    expect(nextMode('short', 4, 4)).toBe('focus');
    expect(nextMode('long', 8, 4)).toBe('focus');
  });
});

describe('computeStreak', () => {
  it('counts consecutive days ending today', () => {
    const history = { '2026-12-19': day(1500), '2026-12-20': day(1500), '2026-12-21': day(1500) };
    expect(computeStreak(history, '2026-12-21')).toEqual({ current: 3, best: 3 });
  });
  it('today without focus does not break an ongoing streak', () => {
    const history = { '2026-12-19': day(1500), '2026-12-20': day(1500) };
    expect(computeStreak(history, '2026-12-21')).toEqual({ current: 2, best: 2 });
  });
  it('best streak survives a gap', () => {
    const history = {
      '2026-12-01': day(1500),
      '2026-12-02': day(1500),
      '2026-12-03': day(1500),
      '2026-12-10': day(1500),
      '2026-12-11': day(1500),
    };
    expect(computeStreak(history, '2026-12-21')).toEqual({ current: 0, best: 3 });
  });
  it('zero-focus days do not count', () => {
    expect(computeStreak({ '2026-12-21': day(0) }, '2026-12-21')).toEqual({ current: 0, best: 0 });
  });
});

describe('rollup', () => {
  const today = '2026-12-21';
  const history = {
    '2026-12-19': day(600),
    '2026-12-20': day(1200),
    '2026-12-21': day(900),
    '2026-12-15': day(5000),
  };
  it('sums the last n days including today', () => {
    expect(focusedSecondsForDays(history, today, 1)).toBe(900);
    expect(focusedSecondsForDays(history, today, 3)).toBe(2700);
    expect(focusedSecondsForDays(history, today, 7)).toBe(7700);
  });
  it('perDay returns n entries, oldest first, today last', () => {
    const days = perDay(history, today, 3);
    expect(days.map((d) => d.key)).toEqual(['2026-12-19', '2026-12-20', '2026-12-21']);
    expect(days.map((d) => d.seconds)).toEqual([600, 1200, 900]);
  });
});

describe('formatting', () => {
  it('clock format', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(65000)).toBe('1:05');
    expect(formatClock(3700000)).toBe('1:01:40');
  });
  it('duration format', () => {
    expect(formatDuration(0)).toBe('0m');
    expect(formatDuration(1500)).toBe('25m');
    expect(formatDuration(3900)).toBe('1u 5m');
  });
  it('durationMs floors at 1 minute', () => {
    expect(durationMs('focus', durations)).toBe(1500000);
    expect(durationMs('short', { ...durations, short: 0 })).toBe(60000);
  });
});
