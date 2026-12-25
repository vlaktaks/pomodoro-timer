import type { Challenge, DayRecord, Priority, Settings, Task, TaskStatus, TimerState } from '../types';
import { DEFAULT_CHALLENGE, DEFAULT_SETTINGS } from '../types';
import type { Lang } from './i18n';
import { BG_IMAGE_ID, KEYS, getFile, replaceFiles, saveJSONAll } from './storage';

export interface StoredTrack {
  id: string;
  name: string;
  type?: string;
}

export interface BackupFile {
  type: string;
  data: string;
}

export interface ParsedBackup {
  settings: Settings;
  timer: TimerState;
  tasks: Task[];
  history: Record<string, DayRecord>;
  challenge: Challenge;
  focusTaskId: string | null;
  lang: Lang;
  tracks: StoredTrack[];
  /** null means a legacy export that carried no media blobs. */
  files: Record<string, BackupFile> | null;
}

export interface BackupSource {
  settings: Settings;
  timer: TimerState;
  tasks: Task[];
  history: Record<string, DayRecord>;
  challenge: Challenge;
  focusTaskId: string | null;
  lang: Lang;
  tracks: StoredTrack[];
}

const CHUNK = 0x8000;
const MAX_TRACKS = 256;
const MAX_TASKS = 10_000;
const MAX_MEDIA_BYTES = 256 * 1024 * 1024;
const MAX_BASE64_CHARS = Math.ceil((MAX_MEDIA_BYTES * 4) / 3) + 4;

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

export function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const num = (v: unknown, fallback: number, min = 0): number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min ? v : fallback;

const bool = (v: unknown, fallback: boolean): boolean =>
  typeof v === 'boolean' ? v : fallback;

const oneOf = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;

const MODES = ['focus', 'short', 'long'] as const;
const PRIORITIES = ['laag', 'normaal', 'hoog'] as const;
const STATUSES = ['todo', 'progress', 'done'] as const;

function defaultTimer(): TimerState {
  return {
    mode: 'focus',
    running: false,
    endsAt: null,
    remainingMs: DEFAULT_SETTINGS.durations.focus * 60_000,
    startedAt: null,
  };
}

function parseSettings(raw: unknown): Settings {
  const o = isRecord(raw) ? raw : {};
  const d = isRecord(o.durations) ? o.durations : {};
  const accent = typeof o.accent === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(o.accent)
    ? o.accent
    : DEFAULT_SETTINGS.accent;
  return {
    durations: {
      focus: num(d.focus, DEFAULT_SETTINGS.durations.focus, 1),
      short: num(d.short, DEFAULT_SETTINGS.durations.short, 1),
      long: num(d.long, DEFAULT_SETTINGS.durations.long, 1),
    },
    sessionsUntilLong: Math.floor(num(o.sessionsUntilLong, DEFAULT_SETTINGS.sessionsUntilLong, 1)),
    style: oneOf(o.style, ['ring', 'digits'] as const, DEFAULT_SETTINGS.style),
    accent,
    background: oneOf(o.background, ['patroon', 'afbeelding'] as const, DEFAULT_SETTINGS.background),
    ambient: oneOf(o.ambient, ['off', 'motes', 'stars', 'rain'] as const, DEFAULT_SETTINGS.ambient),
    alarm: oneOf(o.alarm, ['ping', 'chime', 'buzz'] as const, DEFAULT_SETTINGS.alarm),
    autoStart: bool(o.autoStart, DEFAULT_SETTINGS.autoStart),
    christmasEnabled: bool(o.christmasEnabled, DEFAULT_SETTINGS.christmasEnabled),
    christmasTheme: bool(o.christmasTheme, DEFAULT_SETTINGS.christmasTheme),
  };
}

function parseTimer(raw: unknown): TimerState {
  if (!isRecord(raw)) return defaultTimer();
  const running = typeof raw.running === 'boolean' ? raw.running : false;
  const endsAt = typeof raw.endsAt === 'number' && Number.isFinite(raw.endsAt) ? raw.endsAt : null;
  if (running && endsAt === null) return defaultTimer();
  return {
    mode: oneOf(raw.mode, MODES, 'focus'),
    running,
    endsAt,
    remainingMs: num(raw.remainingMs, DEFAULT_SETTINGS.durations.focus * 60_000),
    startedAt: typeof raw.startedAt === 'number' && Number.isFinite(raw.startedAt) ? raw.startedAt : null,
  };
}

function parseTasks(raw: unknown): Task[] {
  if (!Array.isArray(raw)) throw new Error('invalid-tasks');
  if (raw.length > MAX_TASKS) throw new Error('too-many-tasks');
  return raw.map((item) => {
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.title !== 'string') {
      throw new Error('invalid-task');
    }
    const subtasksRaw = Array.isArray(item.subtasks) ? item.subtasks : [];
    const subtasks = subtasksRaw.map((s) => {
      if (!isRecord(s) || typeof s.id !== 'string' || typeof s.title !== 'string') {
        throw new Error('invalid-subtask');
      }
      return { id: s.id, title: s.title, done: s.done === true };
    });
    const labels = Array.isArray(item.labels)
      ? item.labels.filter((l): l is string => typeof l === 'string')
      : [];
    return {
      id: item.id,
      title: item.title,
      priority: oneOf<Priority>(item.priority, PRIORITIES, 'normaal'),
      due: typeof item.due === 'string' && item.due ? item.due : null,
      subtasks,
      labels,
      status: oneOf<TaskStatus>(item.status, STATUSES, 'todo'),
      focusedSeconds: num(item.focusedSeconds, 0),
    };
  });
}

