import { beforeEach, describe, expect, it, vi } from 'vitest';
import { christmasActive } from './theme';
import { loadJSON, saveJSON } from './storage';

describe('christmasActive', () => {
  it('is active only when the feature is enabled and the theme toggle is on', () => {
    expect(christmasActive({ christmasEnabled: true, christmasTheme: true })).toBe(true);
    expect(christmasActive({ christmasEnabled: true, christmasTheme: false })).toBe(false);
    expect(christmasActive({ christmasEnabled: false, christmasTheme: true })).toBe(false);
    expect(christmasActive({ christmasEnabled: false, christmasTheme: false })).toBe(false);
  });
});

describe('christmas persistence', () => {
  beforeEach(() => {
    const store: Record<string, string> = {};
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store[key] ?? null,
      setItem: (key: string, value: string) => {
        store[key] = value;
      },
      removeItem: (key: string) => {
        delete store[key];
      },
    });
  });

  it('persists the christmas flags across a reload', () => {
    saveJSON('pomodoro.settings', { christmasEnabled: true, christmasTheme: true });
    const loaded = loadJSON<{ christmasEnabled: boolean; christmasTheme: boolean }>(
      'pomodoro.settings',
      { christmasEnabled: false, christmasTheme: false },
    );
    expect(loaded.christmasEnabled).toBe(true);
    expect(loaded.christmasTheme).toBe(true);
    expect(christmasActive(loaded)).toBe(true);
  });
});
