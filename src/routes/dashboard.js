const express = require('express');
const { pool } = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();

router.get('/', auth, async (req, res) => {
  try {
    const uid = req.user.id;

    const [totalTasks, tasksByStatus, overdue, projects, recentTasks, upcomingTasks] = await Promise.all([
      pool.query('SELECT COUNT(*)::int as count FROM tasks WHERE assigned_to = $1', [uid]),
      pool.query('SELECT status, COUNT(*)::int as count FROM tasks WHERE assigned_to = $1 GROUP BY status', [uid]),
      pool.query(
        "SELECT COUNT(*)::int as count FROM tasks WHERE assigned_to = $1 AND due_date < CURRENT_DATE AND status != 'done'",
        [uid]
      ),
      pool.query('SELECT COUNT(*)::int as count FROM project_members WHERE user_id = $1', [uid]),
      pool.query(`
        SELECT t.*, p.name as project_name
        FROM tasks t
        JOIN projects p ON t.project_id = p.id
        WHERE t.assigned_to = $1
        ORDER BY t.updated_at DESC LIMIT 8
      `, [uid]),
      pool.query(`
        SELECT t.*, p.name as project_name
        FROM tasks t
        JOIN projects p ON t.project_id = p.id
        WHERE t.assigned_to = $1
          AND t.due_date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '7 days'
          AND t.status != 'done'
        ORDER BY t.due_date ASC LIMIT 5
      `, [uid]),
    ]);

    const statusMap = {};
    tasksByStatus.rows.forEach((r) => (statusMap[r.status] = r.count));

    res.json({
      totalTasks: totalTasks.rows[0].count,
      overdueTasks: overdue.rows[0].count,
      totalProjects: projects.rows[0].count,
      tasksByStatus: {
        todo: statusMap.todo || 0,
        in_progress: statusMap.in_progress || 0,
        done: statusMap.done || 0,
      },
      recentTasks: recentTasks.rows,
      upcomingTasks: upcomingTasks.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
