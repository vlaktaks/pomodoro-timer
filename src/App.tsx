import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Challenge, DayRecord, Mode, Settings, Task, TimerState } from './types';
import { DEFAULT_CHALLENGE, DEFAULT_SETTINGS, emptyDay } from './types';
import { KEYS, BG_IMAGE_ID, getFile, loadJSON, putFile, saveJSON } from './lib/storage';
import {
  computeStreak,
  dayKey,
  durationMs,
  isFinished,
  nextMode,
  remainingMs,
} from './lib/timer';
import { playAlarm } from './lib/alarm';
import { notify } from './lib/notify';
import { FACTS } from './lib/facts';
import AmbientLayer from './components/AmbientLayer';
import ChallengePanel from './components/ChallengePanel';
import Music from './components/Music';
import SettingsPanel from './components/SettingsPanel';
import Shortcuts from './components/Shortcuts';
import Stats from './components/Stats';
import Tasks from './components/Tasks';
import Timer from './components/Timer';

type Tab = 'taken' | 'stats' | 'instellingen';

export default function App() {
  const today = dayKey();

  const [settings, setSettings] = useState<Settings>(() => loadJSON(KEYS.settings, DEFAULT_SETTINGS));
  const [timer, setTimer] = useState<TimerState>(() =>
    loadJSON(KEYS.timer, {
      mode: 'focus',
      running: false,
      endsAt: null,
      remainingMs: DEFAULT_SETTINGS.durations.focus * 60_000,
    }),
  );
  const [tasks, setTasks] = useState<Task[]>(() => loadJSON(KEYS.tasks, [] as Task[]));
  const [history, setHistory] = useState<Record<string, DayRecord>>(() =>
    loadJSON(KEYS.history, {} as Record<string, DayRecord>),
  );
  const [challenge, setChallenge] = useState<Challenge>(() => loadJSON(KEYS.challenge, DEFAULT_CHALLENGE));
  const [focusTaskId, setFocusTaskId] = useState<string | null>(() =>
    loadJSON(KEYS.focusTask, null as string | null),
  );
  const [now, setNow] = useState(() => Date.now());
  const [tab, setTab] = useState<Tab>('taken');
  const [helpOpen, setHelpOpen] = useState(false);
  const [reward, setReward] = useState<string | null>(null);
  const [bgUrl, setBgUrl] = useState<string | null>(null);

  // Refs so interval/keyboard callbacks always see fresh state.
  const settingsRef = useRef(settings);
  const timerRef = useRef(timer);
  const historyRef = useRef(history);
  const focusTaskRef = useRef(focusTaskId);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  useEffect(() => {
    timerRef.current = timer;
  }, [timer]);
  useEffect(() => {
    historyRef.current = history;
  }, [history]);
  useEffect(() => {
    focusTaskRef.current = focusTaskId;
  }, [focusTaskId]);

  // Persistence.
  useEffect(() => {
    saveJSON(KEYS.settings, settings);
  }, [settings]);
  useEffect(() => {
    saveJSON(KEYS.timer, timer);
  }, [timer]);
  useEffect(() => {
    saveJSON(KEYS.tasks, tasks);
  }, [tasks]);
  useEffect(() => {
    saveJSON(KEYS.history, history);
  }, [history]);
  useEffect(() => {
    saveJSON(KEYS.challenge, challenge);
  }, [challenge]);
  useEffect(() => {
    saveJSON(KEYS.focusTask, focusTaskId);
  }, [focusTaskId]);

  // Accent color drives the whole theme.
  useEffect(() => {
    document.documentElement.style.setProperty('--accent', settings.accent);
  }, [settings.accent]);

  // Custom background image lives in IndexedDB.
  useEffect(() => {
    let url: string | null = null;
    getFile(BG_IMAGE_ID).then((blob) => {
      if (blob) {
        url = URL.createObjectURL(blob);
        setBgUrl(url);
      }
    });
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, []);

  const uploadBg = async (file: File) => {
    await putFile(BG_IMAGE_ID, file);
    const blob = await getFile(BG_IMAGE_ID);
    if (blob) {
      if (bgUrl) URL.revokeObjectURL(bgUrl);
      setBgUrl(URL.createObjectURL(blob));
      setSettings((s) => ({ ...s, background: 'afbeelding' }));
    }
  };

  const patchSettings = useCallback((changes: Partial<Settings>) => {
    setSettings((s) => ({ ...s, ...changes }));
  }, []);

  // Start or pause the current session.
  const startPause = useCallback(() => {
    const s = settingsRef.current;
    const t = timerRef.current;
    if (t.running) {
      setTimer({ ...t, running: false, endsAt: null, remainingMs: remainingMs(t, Date.now()) });
    } else {
      const rem = t.remainingMs > 0 ? t.remainingMs : durationMs(t.mode, s.durations);
      setTimer({ ...t, running: true, endsAt: Date.now() + rem, remainingMs: rem });
      setNow(Date.now());
    }
  }, []);

  const switchMode = useCallback((mode: Mode) => {
    const dur = durationMs(mode, settingsRef.current.durations);
    setTimer({ mode, running: false, endsAt: null, remainingMs: dur });
  }, []);

  const resetTimer = useCallback(() => {
    const dur = durationMs(timerRef.current.mode, settingsRef.current.durations);
    setTimer((t) => ({ ...t, running: false, endsAt: null, remainingMs: dur }));
  }, []);

  // Credit a finished session and move to the next mode.
  const finishSession = useCallback(
    (silent: boolean) => {
      const s = settingsRef.current;
      const t = timerRef.current;
      const mode = t.mode;
      const seconds = Math.round(durationMs(mode, s.durations) / 1000);
      const key = dayKey();

      setHistory((h) => {
        const day = h[key] ?? emptyDay();
        return {
          ...h,
          [key]: {
            ...day,
            focusedSeconds: day.focusedSeconds + (mode === 'focus' ? seconds : 0),
            sessions: day.sessions + 1,
            counts: { ...day.counts, [mode]: day.counts[mode] + 1 },
          },
        };
      });

      if (mode === 'focus') {
        const tid = focusTaskRef.current;
        if (tid) {
          setTasks((ts) =>
            ts.map((x) => (x.id === tid ? { ...x, focusedSeconds: x.focusedSeconds + seconds } : x)),
          );
        }
        const focusCount = (historyRef.current[key]?.counts.focus ?? 0) + 1;
        const next = nextMode(mode, focusCount, s.sessionsUntilLong);
        if (!silent) {
          playAlarm(s.alarm);
          void notify('Pomodoro', 'Focus voorbij. Neem een pauze.');
        }
        setTimer({
          mode: next,
          running: !silent && s.autoStart,
          endsAt: !silent && s.autoStart ? Date.now() + durationMs(next, s.durations) : null,
          remainingMs: durationMs(next, s.durations),
        });
      } else {
        if (!silent) {
          playAlarm(s.alarm);
          void notify('Pomodoro', 'Pauze voorbij. Terug naar focus.');
        }
        setTimer({
          mode: 'focus',
          running: !silent && s.autoStart,
          endsAt: !silent && s.autoStart ? Date.now() + durationMs('focus', s.durations) : null,
          remainingMs: durationMs('focus', s.durations),
        });
      }
      setNow(Date.now());
    },
    [],
  );

  // Boot: credit a session that ended while the tab was closed, silently.
  const bootRef = useRef(true);
  useEffect(() => {
    if (bootRef.current) {
      bootRef.current = false;
      if (isFinished(timerRef.current, Date.now())) finishSession(true);
    }
  }, [finishSession]);

  // Tick while running; finish when the deadline is crossed.
  useEffect(() => {
    if (!timer.running) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [timer.running]);

  useEffect(() => {
    if (!bootRef.current && isFinished(timerRef.current, Date.now())) finishSession(false);
  }, [now, finishSession]);

  // Daily challenge resets at day rollover; auto-complete when the goal is reached.
  useEffect(() => {
    setChallenge((c) => (c.date === today ? c : { ...DEFAULT_CHALLENGE, goalMinutes: c.goalMinutes, date: today }));
  }, [today]);

  const todayMinutes = Math.floor((history[today]?.focusedSeconds ?? 0) / 60);
  useEffect(() => {
    if (
      challenge.accepted &&
      !challenge.completed &&
      challenge.goalMinutes > 0 &&
      todayMinutes >= challenge.goalMinutes
    ) {
      setChallenge((c) => ({ ...c, completed: true }));
      setReward(FACTS[Math.floor(Math.random() * FACTS.length)]);
    }
  }, [todayMinutes, challenge]);

  const giveUp = () => {
    if (confirm('Challenge opgeven? De goal van vandaag gaat naar null.')) {
      setChallenge((c) => ({ ...c, accepted: false, completed: false, goalMinutes: 0 }));
    }
  };

  const resetToday = () => {
    if (confirm('Weet je zeker dat je de tellers van vandaag wilt resetten?')) {
      setHistory((h) => {
        const next = { ...h };
        delete next[today];
        return next;
      });
      setChallenge((c) => ({ ...c, accepted: false, completed: false }));
    }
  };

  const exportData = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      settings,
      tasks,
      history,
      challenge,
      tracks: loadJSON(KEYS.tracks, [] as unknown[]),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pomodoro-export.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  // Keyboard shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        startPause();
      } else if (e.key === '1') switchMode('focus');
      else if (e.key === '2') switchMode('short');
      else if (e.key === '3') switchMode('long');
      else if (e.key === '?') setHelpOpen((v) => !v);
      else if (e.key === 'Escape') {
        setHelpOpen(false);
        setReward(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [startPause, switchMode]);

  const streak = useMemo(() => computeStreak(history, today), [history, today]);
  const todayCounts = history[today]?.counts ?? { focus: 0, short: 0, long: 0 };

  return (
    <div className={`app ${settings.background === 'afbeelding' && bgUrl ? 'bg-image' : ''}`}>
      {settings.background === 'afbeelding' && bgUrl && (
        <div className="bg-layer" style={{ backgroundImage: `url(${bgUrl})` }} aria-hidden="true" />
      )}
      <AmbientLayer kind={settings.ambient} />

      <header className="topbar">
        <h1>Pomodoro</h1>
        <div className="streak" title="Dagelijkse streak op gefocuste tijd">
          <span className="streak-current">{streak.current} dagen</span>
          <span className="streak-best">beste: {streak.best}</span>
        </div>
        <button className="btn ghost slim" onClick={() => setHelpOpen(true)}>Sneltoetsen ?</button>
      </header>

      <main className="grid">
        <div className="col-left">
          <Timer
            timer={timer}
            settings={settings}
            now={now}
            todayCounts={todayCounts}
            onMode={switchMode}
            onToggle={startPause}
            onReset={resetTimer}
          />
          <ChallengePanel
            challenge={challenge}
            todayMinutes={todayMinutes}
            onGoal={(minutes) => setChallenge((c) => ({ ...c, goalMinutes: minutes }))}
            onAccept={() => setChallenge((c) => ({ ...c, accepted: true, completed: false, date: today }))}
            onGiveUp={giveUp}
            onShowReward={() => setReward(FACTS[Math.floor(Math.random() * FACTS.length)])}
          />
          <Music />
        </div>

        <div className="col-right">
          <div className="tabs" role="tablist">
            {(['taken', 'stats', 'instellingen'] as Tab[]).map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                className={`tab ${tab === t ? 'active' : ''}`}
                onClick={() => setTab(t)}
              >
                {t === 'taken' ? 'Taken' : t === 'stats' ? 'Statistieken' : 'Instellingen'}
              </button>
            ))}
          </div>
          {tab === 'taken' && (
            <Tasks
              tasks={tasks}
              onChange={setTasks}
              focusTaskId={focusTaskId}
              onFocusTask={setFocusTaskId}
            />
          )}
          {tab === 'stats' && <Stats history={history} tasks={tasks} today={today} />}
          {tab === 'instellingen' && (
            <SettingsPanel
              settings={settings}
              patch={patchSettings}
              onResetToday={resetToday}
              onExport={exportData}
              bgUrl={bgUrl}
              onUploadBg={(f) => void uploadBg(f)}
            />
          )}
        </div>
      </main>

      <Shortcuts open={helpOpen} onClose={() => setHelpOpen(false)} />

      {reward && (
        <div className="overlay" onClick={() => setReward(null)}>
          <div className="panel modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Beloning">
            <h2>Challenge gehaald</h2>
            <p className="fact">{reward}</p>
            <button className="btn primary" onClick={() => setReward(null)}>Mooi!</button>
          </div>
        </div>
      )}
    </div>
  );
}
