// Falling snow for the Christmas theme. Pure CSS animation, no assets; hidden
// under prefers-reduced-motion (see index.css). pointer-events: none so it never
// blocks clicks (same trap as the background layer).
export default function SnowLayer() {
  const count = 40;
  return (
    <div className="snow" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          style={{
            left: `${(i * 37) % 100}%`,
            animationDelay: `${-(i % 13)}s`,
            animationDuration: `${6 + (i % 8)}s`,
          }}
        />
      ))}
    </div>
  );
}
