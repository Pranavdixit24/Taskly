import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import ProjectModal from '../components/ProjectModal';

export default function Projects() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    loadProjects();
  }, []);

  const loadProjects = () => {
    api.projects.list()
      .then(setProjects)
      .finally(() => setLoading(false));
  };

  const handleCreate = (project) => {
    setProjects([project, ...projects]);
    setShowModal(false);
  };

  if (loading) return <div className="loading"><div className="spinner" />Loading projects...</div>;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <div className="page-title">Projects</div>
          <div className="page-subtitle">{projects.length} project{projects.length !== 1 ? 's' : ''} you're a part of</div>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          + New Project
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="card">
          <div className="card-body">
            <div className="empty-state">
              <div className="empty-state-icon">📁</div>
              <h3>No projects yet</h3>
              <p>Create your first project to get started.</p>
              <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={() => setShowModal(true)}>
                Create Project
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="projects-grid">
          {projects.map((project) => (
            <Link key={project.id} to={`/projects/${project.id}`} className="project-card">
              <div className="project-card-header">
                <div className="project-name">{project.name}</div>
                <span className={`badge badge-${project.role}`}>{project.role}</span>
              </div>
              <div className="project-desc">{project.description || 'No description'}</div>
              <div className="project-meta">
                <span>📋 {project.task_count} tasks</span>
                <span>👥 {project.member_count} members</span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {showModal && (
        <ProjectModal
          onClose={() => setShowModal(false)}
          onCreate={handleCreate}
        />
      )}
    </div>
  );
}
