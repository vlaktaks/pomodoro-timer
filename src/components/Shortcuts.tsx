import { useT } from '../lib/lang';
import type { TKey } from '../lib/i18n';

interface Props {
  open: boolean;
  onClose: () => void;
}

const KEYS_HELP: [string, TKey][] = [
  ['Spatie', 'shortcutSpace'],
  ['1', 'shortcutModeFocus'],
  ['2', 'shortcutModeShort'],
  ['3', 'shortcutModeLong'],
  ['?', 'shortcutHelp'],
  ['Esc', 'shortcutEsc'],
];

export default function Shortcuts({ open, onClose }: Props) {
  const t = useT();
  if (!open) return null;
  return (
    <div className="overlay" onClick={onClose}>
      <div className="panel modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={t('shortcutsTitle')}>
        <h2>{t('shortcutsTitle')}</h2>
        <dl className="shortcut-list">
          {KEYS_HELP.map(([key, labelKey]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{t(labelKey)}</dd>
            </div>
          ))}
        </dl>
        <button className="btn" onClick={onClose}>{t('close')}</button>
      </div>
    </div>
  );
}
