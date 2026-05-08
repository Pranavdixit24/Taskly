import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../api';
import TaskModal from '../components/TaskModal';
import MemberModal from '../components/MemberModal';

const statusLabel = { todo: 'To Do', in_progress: 'In Progress', done: 'Done' };
const priorityLabel = { low: 'Low', medium: 'Medium', high: 'High' };

function isOverdue(due_date, status) {
  return due_date && new Date(due_date) < new Date() && status !== 'done';
}

function formatDate(d) {
  if (!d) return null;
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function ProjectDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [taskModal, setTaskModal] = useState(null); // null | 'create' | task object
  const [memberModal, setMemberModal] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadData();
  }, [id]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [proj, taskList] = await Promise.all([
        api.projects.get(id),
        api.tasks.list(id),
      ]);
      setProject(proj);
      setTasks(taskList);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const isAdmin = project?.role === 'admin';

  const handleDeleteProject = async () => {
    if (!confirm('Delete this project and all its tasks? This cannot be undone.')) return;
    try {
      await api.projects.delete(id);
      navigate('/projects');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleTaskCreated = (task) => {
    setTasks([task, ...tasks]);
    setTaskModal(null);
  };

  const handleTaskUpdated = (updated) => {
    setTasks(tasks.map((t) => (t.id === updated.id ? updated : t)));
    setTaskModal(null);
  };

  const handleTaskDeleted = async (taskId) => {
    if (!confirm('Delete this task?')) return;
    try {
      await api.tasks.delete(taskId);
      setTasks(tasks.filter((t) => t.id !== taskId));
      setTaskModal(null);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleMemberAdded = (member) => {
    setProject({ ...project, members: [...project.members, member] });
  };

  const handleMemberRemoved = async (memberId) => {
    if (!confirm('Remove this member from the project?')) return;
    try {
      await api.members.remove(id, memberId);
      setProject({ ...project, members: project.members.filter((m) => m.id !== memberId) });
    } catch (err) {
      alert(err.message);
    }
  };

  const filteredTasks = filter === 'all' ? tasks : tasks.filter((t) => t.status === filter);

  if (loading) return <div className="loading"><div className="spinner" />Loading project...</div>;
  if (error) return <div className="page"><div className="alert alert-error">{error}</div></div>;

  return (
    <div className="page">
      {/* Header */}
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/projects')}>← Back</button>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="page-title">{project.name}</div>
              <span className={`badge badge-${project.role}`}>{project.role}</span>
            </div>
            {project.description && (
              <div className="page-subtitle">{project.description}</div>
            )}
          </div>
        </div>
        {isAdmin && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-danger btn-sm" onClick={handleDeleteProject}>Delete Project</button>
          </div>
        )}
      </div>

      {/* Members Section */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <span className="card-title">Team Members ({project.members?.length})</span>
          {isAdmin && (
            <button className="btn btn-primary btn-sm" onClick={() => setMemberModal(true)}>
              + Add Member
            </button>
          )}
        </div>
        <div className="card-body">
          <div className="members-list">
            {project.members?.map((member) => (
              <div key={member.id} className="member-item">
                <div className="avatar" style={{ width: 32, height: 32, fontSize: '.75rem' }}>
                  {member.name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)}
                </div>
                <div className="member-info">
                  <div className="member-name">{member.name} {member.id === user.id && <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(you)</span>}</div>
                  <div className="member-email">{member.email}</div>
                </div>
                <span className={`badge badge-${member.role}`}>{member.role}</span>
                {isAdmin && member.id !== user.id && (
                  <button
                    className="btn btn-ghost btn-sm"
                    style={{ color: 'var(--danger)', borderColor: 'var(--danger)' }}
                    onClick={() => handleMemberRemoved(member.id)}
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tasks Section */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">Tasks ({tasks.length})</span>
          {isAdmin && (
            <button className="btn btn-primary btn-sm" onClick={() => setTaskModal('create')}>
              + Add Task
            </button>
          )}
        </div>
        <div className="card-body">
          <div className="filters">
            {['all', 'todo', 'in_progress', 'done'].map((f) => (
              <button
                key={f}
                className={`filter-btn${filter === f ? ' active' : ''}`}
                onClick={() => setFilter(f)}
              >
                {f === 'all' ? 'All' : statusLabel[f]}
                {' '}
                <span style={{ opacity: .7 }}>
                  ({f === 'all' ? tasks.length : tasks.filter((t) => t.status === f).length})
                </span>
              </button>
            ))}
          </div>

          {filteredTasks.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">📋</div>
              <h3>No tasks</h3>
              <p>{isAdmin ? 'Create the first task for this project.' : 'No tasks in this category.'}</p>
            </div>
          ) : (
            <div className="task-list">
              {filteredTasks.map((task) => {
                const overdue = isOverdue(task.due_date, task.status);
                return (
                  <div
                    key={task.id}
                    className="task-item"
                    style={{ cursor: 'pointer' }}
                    onClick={() => setTaskModal(task)}
                  >
                    <span className={`status-dot ${task.status}`} />
                    <div className="task-item-left">
                      <div className="task-title">{task.title}</div>
                      <div className="task-meta">
                        {task.assigned_to_name && (
                          <span className="task-meta-text">👤 {task.assigned_to_name}</span>
                        )}
                        {task.due_date && (
                          <span className={`task-meta-text${overdue ? ' overdue' : ''}`}>
                            · 📅 {overdue ? 'Overdue · ' : ''}{formatDate(task.due_date)}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="task-item-right">
                      <span className={`badge badge-${task.priority}`}>{priorityLabel[task.priority]}</span>
                      <span className={`badge badge-${task.status}`}>{statusLabel[task.status]}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {taskModal && (
        <TaskModal
          task={taskModal === 'create' ? null : taskModal}
          projectId={id}
          members={project.members}
          isAdmin={isAdmin}
          currentUserId={user.id}
          onClose={() => setTaskModal(null)}
          onCreate={handleTaskCreated}
          onUpdate={handleTaskUpdated}
          onDelete={handleTaskDeleted}
        />
      )}

      {memberModal && (
        <MemberModal
          projectId={id}
          onClose={() => setMemberModal(false)}
          onAdd={handleMemberAdded}
        />
      )}
    </div>
  );
}
