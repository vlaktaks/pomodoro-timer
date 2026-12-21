import { useState } from 'react';
import type { Priority, Task, TaskStatus } from '../types';
import { uid } from '../types';
import { dayKey, formatDuration } from '../lib/timer';
import { useT } from '../lib/lang';
import type { TKey } from '../lib/i18n';

interface Props {
  tasks: Task[];
  onChange: (tasks: Task[]) => void;
  focusTaskId: string | null;
  onFocusTask: (id: string | null) => void;
}

const STATUS_KEY: Record<TaskStatus, TKey> = {
  todo: 'statusOpen',
  progress: 'statusProgress',
  done: 'statusDone',
};

const PRIORITY_KEY: Record<Priority, TKey> = {
  laag: 'prioLow',
  normaal: 'prioNormal',
  hoog: 'prioHigh',
};

export default function Tasks({ tasks, onChange, focusTaskId, onFocusTask }: Props) {
  const t = useT();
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
    onChange(tasks.map((task) => (task.id === id ? { ...task, ...changes } : task)));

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

  const visible = tasks.filter((task) => {
    const q = query.trim().toLowerCase();
    if (q && !task.title.toLowerCase().includes(q) && !task.labels.some((l) => l.toLowerCase().includes(q))) return false;
    if (openOnly && task.status === 'done') return false;
    if (highOnly && task.priority !== 'hoog') return false;
    if (overdueOnly && !(task.due && task.due < today && task.status !== 'done')) return false;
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
          placeholder={t('taskPlaceholder')}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          aria-label={t('taskPlaceholder')}
        />
        <div className="task-form-row">
          <select
            className="input"
            value={priority}
            onChange={(e) => setPriority(e.target.value as Priority)}
            aria-label={t('taskPriority')}
          >
            {(Object.keys(PRIORITY_KEY) as Priority[]).map((p) => (
              <option key={p} value={p}>{t(PRIORITY_KEY[p])}</option>
            ))}
          </select>
          <input
            className="input"
            type="date"
            value={due}
            onChange={(e) => setDue(e.target.value)}
            aria-label={t('taskDue')}
          />
          <input
            className="input"
            placeholder={t('taskLabels')}
            value={labels}
            onChange={(e) => setLabels(e.target.value)}
            aria-label={t('taskLabels')}
          />
          <button className="btn primary" type="submit">{t('taskAdd')}</button>
        </div>
      </form>

      <div className="task-filters">
        <input
          className="input"
          placeholder={t('taskSearch')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label={t('taskSearch')}
        />
        <label>
          <input type="checkbox" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} />
          {t('filterOpen')}
        </label>
        <label>
          <input type="checkbox" checked={highOnly} onChange={(e) => setHighOnly(e.target.checked)} />
          {t('filterHigh')}
        </label>
        <label>
          <input type="checkbox" checked={overdueOnly} onChange={(e) => setOverdueOnly(e.target.checked)} />
          {t('filterOverdue')}
        </label>
      </div>

      <ul className="task-list">
        {visible.length === 0 && <li className="empty">{t('taskEmpty')}</li>}
        {visible.map((task) => {
          const overdue = task.due !== null && task.due < today && task.status !== 'done';
          const focused = focusTaskId === task.id;
          return (
            <li key={task.id} className={`task-item ${overdue ? 'overdue' : ''} ${focused ? 'focused' : ''}`}>
              <div className="task-head">
                {editingId === task.id ? (
                  <input
                    className="input slim"
                    value={editTitle}
                    autoFocus
                    onChange={(e) => setEditTitle(e.target.value)}
                    onBlur={() => {
                      if (editTitle.trim()) patch(task.id, { title: editTitle.trim() });
                      setEditingId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && editTitle.trim()) {
                        patch(task.id, { title: editTitle.trim() });
                        setEditingId(null);
                      }
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                    aria-label={t('taskRename')}
                  />
                ) : (
                  <span className="task-title">{task.title}</span>
                )}
                <select
                  className="input slim"
                  value={task.status}
                  onChange={(e) => patch(task.id, { status: e.target.value as TaskStatus })}
                  aria-label={t('statusOpen')}
                >
                  {(Object.keys(STATUS_KEY) as TaskStatus[]).map((s) => (
                    <option key={s} value={s}>{t(STATUS_KEY[s])}</option>
                  ))}
                </select>
                <select
                  className="input slim"
                  value={task.priority}
                  onChange={(e) => patch(task.id, { priority: e.target.value as Priority })}
                  aria-label={t('taskPriority')}
                >
                  {(Object.keys(PRIORITY_KEY) as Priority[]).map((p) => (
                    <option key={p} value={p}>{t(PRIORITY_KEY[p])}</option>
                  ))}
                </select>
                <input
                  className="input slim"
                  type="date"
                  value={task.due ?? ''}
                  onChange={(e) => patch(task.id, { due: e.target.value || null })}
                  aria-label={t('taskDue')}
                />
                <button
                  className="btn ghost slim"
                  onClick={() => {
                    setEditingId(task.id);
                    setEditTitle(task.title);
                  }}
                >
                  {t('taskRename')}
                </button>
                <button
                  className="btn ghost danger slim"
                  onClick={() => {
                    if (focusTaskId === task.id) onFocusTask(null);
                    onChange(tasks.filter((x) => x.id !== task.id));
                  }}
                >
                  {t('taskDelete')}
                </button>
              </div>

              <div className="task-meta">
                {task.labels.map((l) => (
                  <span key={l} className="chip">{l}</span>
                ))}
                {task.due && (
                  <span className={`chip ${overdue ? 'chip-alert' : ''}`}>{t('taskDue')} {task.due}</span>
                )}
                <span className="chip chip-focus">{formatDuration(task.focusedSeconds)} {t('taskFocused')}</span>
                <button
                  className={`btn ${focused ? 'primary' : ''} slim`}
                  onClick={() => onFocusTask(focused ? null : task.id)}
                >
                  {focused ? t('taskFocusStop') : t('taskFocus')}
                </button>
              </div>

              <ul className="subtasks">
                {task.subtasks.map((s) => (
                  <li key={s.id}>
                    <label>
                      <input
                        type="checkbox"
                        checked={s.done}
                        onChange={(e) =>
                          patch(task.id, {
                            subtasks: task.subtasks.map((x) => (x.id === s.id ? { ...x, done: e.target.checked } : x)),
                          })
                        }
                      />
                      {s.title}
                    </label>
                    <button
                      className="btn ghost tiny"
                      onClick={() => patch(task.id, { subtasks: task.subtasks.filter((x) => x.id !== s.id) })}
                      aria-label={`${s.title} ×`}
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
                  addSubtask(task);
                }}
              >
                <input
                  className="input slim"
                  placeholder={t('subtaskAdd')}
                  value={subtaskDraft[task.id] ?? ''}
                  onChange={(e) => setSubtaskDraft((d) => ({ ...d, [task.id]: e.target.value }))}
                  aria-label={t('subtaskAdd')}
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
