const express = require('express');
const { pool } = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();

const isProjectAdmin = async (projectId, userId) => {
  const r = await pool.query(
    'SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2',
    [projectId, userId]
  );
  return r.rows[0]?.role === 'admin';
};

const isProjectMember = async (projectId, userId) => {
  const r = await pool.query(
    'SELECT id FROM project_members WHERE project_id = $1 AND user_id = $2',
    [projectId, userId]
  );
  return r.rows.length > 0;
};

// Get all projects for user
router.get('/', auth, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT p.*, pm.role, u.name as creator_name,
        (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id)::int as task_count,
        (SELECT COUNT(*) FROM project_members pm2 WHERE pm2.project_id = p.id)::int as member_count
      FROM projects p
      JOIN project_members pm ON p.id = pm.project_id
      LEFT JOIN users u ON p.created_by = u.id
      WHERE pm.user_id = $1
      ORDER BY p.created_at DESC
    `, [req.user.id]);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create project
router.post('/', auth, async (req, res) => {
  const { name, description } = req.body;
  if (!name) return res.status(400).json({ error: 'Project name is required' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const projectResult = await client.query(
      'INSERT INTO projects (name, description, created_by) VALUES ($1, $2, $3) RETURNING *',
      [name, description || null, req.user.id]
    );
    const project = projectResult.rows[0];
    await client.query(
      'INSERT INTO project_members (project_id, user_id, role) VALUES ($1, $2, $3)',
      [project.id, req.user.id, 'admin']
    );
    await client.query('COMMIT');
    res.status(201).json({ ...project, role: 'admin', task_count: 0, member_count: 1 });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  } finally {
    client.release();
  }
});

// Get project details with members
router.get('/:id', auth, async (req, res) => {
  try {
    if (!await isProjectMember(req.params.id, req.user.id))
      return res.status(403).json({ error: 'Access denied' });

    const projectResult = await pool.query(`
      SELECT p.*, pm.role, u.name as creator_name
      FROM projects p
      JOIN project_members pm ON p.id = pm.project_id
      LEFT JOIN users u ON p.created_by = u.id
      WHERE p.id = $1 AND pm.user_id = $2
    `, [req.params.id, req.user.id]);

    if (projectResult.rows.length === 0)
      return res.status(404).json({ error: 'Project not found' });

    const membersResult = await pool.query(`
      SELECT u.id, u.name, u.email, pm.role, pm.joined_at
      FROM users u
      JOIN project_members pm ON u.id = pm.user_id
      WHERE pm.project_id = $1
      ORDER BY pm.joined_at ASC
    `, [req.params.id]);

    res.json({ ...projectResult.rows[0], members: membersResult.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update project (admin only)
router.put('/:id', auth, async (req, res) => {
  try {
    if (!await isProjectAdmin(req.params.id, req.user.id))
      return res.status(403).json({ error: 'Admin access required' });

    const { name, description } = req.body;
    const result = await pool.query(
      'UPDATE projects SET name = COALESCE($1, name), description = COALESCE($2, description), updated_at = NOW() WHERE id = $3 RETURNING *',
      [name, description, req.params.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete project (admin only)
router.delete('/:id', auth, async (req, res) => {
  try {
    if (!await isProjectAdmin(req.params.id, req.user.id))
      return res.status(403).json({ error: 'Admin access required' });

    await pool.query('DELETE FROM projects WHERE id = $1', [req.params.id]);
    res.json({ message: 'Project deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Add member (admin only)
router.post('/:id/members', auth, async (req, res) => {
  try {
    if (!await isProjectAdmin(req.params.id, req.user.id))
      return res.status(403).json({ error: 'Admin access required' });

    const { email, role = 'member' } = req.body;
    if (!email) return res.status(400).json({ error: 'Email is required' });

    const userResult = await pool.query('SELECT id, name, email FROM users WHERE email = $1', [email]);
    if (userResult.rows.length === 0)
      return res.status(404).json({ error: 'User not found' });

    const user = userResult.rows[0];
    const existing = await pool.query(
      'SELECT id FROM project_members WHERE project_id = $1 AND user_id = $2',
      [req.params.id, user.id]
    );
    if (existing.rows.length > 0)
      return res.status(400).json({ error: 'User is already a member' });

    await pool.query(
      'INSERT INTO project_members (project_id, user_id, role) VALUES ($1, $2, $3)',
      [req.params.id, user.id, role]
    );
    res.status(201).json({ ...user, role });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update member role (admin only)
router.put('/:id/members/:userId', auth, async (req, res) => {
  try {
    if (!await isProjectAdmin(req.params.id, req.user.id))
      return res.status(403).json({ error: 'Admin access required' });

    const { role } = req.body;
    if (!['admin', 'member'].includes(role))
      return res.status(400).json({ error: 'Invalid role' });

    await pool.query(
      'UPDATE project_members SET role = $1 WHERE project_id = $2 AND user_id = $3',
      [role, req.params.id, req.params.userId]
    );
    res.json({ message: 'Role updated' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Remove member (admin only)
router.delete('/:id/members/:userId', auth, async (req, res) => {
  try {
    if (!await isProjectAdmin(req.params.id, req.user.id))
      return res.status(403).json({ error: 'Admin access required' });

    if (parseInt(req.params.userId) === req.user.id) {
      const adminCount = await pool.query(
        "SELECT COUNT(*) FROM project_members WHERE project_id = $1 AND role = 'admin'",
        [req.params.id]
      );
      if (parseInt(adminCount.rows[0].count) <= 1)
        return res.status(400).json({ error: 'Cannot remove the only admin' });
    }

    await pool.query(
      'DELETE FROM project_members WHERE project_id = $1 AND user_id = $2',
      [req.params.id, req.params.userId]
    );
    res.json({ message: 'Member removed' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get tasks for a project
router.get('/:id/tasks', auth, async (req, res) => {
  try {
    if (!await isProjectMember(req.params.id, req.user.id))
      return res.status(403).json({ error: 'Access denied' });

    const result = await pool.query(`
      SELECT t.*,
        u.name as assigned_to_name, u.email as assigned_to_email,
        c.name as created_by_name
      FROM tasks t
      LEFT JOIN users u ON t.assigned_to = u.id
      LEFT JOIN users c ON t.created_by = c.id
      WHERE t.project_id = $1
      ORDER BY t.created_at DESC
    `, [req.params.id]);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create task (admin only)
router.post('/:id/tasks', auth, async (req, res) => {
  try {
    if (!await isProjectAdmin(req.params.id, req.user.id))
      return res.status(403).json({ error: 'Admin access required' });

    const { title, description, priority = 'medium', assigned_to, due_date } = req.body;
    if (!title) return res.status(400).json({ error: 'Task title is required' });

    if (assigned_to && !await isProjectMember(req.params.id, assigned_to))
      return res.status(400).json({ error: 'Assignee must be a project member' });

    const result = await pool.query(`
      INSERT INTO tasks (project_id, title, description, priority, assigned_to, due_date, created_by)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `, [req.params.id, title, description || null, priority, assigned_to || null, due_date || null, req.user.id]);

    const task = result.rows[0];
    if (task.assigned_to) {
      const userResult = await pool.query('SELECT name, email FROM users WHERE id = $1', [task.assigned_to]);
      task.assigned_to_name = userResult.rows[0]?.name;
      task.assigned_to_email = userResult.rows[0]?.email;
    }
    task.created_by_name = (await pool.query('SELECT name FROM users WHERE id = $1', [req.user.id])).rows[0]?.name;
    res.status(201).json(task);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
