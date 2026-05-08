import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../api';

const statusLabel = { todo: 'To Do', in_progress: 'In Progress', done: 'Done' };

function isOverdue(due_date, status) {
  return due_date && new Date(due_date) < new Date() && status !== 'done';
}

function formatDate(d) {
  if (!d) return null;
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 18) return 'afternoon';
  return 'evening';
}

const TaskIcon = () => (
  <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <path d="M9 11l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const BoltIcon = () => (
  <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
    <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" strokeLinejoin="round" />
  </svg>
);
const AlertIcon = () => (
  <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="10" />
    <path d="M12 8v4M12 16h.01" strokeLinecap="round" />
  </svg>
);
const FolderIcon = () => (
  <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
    <path d="M3 7a2 2 0 012-2h3l2 2h9a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />
  </svg>
);

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.dashboard.get()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loading"><div className="spinner" />Loading dashboard...</div>;

  const stats = [
    {
      label: 'My Tasks',
      value: data?.totalTasks ?? 0,
      icon: <TaskIcon />,
      accent: '#6366f1',
      accentSoft: 'rgba(99,102,241,.1)',
    },
    {
      label: 'In Progress',
      value: data?.tasksByStatus?.in_progress ?? 0,
      icon: <BoltIcon />,
      accent: '#3b82f6',
      accentSoft: 'rgba(59,130,246,.1)',
    },
    {
      label: 'Overdue',
      value: data?.overdueTasks ?? 0,
      icon: <AlertIcon />,
      accent: '#ef4444',
      accentSoft: 'rgba(239,68,68,.1)',
    },
    {
      label: 'Projects',
      value: data?.totalProjects ?? 0,
      icon: <FolderIcon />,
      accent: '#10b981',
      accentSoft: 'rgba(16,185,129,.1)',
    },
  ];

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <div className="page-title">Good {getGreeting()}, {user?.name?.split(' ')[0]}</div>
          <div className="page-subtitle">Here's what's on your plate today.</div>
        </div>
      </div>

      <div className="stats-grid">
        {stats.map((s) => (
          <div
            key={s.label}
            className="stat-card"
            style={{ '--accent': s.accent, '--accent-soft': s.accentSoft }}
          >
            <div className="stat-icon">{s.icon}</div>
            <div className="stat-label">{s.label}</div>
            <div className="stat-value">{s.value}</div>
          </div>
        ))}
      </div>

      <div className="two-col">
        <div className="card">
          <div className="card-header">
            <span className="card-title">Recent activity</span>
            <Link to="/projects" className="btn btn-ghost btn-sm">View all</Link>
          </div>
          <div className="card-body">
            {data?.recentTasks?.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">📭</div>
                <h3>No tasks yet</h3>
                <p>Tasks assigned to you will appear here.</p>
              </div>
            ) : (
              <div className="task-list">
                {data?.recentTasks?.map((task) => (
                  <div key={task.id} className="task-item">
                    <span className={`status-dot ${task.status}`} />
                    <div className="task-item-left">
                      <div className="task-title">{task.title}</div>
                      <div className="task-meta">
                        <span className="task-meta-text">{task.project_name}</span>
                        {task.due_date && (
                          <span className={`task-meta-text${isOverdue(task.due_date, task.status) ? ' overdue' : ''}`}>
                            · {isOverdue(task.due_date, task.status) ? 'Overdue' : formatDate(task.due_date)}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className={`badge badge-${task.status}`}>{statusLabel[task.status]}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <span className="card-title">Due this week</span>
          </div>
          <div className="card-body">
            {data?.upcomingTasks?.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">✨</div>
                <h3>You're all caught up</h3>
                <p>No tasks due in the next 7 days.</p>
              </div>
            ) : (
              <div className="task-list">
                {data?.upcomingTasks?.map((task) => (
                  <div key={task.id} className="task-item">
                    <span className={`status-dot ${task.status}`} />
                    <div className="task-item-left">
                      <div className="task-title">{task.title}</div>
                      <div className="task-meta">
                        <span className="task-meta-text">{task.project_name}</span>
                      </div>
                    </div>
                    <span className="task-meta-text" style={{ flexShrink: 0 }}>
                      {formatDate(task.due_date)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <div className="card-header"><span className="card-title">Task progress</span></div>
        <div className="card-body">
          <div style={{ display: 'flex', gap: 32, flexWrap: 'wrap' }}>
            {[
              { key: 'todo', label: 'To Do', color: 'var(--text-muted)' },
              { key: 'in_progress', label: 'In Progress', color: 'var(--primary)' },
              { key: 'done', label: 'Done', color: 'var(--success)' },
            ].map(({ key, label, color }) => {
              const val = data?.tasksByStatus?.[key] ?? 0;
              const total = data?.totalTasks || 1;
              const pct = Math.round((val / total) * 100);
              return (
                <div key={key} style={{ flex: '1 1 200px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: '.82rem' }}>
                    <span style={{ color: 'var(--text-muted)' }}>{label}</span>
                    <span style={{ fontWeight: 600, color: 'var(--text)' }}>{val}</span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${pct}%`, background: color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
