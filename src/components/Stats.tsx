import type { DayRecord, Task } from '../types';
import { formatDuration, focusedSecondsForDays, perDay } from '../lib/timer';
import { useT } from '../lib/lang';

interface Props {
  history: Record<string, DayRecord>;
  tasks: Task[];
  today: string;
}

export default function Stats({ history, tasks, today }: Props) {
  const t = useT();
  const days = perDay(history, today, 7);
  const max = Math.max(1, ...days.map((d) => d.seconds));
  const byTask = [...tasks].sort((a, b) => b.focusedSeconds - a.focusedSeconds);

  return (
    <section className="panel">
      <h2>{t('statsTitle')}</h2>
      <div className="stat-grid">
        <div className="stat">
          <span className="stat-value">{formatDuration(history[today]?.focusedSeconds ?? 0)}</span>
          <span className="stat-label">{t('statsToday')}</span>
        </div>
        <div className="stat">
          <span className="stat-value">{formatDuration(focusedSecondsForDays(history, today, 7))}</span>
          <span className="stat-label">{t('stats7')}</span>
        </div>
        <div className="stat">
          <span className="stat-value">{formatDuration(focusedSecondsForDays(history, today, 30))}</span>
          <span className="stat-label">{t('stats30')}</span>
        </div>
      </div>

      <h3>{t('statsPerDay')}</h3>
      <div className="bars" role="img" aria-label={t('statsPerDay')}>
        {days.map((d) => (
          <div key={d.key} className="bar" title={`${d.key}: ${formatDuration(d.seconds)}`}>
            <div className="bar-fill" style={{ height: `${Math.round((d.seconds / max) * 100)}%` }} />
          </div>
        ))}
      </div>

      <h3>{t('statsPerTask')}</h3>
      {byTask.length === 0 ? (
        <p className="empty">{t('statsEmpty')}</p>
      ) : (
        <ul className="task-stats">
          {byTask.map((task) => (
            <li key={task.id}>
              <span>{task.title}</span>
              <span className="chip chip-focus">{formatDuration(task.focusedSeconds)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
