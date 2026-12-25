import { useEffect, useRef, useState } from 'react';
import type { Ambient, AlarmKind, Mode, Settings, TimerStyle } from '../types';
import { playAlarm } from '../lib/alarm';
import { useT } from '../lib/lang';
import { LANGUAGES, type Lang } from '../lib/i18n';

interface Props {
  settings: Settings;
  patch: (changes: Partial<Settings>) => void;
  onResetToday: () => void;
  onExport: () => void;
  onImport: (file: File) => void;
  bgUrl: string | null;
  onUploadBg: (file: File) => void;
  lang: Lang;
  onLang: (lang: Lang) => void;
}

const ACCENTS = ['#3c8b52', '#b2a23a', '#b7113c', '#0e797b'];

export default function SettingsPanel({
  settings,
  patch,
  onResetToday,
  onExport,
  onImport,
  bgUrl,
  onUploadBg,
  lang,
  onLang,
}: Props) {
  const t = useT();
  const [minutes, setMinutes] = useState({ focus: 0, short: 0, long: 0 });
  const importRef = useRef<HTMLInputElement>(null);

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
      <h2>{t('settingsTitle')}</h2>

      <div className="setting-row">
        <span>{t('settingsLanguage')}</span>
        <select
          className="input slim"
          value={lang}
          onChange={(e) => onLang(e.target.value as Lang)}
          aria-label={t('settingsLanguage')}
        >
          {LANGUAGES.map((l) => (
            <option key={l.id} value={l.id}>{l.label}</option>
          ))}
        </select>
      </div>

      <div className="setting-row">
        <span>{t('settingsChristmas')}</span>
        <label>
          <input
            type="checkbox"
            checked={settings.christmasEnabled}
            onChange={(e) => patch({ christmasEnabled: e.target.checked })}
          />
          {t('settingsChristmasOn')}
        </label>
      </div>

      <div className="setting-row">
        <span>{t('settingsStyle')}</span>
        <div className="seg">
          {(['ring', 'digits'] as TimerStyle[]).map((s) => (
            <button
              key={s}
              className={`btn ${settings.style === s ? 'primary' : ''} slim`}
              onClick={() => patch({ style: s })}
            >
              {s === 'ring' ? t('styleRing') : t('styleDigits')}
            </button>
          ))}
        </div>
      </div>

      <div className="setting-row">
        <span>{t('settingsDurations')}</span>
        <div className="num-row">
          <input
            className="input slim"
            type="number"
            min={1}
            value={minutes.focus}
            onChange={(e) => setDuration('focus', Number(e.target.value))}
            aria-label={t('settingsDurations')}
          />
          <input
            className="input slim"
            type="number"
            min={1}
            value={minutes.short}
            onChange={(e) => setDuration('short', Number(e.target.value))}
            aria-label={t('settingsDurations')}
          />
          <input
            className="input slim"
            type="number"
            min={1}
            value={minutes.long}
            onChange={(e) => setDuration('long', Number(e.target.value))}
            aria-label={t('settingsDurations')}
          />
        </div>
      </div>

      <div className="setting-row">
        <span>{t('settingsSessionsLong')}</span>
        <input
          className="input slim"
          type="number"
          min={1}
          value={settings.sessionsUntilLong}
          onChange={(e) => patch({ sessionsUntilLong: Math.max(1, Number(e.target.value)) })}
          aria-label={t('settingsSessionsLong')}
        />
      </div>

      <div className="setting-row">
        <span>{t('settingsAutoStart')}</span>
        <label>
          <input
            type="checkbox"
            checked={settings.autoStart}
            onChange={(e) => patch({ autoStart: e.target.checked })}
          />
          {t('settingsAutoStartOn')}
        </label>
      </div>

      <div className="setting-row">
        <span>{t('settingsAccent')}</span>
        <div className="swatches">
          {ACCENTS.map((c) => (
            <button
              key={c}
              className={`swatch ${settings.accent === c ? 'active' : ''}`}
              style={{ background: c }}
              onClick={() => patch({ accent: c })}
              aria-label={c}
            />
          ))}
        </div>
      </div>

      <div className="setting-row">
        <span>{t('settingsBackground')}</span>
        <div className="seg">
          <button
            className={`btn ${settings.background === 'patroon' ? 'primary' : ''} slim`}
            onClick={() => patch({ background: 'patroon' })}
          >
            {t('bgPattern')}
          </button>
          <button
            className={`btn ${settings.background === 'afbeelding' ? 'primary' : ''} slim`}
            onClick={() => patch({ background: 'afbeelding' })}
          >
            {t('bgImage')}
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
              aria-label={t('bgImage')}
            />
            {bgUrl && <span className="hint">{t('bgActive')}</span>}
          </div>
        )}
      </div>

      <div className="setting-row">
        <span>{t('settingsAmbient')}</span>
        <select
          className="input slim"
          value={settings.ambient}
          onChange={(e) => patch({ ambient: e.target.value as Ambient })}
          aria-label={t('settingsAmbient')}
        >
          <option value="off">{t('ambientOff')}</option>
          <option value="motes">{t('ambientMotes')}</option>
          <option value="stars">{t('ambientStars')}</option>
          <option value="rain">{t('ambientRain')}</option>
        </select>
      </div>

      <div className="setting-row">
        <span>{t('settingsAlarm')}</span>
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
              {a === 'ping' ? t('alarmPing') : a === 'chime' ? t('alarmChime') : t('alarmBuzz')}
            </button>
          ))}
        </div>
      </div>

      <div className="setting-row danger-zone">
        <button className="btn danger" onClick={onResetToday}>{t('settingsResetToday')}</button>
        <button className="btn" onClick={onExport}>{t('settingsExport')}</button>
        <button className="btn" onClick={() => importRef.current?.click()}>{t('settingsImport')}</button>
        <input
          ref={importRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            if (e.target.files?.[0]) onImport(e.target.files[0]);
            e.target.value = '';
          }}
          aria-label={t('settingsImport')}
        />
      </div>
    </section>
  );
}
