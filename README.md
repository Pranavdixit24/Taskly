# Taskly — Team Task Manager

A full-stack web app for managing projects, assigning tasks, and tracking progress with role-based access (Admin/Member). Modern UI with light & dark themes, fully responsive.

**Stack:** React 18 + Vite · Node.js + Express · PostgreSQL · JWT auth

## Features

- Authentication (signup/login with JWT)
- Projects with team members
- Tasks with status, priority, assignee, due dates
- Role-based permissions (Admin can manage; Members update task status)
- Personal dashboard with stats and overdue tracking
- Dark mode + mobile responsive

## Setup

**Requirements:** Node.js 18+, PostgreSQL 14+

**1. Install dependencies**
```bash
npm install
cd client && npm install && cd ..
```

**2. Create the database**

In pgAdmin or psql:
```sql
CREATE DATABASE taskmanager;
```

**3. Create `.env` in the project root**
```env
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/taskmanager
JWT_SECRET=any-long-random-string
PORT=5000
NODE_ENV=development
```

**4. Run both servers** (in separate terminals)
```bash
npm run dev          # backend on :5000
npm run dev:client   # frontend on :5173
```

Open **http://localhost:5173** and create an account. Tables are auto-created on first run.

## Deploy on Railway

1. Push to GitHub, then **New Project → Deploy from GitHub** on [railway.app](https://railway.app)
2. **+ New → Database → PostgreSQL** (sets `DATABASE_URL` automatically)
3. Add env vars: `JWT_SECRET` (random string) and `NODE_ENV=production`
4. Settings → Build: `npm run build` · Start: `npm start`
5. Generate domain in Networking

## Project Structure

```
├── index.js                 # Express server entry
├── src/
│   ├── db/index.js         # PostgreSQL pool + auto schema
│   ├── middleware/auth.js  # JWT middleware
│   └── routes/             # auth, projects, tasks, dashboard
└── client/                 # React + Vite frontend
    └── src/
        ├── pages/          # Login, Signup, Dashboard, Projects, ProjectDetail
        ├── components/     # Layout, modals
        └── context/        # Auth + Theme
```

## API Endpoints

All routes (except register/login) require `Authorization: Bearer <token>`.

| Method | Path | Role |
|---|---|---|
| POST | `/api/auth/register` · `/login` | – |
| GET | `/api/auth/me` | Auth |
| GET POST | `/api/projects` | Member / Any |
| GET PUT DELETE | `/api/projects/:id` | Member / Admin |
| POST PUT DELETE | `/api/projects/:id/members/:uid?` | Admin |
| GET POST | `/api/projects/:id/tasks` | Member / Admin |
| PUT DELETE | `/api/tasks/:id` | Member (status only) / Admin |
| GET | `/api/dashboard` | Auth |

## Role Permissions

| Action | Admin | Member |
|---|:-:|:-:|
| Create/delete projects, manage members & tasks | ✅ | ❌ |
| Update task status | ✅ | ✅ |
| View projects and tasks | ✅ | ✅ |

> Whoever creates a project is automatically its Admin.

## Available Scripts

```bash
npm run dev          # backend dev (nodemon)
npm start            # backend production
npm run dev:client   # frontend dev (Vite)
npm run build        # build frontend for production
```
