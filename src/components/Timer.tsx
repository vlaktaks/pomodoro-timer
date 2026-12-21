import type { CSSProperties } from 'react';
import type { Mode, Settings, TimerState } from '../types';
import { durationMs, formatClock, remainingMs } from '../lib/timer';
import { useT } from '../lib/lang';
import type { TKey } from '../lib/i18n';

interface Props {
  timer: TimerState;
  settings: Settings;
  now: number;
  todayCounts: Record<Mode, number>;
  onMode: (mode: Mode) => void;
  onToggle: () => void;
  onReset: () => void;
}

const MODES: Mode[] = ['focus', 'short', 'long'];
const MODE_KEY: Record<Mode, TKey> = { focus: 'modeFocus', short: 'modeShort', long: 'modeLong' };

function modeColor(mode: Mode, accent: string): string {
  if (mode === 'focus') return accent;
  if (mode === 'short') return '#0e797b';
  return '#b2a23a';
}

export default function Timer({ timer, settings, now, todayCounts, onMode, onToggle, onReset }: Props) {
  const t = useT();
  const dur = durationMs(timer.mode, settings.durations);
  const rem = remainingMs(timer, now);
  const progress = Math.min(1, Math.max(0, dur > 0 ? 1 - rem / dur : 0));
  const color = modeColor(timer.mode, settings.accent);
  const R = 88;
  const C = 2 * Math.PI * R;

  return (
    <section className="panel timer-panel" style={{ '--mode-color': color } as CSSProperties}>
      <div className="mode-tabs" role="tablist">
        {MODES.map((mode) => (
          <button
            key={mode}
            role="tab"
            aria-selected={timer.mode === mode}
            className={`mode-tab ${timer.mode === mode ? 'active' : ''}`}
            onClick={() => onMode(mode)}
          >
            {t(MODE_KEY[mode])}
            <span className="count">{todayCounts[mode]}</span>
          </button>
        ))}
      </div>

      <div className="timer-body" key={timer.mode}>
        {settings.style === 'ring' ? (
          <div className="ring-wrap">
            <svg viewBox="0 0 200 200" className="ring" aria-hidden="true">
              <circle className="ring-bg" cx="100" cy="100" r={R} />
              <circle
                className="ring-fg"
                cx="100"
                cy="100"
                r={R}
                strokeDasharray={C}
                strokeDashoffset={C * (1 - progress)}
              />
            </svg>
            <div className="readout">
              <span className="clock" aria-live="polite">{formatClock(rem)}</span>
              <span className="clock-label">{t(MODE_KEY[timer.mode])}</span>
            </div>
          </div>
        ) : (
          <div className="digits-wrap">
            <span className="clock big" aria-live="polite">{formatClock(rem)}</span>
            <span className="clock-label">{t(MODE_KEY[timer.mode])}</span>
          </div>
        )}
      </div>

      <div className="timer-controls">
        <button className="btn primary" onClick={onToggle}>
          {timer.running ? t('pause') : t('start')}
        </button>
        <button className="btn" onClick={onReset}>{t('reset')}</button>
      </div>
    </section>
  );
}
