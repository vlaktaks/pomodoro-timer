import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';
import type { Challenge, DayRecord, Mode, Settings, Task, TimerState } from './types';
import { DEFAULT_CHALLENGE, DEFAULT_SETTINGS } from './types';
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
import { applyBackup, buildBackup, parseBackup, type StoredTrack } from './lib/backup';
import { FACTS } from './lib/facts';
import { creditSession } from './lib/credit';
import { christmasActive } from './lib/theme';
import { t, type Lang } from './lib/i18n';
import { LangContext } from './lib/lang';
import AmbientLayer from './components/AmbientLayer';
import SnowLayer from './components/SnowLayer';
import ChallengePanel from './components/ChallengePanel';
import Music from './components/Music';
import SettingsPanel from './components/SettingsPanel';
import Shortcuts from './components/Shortcuts';
import Stats from './components/Stats';
import Tasks from './components/Tasks';
import Timer from './components/Timer';

type Tab = 'taken' | 'stats' | 'instellingen';

const GITHUB_URL = 'https://github.com/vlaktaks/pomodoro-timer';

export default function App() {
  const today = dayKey();

  const [settings, setSettings] = useState<Settings>(() => loadJSON(KEYS.settings, DEFAULT_SETTINGS));
  const [timer, setTimer] = useState<TimerState>(() =>
    loadJSON(KEYS.timer, {
      mode: 'focus',
      running: false,
      endsAt: null,
      remainingMs: DEFAULT_SETTINGS.durations.focus * 60_000,
      startedAt: null,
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
  const [lang, setLang] = useState<Lang>(() => loadJSON(KEYS.lang, 'en' as Lang));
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
  const langRef = useRef(lang);
  const tasksRef = useRef(tasks);
  useEffect(() => {
    settingsRef.current = settings;
    timerRef.current = timer;
    historyRef.current = history;
    focusTaskRef.current = focusTaskId;
    langRef.current = lang;
    tasksRef.current = tasks;
  }, [settings, timer, history, focusTaskId, lang, tasks]);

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
  useEffect(() => {
    saveJSON(KEYS.lang, lang);
  }, [lang]);

  // Accent color drives the whole theme.
  useEffect(() => {
    document.documentElement.style.setProperty('--accent', settings.accent);
  }, [settings.accent]);

  // Keep <html lang> in sync with the selected language.
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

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
    const tState = timerRef.current;
    if (tState.running) {
      if (remainingMs(tState, Date.now()) <= 0) {
        finishSession(false);
        return;
      }
      setTimer({ ...tState, running: false, endsAt: null, remainingMs: remainingMs(tState, Date.now()) });
    } else {
      const rem = tState.remainingMs > 0 ? tState.remainingMs : durationMs(tState.mode, s.durations);
      setTimer({ ...tState, running: true, endsAt: Date.now() + rem, remainingMs: rem, startedAt: Date.now() });
      setNow(Date.now());
    }
  }, []);

  const switchMode = useCallback((mode: Mode) => {
    const dur = durationMs(mode, settingsRef.current.durations);
    setTimer({ mode, running: false, endsAt: null, remainingMs: dur, startedAt: null });
  }, []);

  const resetTimer = useCallback(() => {
    const dur = durationMs(timerRef.current.mode, settingsRef.current.durations);
    setTimer((prev) => ({ ...prev, running: false, endsAt: null, remainingMs: dur, startedAt: null }));
  }, []);

  // Credit a finished session and move to the next mode. The guard makes
  // boot + tick + suspend paths credit a given deadline at most once.
  const finishedRef = useRef<string | null>(null);
  const finishSession = useCallback(
    (silent: boolean) => {
      const s = settingsRef.current;
      const tState = timerRef.current;
      const sessionKey = `${tState.mode}:${tState.startedAt ?? ''}:${tState.endsAt ?? ''}`;
      if (finishedRef.current === sessionKey) return;
      finishedRef.current = sessionKey;
      const mode = tState.mode;
      const seconds = Math.round(durationMs(mode, s.durations) / 1000);
      // Credit lands on the day the session started, not the day it finished.
      const creditDay = dayKey(new Date(tState.startedAt ?? Date.now()));
      const credited = creditSession(historyRef.current, tasksRef.current, mode, seconds, focusTaskRef.current, creditDay);
      setHistory(credited.history);
      setTasks(credited.tasks);

      if (mode === 'focus') {
        const focusCount = credited.history[creditDay].counts.focus;
        const next = nextMode(mode, focusCount, s.sessionsUntilLong);
        if (!silent) {
          playAlarm(s.alarm);
          void notify('Pomodoro', t(langRef.current, 'notifyFocusEnd'));
        }
        setTimer({
          mode: next,
          running: !silent && s.autoStart,
          endsAt: !silent && s.autoStart ? Date.now() + durationMs(next, s.durations) : null,
          remainingMs: durationMs(next, s.durations),
          startedAt: !silent && s.autoStart ? Date.now() : null,
        });
      } else {
        if (!silent) {
          playAlarm(s.alarm);
          void notify('Pomodoro', t(langRef.current, 'notifyBreakEnd'));
        }
        setTimer({
          mode: 'focus',
          running: !silent && s.autoStart,
          endsAt: !silent && s.autoStart ? Date.now() + durationMs('focus', s.durations) : null,
          remainingMs: durationMs('focus', s.durations),
          startedAt: !silent && s.autoStart ? Date.now() : null,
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
    if (confirm(t(langRef.current, 'challengeGiveUpConfirm'))) {
      setChallenge((c) => ({ ...c, accepted: false, completed: false, goalMinutes: 0 }));
    }
  };

  const resetToday = () => {
    if (confirm(t(langRef.current, 'resetTodayConfirm'))) {
      setHistory((h) => {
        const next = { ...h };
        delete next[today];
        return next;
      });
      setChallenge((c) => ({ ...c, accepted: false, completed: false }));
    }
  };

  const exportData = async () => {
    const tracks = loadJSON<StoredTrack[]>(KEYS.tracks, []);
    try {
      const json = await buildBackup(
        { settings, timer, tasks, history, challenge, focusTaskId, lang, tracks },
        __APP_VERSION__,
      );
      if (isTauri()) {
        await invoke<string>('save_export', { json });
        return;
      }
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'pomodoro-export.json';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      alert(t(langRef.current, 'exportError'));
    }
  };

  const importData = async (file: File) => {
    try {
      const backup = parseBackup(await file.text());
      if (!confirm(t(langRef.current, 'importConfirm'))) return;
      await applyBackup(backup);
      window.location.reload();
    } catch {
      alert(t(langRef.current, 'importError'));
    }
  };

  const openGithub = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!isTauri()) return;
    e.preventDefault();
    void import('@tauri-apps/plugin-opener')
      .then(({ openUrl }) => openUrl(GITHUB_URL))
      .catch(() => {});
  };

  // Keyboard shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.tagName === 'BUTTON' || el.isContentEditable)) return;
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
  const tr = (key: Parameters<typeof t>[1]) => t(lang, key);
  const xmas = christmasActive(settings);

  return (
    <LangContext.Provider value={lang}>
      <div className={`app ${settings.background === 'afbeelding' && bgUrl ? 'bg-image' : ''} ${xmas ? 'christmas' : ''}`}>
        {settings.background === 'afbeelding' && bgUrl && (
          <div className="bg-layer" style={{ backgroundImage: `url(${bgUrl})` }} aria-hidden="true" />
        )}
        <AmbientLayer kind={settings.ambient} />
        {xmas && <SnowLayer />}

        <header className="topbar">
          <div className="brand">
            <svg className="logo-icon" viewBox="0 0 64 64" width="28" height="28" aria-hidden="true">
              <circle cx="32" cy="36" r="20" fill="none" stroke="currentColor" strokeWidth="4" />
              <path className="logo-hand" d="M32 36 L32 22" stroke="currentColor" strokeWidth="4" />
              <path d="M26 14 Q32 8 38 14" fill="none" stroke="currentColor" strokeWidth="3" />
            </svg>
            <h1>Pomodoro</h1>
          </div>
          <div className="streak" title={tr('streakBest')}>
            <span className="streak-current">
              {streak.current} {tr('streakDays')}
            </span>
            <span className="streak-best">
              {tr('streakBest')} {streak.best}
            </span>
          </div>
          <div className="topbar-actions">
            {settings.christmasEnabled && (
              <button
                className={`btn ghost slim xmas-btn ${xmas ? 'active' : ''}`}
                onClick={() => patchSettings({ christmasTheme: !settings.christmasTheme })}
                aria-pressed={settings.christmasTheme}
                aria-label={tr('xmasTheme')}
                title={tr('xmasTheme')}
              >
                <svg className="xmas-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <path d="M12 3 L8 10 H16 Z M12 8 L6 16 H18 Z" fill="currentColor" />
                  <rect x="10.5" y="16" width="3" height="4" fill="currentColor" />
                </svg>
              </button>
            )}
            <button className="btn ghost slim" onClick={() => setHelpOpen(true)}>
              {tr('shortcuts')} ?
            </button>
          </div>
        </header>

        <div className="tab-row" role="tablist">
          {(
            [
              ['taken', 'tasksTitle'],
              ['stats', 'statsTitle'],
              ['instellingen', 'settingsTitle'],
            ] as [Tab, Parameters<typeof t>[1]][]
          ).map(([id, labelKey]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              className={`tab ${tab === id ? 'active' : ''}`}
              onClick={() => setTab(id)}
            >
              {tr(labelKey)}
            </button>
          ))}
        </div>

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
                onExport={() => void exportData()}
                onImport={(f) => void importData(f)}
                bgUrl={bgUrl}
                onUploadBg={(f) => void uploadBg(f)}
                lang={lang}
                onLang={setLang}
              />
            )}
          </div>
        </main>

        <footer className="footer">
          <a
            className="gh-link"
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={openGithub}
          >
            <svg className="gh-icon" viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
              <path
                fill="currentColor"
                d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.1-.28-.15-.45-.49 0-.48.45-.01.83.17 1.1.41.63.7 1.56 1.02 2.36.79.1-.63.37-1.02.67-1.25-2.01-.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.1-.28-.15-.45-.49 0-.48.45-.01.83.17 1.1.41.63.7 1.56 1.02 2.36.79.18-.63.45-1.02.75-1.25-2.29-.26-4.55-1.13-4.55-5.03 0-1.11.38-2.02 1.01-2.73-.1-.25-.44-1.27.1-2.64 0 0 .83-.27 2.72 1.02.79-.22 1.63-.33 2.47-.33.84 0 1.68.11 2.47.33 1.89-1.29 2.72-1.02 2.72-1.02.54 1.37.2 2.39.1 2.64.63.71 1.01 1.62 1.01 2.73 0 3.91-2.27 4.77-4.54 5.02.36.31.68.92.68 1.85 0 1.33-.01 2.4-.01 2.75 0 .21.15.46.55.38C13.71 14.53 16 11.54 16 8 16 3.58 12.42 0 8 0Z"
              />
            </svg>
            <span>{tr('footerGithub')}</span>
          </a>
          <span className="app-version" title="Versie">v{__APP_VERSION__}</span>
        </footer>

        <Shortcuts open={helpOpen} onClose={() => setHelpOpen(false)} />

        {reward && (
          <div className="overlay" onClick={() => setReward(null)}>
            <div className="panel modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={tr('rewardTitle')}>
              <h2>{tr('rewardTitle')}</h2>
              <p className="fact">{reward}</p>
              <button className="btn primary" onClick={() => setReward(null)}>{tr('rewardClose')}</button>
            </div>
          </div>
        )}
      </div>
    </LangContext.Provider>
  );
}
