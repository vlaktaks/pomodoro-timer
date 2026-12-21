import { useState } from 'react';
import type { Priority, Task, TaskStatus } from '../types';
import { uid } from '../types';
import { dayKey, formatDuration } from '../lib/timer';

interface Props {
  tasks: Task[];
  onChange: (tasks: Task[]) => void;
  focusTaskId: string | null;
  onFocusTask: (id: string | null) => void;
}

const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: 'open',
  progress: 'bezig',
  done: 'klaar',
};

export default function Tasks({ tasks, onChange, focusTaskId, onFocusTask }: Props) {
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<Priority>('normaal');
  const [due, setDue] = useState('');
  const [labels, setLabels] = useState('');
  const [query, setQuery] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [highOnly, setHighOnly] = useState(false);
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [subtaskDraft, setSubtaskDraft] = useState<Record<string, string>>({});

  const today = dayKey();

  const patch = (id: string, changes: Partial<Task>) =>
    onChange(tasks.map((t) => (t.id === id ? { ...t, ...changes } : t)));

  const addTask = () => {
    const trimmed = title.trim();
    if (!trimmed) return;
    onChange([
      ...tasks,
      {
        id: uid(),
        title: trimmed,
        priority,
        due: due || null,
        subtasks: [],
        labels: labels.split(',').map((l) => l.trim()).filter(Boolean),
        status: 'todo',
        focusedSeconds: 0,
      },
    ]);
    setTitle('');
    setDue('');
    setLabels('');
    setPriority('normaal');
  };

  const addSubtask = (task: Task) => {
    const value = (subtaskDraft[task.id] ?? '').trim();
    if (!value) return;
    patch(task.id, { subtasks: [...task.subtasks, { id: uid(), title: value, done: false }] });
    setSubtaskDraft((d) => ({ ...d, [task.id]: '' }));
  };

  const visible = tasks.filter((t) => {
    const q = query.trim().toLowerCase();
    if (q && !t.title.toLowerCase().includes(q) && !t.labels.some((l) => l.toLowerCase().includes(q))) return false;
    if (openOnly && t.status === 'done') return false;
    if (highOnly && t.priority !== 'hoog') return false;
    if (overdueOnly && !(t.due && t.due < today && t.status !== 'done')) return false;
    return true;
  });

  return (
    <section className="panel">
      <form
        className="task-form"
        onSubmit={(e) => {
          e.preventDefault();
          addTask();
        }}
      >
        <input
          className="input"
          placeholder="Nieuwe taak"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          aria-label="Naam van de nieuwe taak"
        />
        <div className="task-form-row">
          <select
            className="input"
            value={priority}
            onChange={(e) => setPriority(e.target.value as Priority)}
            aria-label="Prioriteit"
          >
            <option value="laag">Laag</option>
            <option value="normaal">Normaal</option>
            <option value="hoog">Hoog</option>
          </select>
          <input
            className="input"
            type="date"
            value={due}
            onChange={(e) => setDue(e.target.value)}
            aria-label="Deadline"
          />
          <input
            className="input"
            placeholder="Labels, comma-gescheiden"
            value={labels}
            onChange={(e) => setLabels(e.target.value)}
            aria-label="Labels"
          />
          <button className="btn primary" type="submit">Toevoegen</button>
        </div>
      </form>

      <div className="task-filters">
        <input
          className="input"
          placeholder="Zoeken"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Taken zoeken"
        />
        <label>
          <input type="checkbox" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} />
          Alleen open
        </label>
        <label>
          <input type="checkbox" checked={highOnly} onChange={(e) => setHighOnly(e.target.checked)} />
          Alleen hoog
        </label>
        <label>
          <input type="checkbox" checked={overdueOnly} onChange={(e) => setOverdueOnly(e.target.checked)} />
          Alleen verlopen
        </label>
      </div>

      <ul className="task-list">
        {visible.length === 0 && <li className="empty">Geen taken. Voeg hierboven je eerste taak toe.</li>}
        {visible.map((t) => {
          const overdue = t.due !== null && t.due < today && t.status !== 'done';
          const focused = focusTaskId === t.id;
          return (
            <li key={t.id} className={`task-item ${overdue ? 'overdue' : ''} ${focused ? 'focused' : ''}`}>
              <div className="task-head">
                {editingId === t.id ? (
                  <input
                    className="input slim"
                    value={editTitle}
                    autoFocus
                    onChange={(e) => setEditTitle(e.target.value)}
                    onBlur={() => {
                      if (editTitle.trim()) patch(t.id, { title: editTitle.trim() });
                      setEditingId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && editTitle.trim()) {
                        patch(t.id, { title: editTitle.trim() });
                        setEditingId(null);
                      }
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                    aria-label="Taamnaam bewerken"
                  />
                ) : (
                  <span className="task-title">{t.title}</span>
                )}
                <select
                  className="input slim"
                  value={t.status}
                  onChange={(e) => patch(t.id, { status: e.target.value as TaskStatus })}
                  aria-label="Status van hun taak"
                >
                  <option value="todo">{STATUS_LABEL.todo}</option>
                  <option value="progress">{STATUS_LABEL.progress}</option>
                  <option value="done">{STATUS_LABEL.done}</option>
                </select>
                <select
                  className="input slim"
                  value={t.priority}
                  onChange={(e) => patch(t.id, { priority: e.target.value as Priority })}
                  aria-label="Prioriteit van hun taak"
                >
                  <option value="laag">Laag</option>
                  <option value="normaal">Normaal</option>
                  <option value="hoog">Hoog</option>
                </select>
                <input
                  className="input slim"
                  type="date"
                  value={t.due ?? ''}
                  onChange={(e) => patch(t.id, { due: e.target.value || null })}
                  aria-label="Deadline van hun taak"
                />
                <button
                  className="btn ghost slim"
                  onClick={() => {
                    setEditingId(t.id);
                    setEditTitle(t.title);
                  }}
                >
                  Hernoem
                </button>
                <button
                  className="btn ghost danger slim"
                  onClick={() => onChange(tasks.filter((x) => x.id !== t.id))}
                >
                  Verwijderen
                </button>
              </div>

              <div className="task-meta">
                {t.labels.map((l) => (
                  <span key={l} className="chip">{l}</span>
                ))}
                {t.due && (
                  <span className={`chip ${overdue ? 'chip-alert' : ''}`}>deadline {t.due}</span>
                )}
                <span className="chip chip-focus">{formatDuration(t.focusedSeconds)} gefocust</span>
                <button
                  className={`btn ${focused ? 'primary' : ''} slim`}
                  onClick={() => onFocusTask(focused ? null : t.id)}
                >
                  {focused ? 'Focussen stoppen' : 'Focussen op deze taak'}
                </button>
              </div>

              <ul className="subtasks">
                {t.subtasks.map((s) => (
                  <li key={s.id}>
                    <label>
                      <input
                        type="checkbox"
                        checked={s.done}
                        onChange={(e) =>
                          patch(t.id, {
                            subtasks: t.subtasks.map((x) => (x.id === s.id ? { ...x, done: e.target.checked } : x)),
                          })
                        }
                      />
                      {s.title}
                    </label>
                    <button
                      className="btn ghost tiny"
                      onClick={() => patch(t.id, { subtasks: t.subtasks.filter((x) => x.id !== s.id) })}
                      aria-label={`Subtaak ${s.title} verwijderen`}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
              <form
                className="subtask-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  addSubtask(t);
                }}
              >
                <input
                  className="input slim"
                  placeholder="Subtaak toevoegen"
                  value={subtaskDraft[t.id] ?? ''}
                  onChange={(e) => setSubtaskDraft((d) => ({ ...d, [t.id]: e.target.value }))}
                  aria-label={`Subtaak toevoegen aan ${t.title}`}
                />
                <button className="btn ghost tiny" type="submit">+</button>
              </form>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
