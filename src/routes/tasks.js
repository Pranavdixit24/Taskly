const express = require('express');
const { pool } = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();

// Update task
router.put('/:id', auth, async (req, res) => {
  try {
    const taskResult = await pool.query('SELECT * FROM tasks WHERE id = $1', [req.params.id]);
    if (taskResult.rows.length === 0)
      return res.status(404).json({ error: 'Task not found' });

    const task = taskResult.rows[0];
    const memberCheck = await pool.query(
      'SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2',
      [task.project_id, req.user.id]
    );
    if (memberCheck.rows.length === 0)
      return res.status(403).json({ error: 'Access denied' });

    const isAdmin = memberCheck.rows[0].role === 'admin';
    const { title, description, status, priority, assigned_to, due_date } = req.body;

    let updatedTask;
    if (isAdmin) {
      const result = await pool.query(`
        UPDATE tasks SET
          title = $1,
          description = $2,
          status = $3,
          priority = $4,
          assigned_to = $5,
          due_date = $6,
          updated_at = NOW()
        WHERE id = $7
        RETURNING *
      `, [
        title !== undefined ? title : task.title,
        description !== undefined ? description : task.description,
        status !== undefined ? status : task.status,
        priority !== undefined ? priority : task.priority,
        assigned_to !== undefined ? (assigned_to || null) : task.assigned_to,
        due_date !== undefined ? (due_date || null) : task.due_date,
        req.params.id,
      ]);
      updatedTask = result.rows[0];
    } else {
      if (!status) return res.status(400).json({ error: 'Members can only update task status' });
      const result = await pool.query(
        'UPDATE tasks SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
        [status, req.params.id]
      );
      updatedTask = result.rows[0];
    }

    if (updatedTask.assigned_to) {
      const userResult = await pool.query('SELECT name, email FROM users WHERE id = $1', [updatedTask.assigned_to]);
      updatedTask.assigned_to_name = userResult.rows[0]?.name;
      updatedTask.assigned_to_email = userResult.rows[0]?.email;
    }

    res.json(updatedTask);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete task (admin only)
router.delete('/:id', auth, async (req, res) => {
  try {
    const taskResult = await pool.query('SELECT * FROM tasks WHERE id = $1', [req.params.id]);
    if (taskResult.rows.length === 0)
      return res.status(404).json({ error: 'Task not found' });

    const task = taskResult.rows[0];
    const adminCheck = await pool.query(
      "SELECT id FROM project_members WHERE project_id = $1 AND user_id = $2 AND role = 'admin'",
      [task.project_id, req.user.id]
    );
    if (adminCheck.rows.length === 0)
      return res.status(403).json({ error: 'Admin access required' });

    await pool.query('DELETE FROM tasks WHERE id = $1', [req.params.id]);
    res.json({ message: 'Task deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
