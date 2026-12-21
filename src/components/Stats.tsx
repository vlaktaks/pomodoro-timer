import type { DayRecord, Task } from '../types';
import { formatDuration, focusedSecondsForDays, perDay } from '../lib/timer';

interface Props {
  history: Record<string, DayRecord>;
  tasks: Task[];
  today: string;
}

export default function Stats({ history, tasks, today }: Props) {
  const days = perDay(history, today, 7);
  const max = Math.max(1, ...days.map((d) => d.seconds));
  const byTask = [...tasks].sort((a, b) => b.focusedSeconds - a.focusedSeconds);

  return (
    <section className="panel">
      <h2>Statistieken</h2>
      <div className="stat-grid">
        <div className="stat">
          <span className="stat-value">{formatDuration(history[today]?.focusedSeconds ?? 0)}</span>
          <span className="stat-label">vandaag</span>
        </div>
        <div className="stat">
          <span className="stat-value">{formatDuration(focusedSecondsForDays(history, today, 7))}</span>
          <span className="stat-label">laatste 7 dagen</span>
        </div>
        <div className="stat">
          <span className="stat-value">{formatDuration(focusedSecondsForDays(history, today, 30))}</span>
          <span className="stat-label">laatste 30 dagen</span>
        </div>
      </div>

      <h3>Per dag (7 dagen)</h3>
      <div className="bars" role="img" aria-label="Gefocuste tijd per dag, laatste 7 dagen">
        {days.map((d) => (
          <div key={d.key} className="bar" title={`${d.key}: ${formatDuration(d.seconds)}`}>
            <div className="bar-fill" style={{ height: `${Math.round((d.seconds / max) * 100)}%` }} />
          </div>
        ))}
      </div>

      <h3>Per taak</h3>
      {byTask.length === 0 ? (
        <p className="empty">Nog geen taken met gefocuste tijd.</p>
      ) : (
        <ul className="task-stats">
          {byTask.map((t) => (
            <li key={t.id}>
              <span>{t.title}</span>
              <span className="chip chip-focus">{formatDuration(t.focusedSeconds)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
