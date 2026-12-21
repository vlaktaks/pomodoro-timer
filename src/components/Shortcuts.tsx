interface Props {
  open: boolean;
  onClose: () => void;
}

const KEYS_HELP: [string, string][] = [
  ['Spatie', 'Start of pauze'],
  ['1', 'Modus Focus'],
  ['2', 'Modus Korte pauze'],
  ['3', 'Modus Lange pauze'],
  ['?', 'Deze help openen/sluiten'],
  ['Esc', 'Sluit overlays'],
];

export default function Shortcuts({ open, onClose }: Props) {
  if (!open) return null;
  return (
    <div className="overlay" onClick={onClose}>
      <div className="panel modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Sneltoetsen">
        <h2>Sneltoetsen</h2>
        <dl className="shortcut-list">
          {KEYS_HELP.map(([key, desc]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{desc}</dd>
            </div>
          ))}
        </dl>
        <button className="btn" onClick={onClose}>Sluiten</button>
      </div>
    </div>
  );
}