function parseHistory(raw: unknown): Record<string, DayRecord> {
  if (!isRecord(raw)) throw new Error('invalid-history');
  const out: Record<string, DayRecord> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) throw new Error('invalid-history-day');
    if (!isRecord(value)) throw new Error('invalid-history-day');
    const counts = isRecord(value.counts) ? value.counts : {};
    out[key] = {
      focusedSeconds: num(value.focusedSeconds, 0),
      sessions: num(value.sessions, 0),
      counts: {
        focus: num(counts.focus, 0),
        short: num(counts.short, 0),
        long: num(counts.long, 0),
      },
    };
  }
  return out;
}

function parseChallenge(raw: unknown): Challenge {
  const o = isRecord(raw) ? raw : {};
  return {
    goalMinutes: Math.floor(num(o.goalMinutes, DEFAULT_CHALLENGE.goalMinutes)),
    date: typeof o.date === 'string' ? o.date : '',
    accepted: o.accepted === true,
    completed: o.completed === true,
  };
}

function parseTracks(raw: unknown): StoredTrack[] {
  if (!Array.isArray(raw)) return [];
  if (raw.length > MAX_TRACKS) throw new Error('too-many-tracks');
  const out: StoredTrack[] = [];
  for (const item of raw) {
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.name !== 'string') {
      throw new Error('invalid-track');
    }
    out.push({
      id: item.id,
      name: item.name,
      ...(typeof item.type === 'string' && item.type ? { type: item.type } : {}),
    });
  }
  return out;
}

function parseFiles(raw: unknown, allowedIds: Set<string>): Record<string, BackupFile> {
  if (!isRecord(raw)) throw new Error('invalid-files');
  const out: Record<string, BackupFile> = {};
  let encodedLength = 0;
  for (const [id, value] of Object.entries(raw)) {
    if (!allowedIds.has(id)) continue;
    if (!isRecord(value) || typeof value.type !== 'string' || typeof value.data !== 'string') {
      throw new Error('invalid-file');
    }
    encodedLength += value.data.length;
    if (encodedLength > MAX_BASE64_CHARS) throw new Error('backup-too-large');
    out[id] = { type: value.type || 'application/octet-stream', data: value.data };
  }
  return out;
}

/** Parse and sanitize a backup (new full backup or legacy media-less export). */
export function parseBackup(text: string): ParsedBackup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('invalid-json');
  }
  if (!isRecord(raw)) throw new Error('invalid-backup');
  const legacy = !('format' in raw) && !('formatVersion' in raw);
  if (!legacy && (raw.format !== 'pomodoro-backup' || raw.formatVersion !== 1)) {
    throw new Error('unsupported-backup');
  }
  if (!isRecord(raw.settings) || !isRecord(raw.history) || !isRecord(raw.challenge) || !Array.isArray(raw.tasks)) {
    throw new Error('invalid-backup');
  }

  const tracks = parseTracks(raw.tracks);
  let files: Record<string, BackupFile> | null = null;
  if (!legacy) {
    const allowed = new Set<string>([BG_IMAGE_ID, ...tracks.map((t) => t.id)]);
    files = parseFiles(raw.files, allowed);
  }

  return {
    settings: parseSettings(raw.settings),
    timer: parseTimer(raw.timer),
    tasks: parseTasks(raw.tasks),
    history: parseHistory(raw.history),
    challenge: parseChallenge(raw.challenge),
    focusTaskId: typeof raw.focusTaskId === 'string' ? raw.focusTaskId : null,
    lang: oneOf<Lang>(raw.lang, ['nl', 'en'] as const, 'en'),
    tracks: files ? tracks.filter((t) => t.id in files) : tracks,
    files,
  };
}

export async function buildBackup(source: BackupSource, appVersion: string): Promise<string> {
  const ids = [BG_IMAGE_ID, ...source.tracks.map((t) => t.id)];
  const files: Record<string, BackupFile> = {};
  for (const id of ids) {
    const blob = await getFile(id);
    if (!blob) continue;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    files[id] = { type: blob.type || 'application/octet-stream', data: bytesToBase64(bytes) };
  }
  const payload = {
    format: 'pomodoro-backup',
    formatVersion: 1,
    appVersion,
    exportedAt: new Date().toISOString(),
    ...source,
    files,
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Decode all blobs first, then persist text with rollback support. Media is
 * replaced in one IndexedDB transaction last; if that fails, text is restored.
 */
export async function applyBackup(backup: ParsedBackup): Promise<void> {
  let entries: [string, Blob][] | null = null;
  if (backup.files !== null) {
    entries = [];
    for (const [id, file] of Object.entries(backup.files)) {
      let bytes: Uint8Array;
      try {
        bytes = base64ToBytes(file.data);
      } catch {
        throw new Error('invalid-media');
      }
      entries.push([id, new Blob([bytes.buffer as ArrayBuffer], { type: file.type || 'application/octet-stream' })]);
    }
  }

  const rollbackText = saveJSONAll([
    [KEYS.settings, backup.settings],
    [KEYS.timer, backup.timer],
    [KEYS.tasks, backup.tasks],
    [KEYS.history, backup.history],
    [KEYS.challenge, backup.challenge],
    [KEYS.focusTask, backup.focusTaskId],
    [KEYS.lang, backup.lang],
    [KEYS.tracks, backup.tracks],
  ]);

  if (entries !== null) {
    try {
      await replaceFiles(entries);
    } catch (e) {
      rollbackText();
      throw e;
    }
  }
}
