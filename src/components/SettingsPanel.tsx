import { useEffect, useState } from 'react';
import type { Ambient, AlarmKind, Mode, Settings, TimerStyle } from '../types';
import { playAlarm } from '../lib/alarm';

interface Props {
  settings: Settings;
  patch: (changes: Partial<Settings>) => void;
  onResetToday: () => void;
  onExport: () => void;
  bgUrl: string | null;
  onUploadBg: (file: File) => void;
}

const ACCENTS = ['#3c8b52', '#b2a23a', '#b7113c', '#0e797b'];

export default function SettingsPanel({ settings, patch, onResetToday, onExport, bgUrl, onUploadBg }: Props) {
  const [minutes, setMinutes] = useState({ focus: 0, short: 0, long: 0 });

  useEffect(() => {
    setMinutes({
      focus: settings.durations.focus,
      short: settings.durations.short,
      long: settings.durations.long,
    });
  }, [settings.durations]);

  const setDuration = (mode: Mode, value: number) => {
    patch({ durations: { ...settings.durations, [mode]: Math.max(1, value) } });
  };

  return (
    <section className="panel">
      <h2>Instellingen</h2>

      <div className="setting-row">
        <span>Timerstijl</span>
        <div className="seg">
          {(['ring', 'digits'] as TimerStyle[]).map((s) => (
            <button
              key={s}
              className={`btn ${settings.style === s ? 'primary' : ''} slim`}
              onClick={() => patch({ style: s })}
            >
              {s === 'ring' ? 'Ring' : 'Cijfers'}
            </button>
          ))}
        </div>
      </div>

      <div className="setting-row">
        <span>Sessieduur (min)</span>
        <div className="num-row">
          <input
            className="input slim"
            type="number"
            min={1}
            value={minutes.focus}
            onChange={(e) => setDuration('focus', Number(e.target.value))}
            aria-label="Focusduur in minuten"
          />
          <input
            className="input slim"
            type="number"
            min={1}
            value={minutes.short}
            onChange={(e) => setDuration('short', Number(e.target.value))}
            aria-label="Korte pauze in minuten"
          />
          <input
            className="input slim"
            type="number"
            min={1}
            value={minutes.long}
            onChange={(e) => setDuration('long', Number(e.target.value))}
            aria-label="Lange pauze in minuten"
          />
        </div>
      </div>

      <div className="setting-row">
        <span>Sessies voor lange pauze</span>
        <input
          className="input slim"
          type="number"
          min={1}
          value={settings.sessionsUntilLong}
          onChange={(e) => patch({ sessionsUntilLong: Math.max(1, Number(e.target.value)) })}
          aria-label="Aantal focus-sessies voor lange pauze"
        />
      </div>

      <div className="setting-row">
        <span>Auto-start volgende sessie</span>
        <label>
          <input
            type="checkbox"
            checked={settings.autoStart}
            onChange={(e) => patch({ autoStart: e.target.checked })}
          />
          Automatisch
        </label>
      </div>

      <div className="setting-row">
        <span>Accentkleur</span>
        <div className="swatches">
          {ACCENTS.map((c) => (
            <button
              key={c}
              className={`swatch ${settings.accent === c ? 'active' : ''}`}
              style={{ background: c }}
              onClick={() => patch({ accent: c })}
              aria-label={`Accent ${c}`}
            />
          ))}
        </div>
      </div>

      <div className="setting-row">
        <span>Achtergrond</span>
        <div className="seg">
          <button
            className={`btn ${settings.background === 'patroon' ? 'primary' : ''} slim`}
            onClick={() => patch({ background: 'patroon' })}
          >
            Patroon
          </button>
          <button
            className={`btn ${settings.background === 'afbeelding' ? 'primary' : ''} slim`}
            onClick={() => patch({ background: 'afbeelding' })}
          >
            Eigen afbeelding
          </button>
        </div>
        {settings.background === 'afbeelding' && (
          <div className="bg-upload">
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                if (e.target.files?.[0]) onUploadBg(e.target.files[0]);
                e.target.value = '';
              }}
              aria-label="Achtergrondafbeelding uploaden"
            />
            {bgUrl && <span className="hint">Huidige afbeelding actief.</span>}
          </div>
        )}
      </div>

      <div className="setting-row">
        <span>Ambient-effect</span>
        <select
          className="input slim"
          value={settings.ambient}
          onChange={(e) => patch({ ambient: e.target.value as Ambient })}
          aria-label="Ambient-effect"
        >
          <option value="off">Uit</option>
          <option value="motes">Motes</option>
          <option value="stars">Stars</option>
          <option value="rain">Rain</option>
        </select>
      </div>

      <div className="setting-row">
        <span>Alarmgeluid</span>
        <div className="seg">
          {(['ping', 'chime', 'buzz'] as AlarmKind[]).map((a) => (
            <button
              key={a}
              className={`btn ${settings.alarm === a ? 'primary' : ''} slim`}
              onClick={() => {
                patch({ alarm: a });
                playAlarm(a);
              }}
            >
              {a === 'ping' ? 'Ping' : a === 'chime' ? 'Chime' : 'Buzz'}
            </button>
          ))}
        </div>
      </div>

      <div className="setting-row danger-zone">
        <button className="btn danger" onClick={onResetToday}>Reset tellers van vandaag</button>
        <button className="btn" onClick={onExport}>Exporteer alle data (JSON)</button>
      </div>
    </section>
  );
}
