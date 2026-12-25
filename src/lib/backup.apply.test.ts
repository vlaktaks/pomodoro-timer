import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ParsedBackup } from './backup';
import { DEFAULT_CHALLENGE, DEFAULT_SETTINGS } from '../types';

const { replaceFilesMock } = vi.hoisted(() => ({ replaceFilesMock: vi.fn() }));

vi.mock('./storage', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./storage')>();
  return { ...actual, replaceFiles: replaceFilesMock };
});

import { applyBackup } from './backup';
import { KEYS } from './storage';

let store: Record<string, string>;
let setItemCalls: number;
let failOnSetItem: number | null;

beforeEach(() => {
  store = {};
  setItemCalls = 0;
  failOnSetItem = null;
  replaceFilesMock.mockReset();
  replaceFilesMock.mockResolvedValue(undefined);
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => {
      setItemCalls += 1;
      if (failOnSetItem !== null && setItemCalls === failOnSetItem) {
        throw new Error('quota-exceeded');
      }
      store[key] = value;
    },
    removeItem: (key: string) => {
      delete store[key];
    },
  });
});

function backup(files: ParsedBackup['files']): ParsedBackup {
  return {
    settings: { ...DEFAULT_SETTINGS, accent: '#b7113c' },
    timer: { mode: 'focus', running: false, endsAt: null, remainingMs: 1500000, startedAt: null },
    tasks: [],
    history: {},
    challenge: { ...DEFAULT_CHALLENGE },
    focusTaskId: null,
    lang: 'nl',
    tracks: files ? [{ id: 'u1', name: 'a.mp3', type: 'audio/mpeg' }] : [],
    files,
  };
}

describe('applyBackup failure atomicity', () => {
  it('restores text keys and does not replace media when a localStorage write fails', async () => {
    const old: Record<string, string> = {
      [KEYS.settings]: '{"old":"settings"}',
      [KEYS.timer]: '{"old":"timer"}',
      [KEYS.tasks]: '{"old":"tasks"}',
      [KEYS.history]: '{"old":"history"}',
      [KEYS.challenge]: '{"old":"challenge"}',
      [KEYS.focusTask]: '{"old":"focus"}',
      [KEYS.lang]: '{"old":"lang"}',
      [KEYS.tracks]: '{"old":"tracks"}',
    };
    store = { ...old };
    failOnSetItem = 3; // fail while writing tasks (third key)

    await expect(applyBackup(backup({ u1: { type: 'audio/mpeg', data: 'AQID' } }))).rejects.toThrow(
      'quota-exceeded',
    );
    expect(store).toEqual(old);
    expect(replaceFilesMock).not.toHaveBeenCalled();
  });

  it('restores text keys and leaves media untouched when media replacement fails', async () => {
    const old: Record<string, string> = {
      [KEYS.settings]: '{"old":"settings"}',
      [KEYS.tasks]: '{"old":"tasks"}',
      [KEYS.tracks]: '{"old":"tracks"}',
    };
    store = { ...old };
    replaceFilesMock.mockRejectedValueOnce(new Error('media-failed'));

    await expect(applyBackup(backup({ u1: { type: 'audio/mpeg', data: 'AQID' } }))).rejects.toThrow(
      'media-failed',
    );
    expect(store).toEqual(old);
    expect(replaceFilesMock).toHaveBeenCalledTimes(1);
    const entries = replaceFilesMock.mock.calls[0][0] as [string, Blob][];
    expect(entries).toHaveLength(1);
    expect(entries[0][0]).toBe('u1');
    expect(entries[0][1].type).toBe('audio/mpeg');
    expect(entries[0][1].size).toBe(3);
  });

  it('persists text and media on success', async () => {
    store = { [KEYS.settings]: '{"old":"settings"}' };
    await applyBackup(backup({ u1: { type: 'audio/mpeg', data: 'AQID' } }));
    expect(replaceFilesMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(store[KEYS.settings]).accent).toBe('#b7113c');
    expect(JSON.parse(store[KEYS.lang])).toBe('nl');
    expect(JSON.parse(store[KEYS.tracks])).toEqual([{ id: 'u1', name: 'a.mp3', type: 'audio/mpeg' }]);
  });

  it('does not touch existing media for a legacy export without files', async () => {
    store = { [KEYS.tracks]: '{"old":"tracks"}' };
    await applyBackup(backup(null));
    expect(replaceFilesMock).not.toHaveBeenCalled();
    expect(JSON.parse(store[KEYS.tracks])).toEqual([]);
  });
});
