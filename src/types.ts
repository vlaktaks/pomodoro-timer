export type Mode = 'focus' | 'short' | 'long';
export type TimerStyle = 'ring' | 'digits';
export type Ambient = 'off' | 'motes' | 'stars' | 'rain';
export type AlarmKind = 'ping' | 'chime' | 'buzz';
export type Priority = 'laag' | 'normaal' | 'hoog';
export type TaskStatus = 'todo' | 'progress' | 'done';

export interface Settings {
  durations: Record<Mode, number>; // minutes
  sessionsUntilLong: number;
  style: TimerStyle;
  accent: string;
  background: 'patroon' | 'afbeelding';
  ambient: Ambient;
  alarm: AlarmKind;
  autoStart: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  durations: { focus: 25, short: 5, long: 15 },
  sessionsUntilLong: 4,
  style: 'ring',
  accent: '#3c8b52',
  background: 'patroon',
  ambient: 'rain',
  alarm: 'ping',
  autoStart: true,
};

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  priority: Priority;
  due: string | null;
  subtasks: Subtask[];
  labels: string[];
  status: TaskStatus;
  focusedSeconds: number;
}

export interface TimerState {
  mode: Mode;
  running: boolean;
  endsAt: number | null; // wall-clock ms; timer survives refresh via this
  remainingMs: number;
  startedAt: number | null; // wall-clock ms when the session started; credit lands on this day
}

export interface DayRecord {
  focusedSeconds: number;
  sessions: number;
  counts: Record<Mode, number>;
}

export const emptyDay = (): DayRecord => ({
  focusedSeconds: 0,
  sessions: 0,
  counts: { focus: 0, short: 0, long: 0 },
});

export interface Challenge {
  goalMinutes: number;
  date: string;
  accepted: boolean;
  completed: boolean;
}

export const DEFAULT_CHALLENGE: Challenge = {
  goalMinutes: 120,
  date: '',
  accepted: false,
  completed: false,
};

export const MODE_LABEL: Record<Mode, string> = {
  focus: 'Focus',
  short: 'Korte pauze',
  long: 'Lange pauze',
};

export const uid = (): string => crypto.randomUUID();
