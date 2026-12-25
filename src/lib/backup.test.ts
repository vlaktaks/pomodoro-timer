import { describe, expect, it } from 'vitest';
import { base64ToBytes, bytesToBase64, parseBackup } from './backup';
import { DEFAULT_SETTINGS } from '../types';

const legacyExport = {
  exportedAt: '2026-12-24T10:00:00.000Z',
  settings: { ...DEFAULT_SETTINGS, accent: '#b2a23a' },
  tasks: [
    {
      id: 't1',
      title: 'Taak',
      priority: 'hoog',
      due: null,
      subtasks: [{ id: 's1', title: 'Sub', done: true }],
      labels: ['werk'],
      status: 'progress',
      focusedSeconds: 120,
    },
  ],
  history: { '2026-12-24': { focusedSeconds: 1500, sessions: 1, counts: { focus: 1, short: 0, long: 0 } } },
  challenge: { goalMinutes: 120, date: '2026-12-24', accepted: true, completed: false },
  tracks: [{ id: 'u1', name: 'Eigen.mp3' }],
};

describe('backup base64', () => {
  it('round-trips binary data larger than one chunk', () => {
    const bytes = new Uint8Array(70_000);
    for (let i = 0; i < bytes.length; i++) bytes[i] = i % 256;
    expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes);
  });
});

describe('parseBackup', () => {
  it('accepts the legacy export without media and fills new defaults', () => {
    const parsed = parseBackup(JSON.stringify(legacyExport));
    expect(parsed.files).toBeNull();
    expect(parsed.settings.accent).toBe('#b2a23a');
    expect(parsed.tasks[0].title).toBe('Taak');
    expect(parsed.tasks[0].subtasks[0].done).toBe(true);
    expect(parsed.history['2026-12-24'].focusedSeconds).toBe(1500);
    expect(parsed.tracks).toEqual([{ id: 'u1', name: 'Eigen.mp3' }]);
    expect(parsed.timer.running).toBe(false);
    expect(parsed.lang).toBe('en');
  });

  it('accepts a full backup and keeps only media for known ids', () => {
    const full = {
      ...legacyExport,
      format: 'pomodoro-backup',
      formatVersion: 1,
      timer: { mode: 'short', running: false, endsAt: null, remainingMs: 300000, startedAt: null },
      focusTaskId: 't1',
      lang: 'nl',
      files: {
        'u1': { type: 'audio/mpeg', data: 'AQID' },
        'bg-image': { type: 'image/png', data: 'BAUG' },
        'unrelated': { type: 'text/plain', data: 'eA==' },
      },
    };
    const parsed = parseBackup(JSON.stringify(full));
    expect(parsed.timer.mode).toBe('short');
    expect(parsed.focusTaskId).toBe('t1');
    expect(parsed.lang).toBe('nl');
    expect(Object.keys(parsed.files ?? {}).sort()).toEqual(['bg-image', 'u1']);
  });

  it('rejects invalid history keys including __proto__', () => {
    const protoHistory = JSON.parse('{"__proto__":{"focusedSeconds":1}}');
    expect(() => parseBackup(JSON.stringify({ ...legacyExport, history: protoHistory }))).toThrow(
      'invalid-history-day',
    );
    expect(() =>
      parseBackup(JSON.stringify({ ...legacyExport, history: { 'not-a-date': { focusedSeconds: 1 } } })),
    ).toThrow('invalid-history-day');
  });

  it('rejects excessive track counts', () => {
    const tracks = Array.from({ length: 257 }, (_, i) => ({ id: `t${i}`, name: `${i}.mp3` }));
    expect(() => parseBackup(JSON.stringify({ ...legacyExport, tracks }))).toThrow('too-many-tracks');
  });

  it('rejects invalid or unrelated JSON', () => {
    expect(() => parseBackup('not json')).toThrow('invalid-json');
    expect(() => parseBackup('{}')).toThrow('invalid-backup');
    expect(() => parseBackup(JSON.stringify({ ...legacyExport, tasks: 'nope' }))).toThrow('invalid-backup');
    expect(() =>
      parseBackup(JSON.stringify({ ...legacyExport, format: 'other', formatVersion: 1 })),
    ).toThrow('unsupported-backup');
    expect(() =>
      parseBackup(
        JSON.stringify({
          ...legacyExport,
          format: 'pomodoro-backup',
          formatVersion: 1,
          files: { u1: { type: 'audio/mpeg', data: 42 } },
        }),
      ),
    ).toThrow('invalid-file');
  });
});
