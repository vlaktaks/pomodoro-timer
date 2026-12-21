import type { Ambient } from '../types';

// Decorative particle layer; hidden entirely under prefers-reduced-motion (see CSS).
export default function AmbientLayer({ kind }: { kind: Ambient }) {
  if (kind === 'off') return null;
  const count = kind === 'rain' ? 40 : kind === 'stars' ? 50 : 20;
  return (
    <div className={`ambient ambient-${kind}`} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          style={{
            left: `${(i * 37) % 100}%`,
            top: kind === 'stars' ? `${(i * 23) % 90}vh` : undefined,
            animationDelay: `${-(i % 13)}s`,
            animationDuration: `${7 + (i % 9)}s`,
          }}
        />
      ))}
    </div>
  );
}
