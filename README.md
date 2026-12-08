# TaskFlow — Multi-Role Task Management

TaskFlow is a MERN task management application with JWT authentication, role-based access, drag-and-drop Kanban boards, real-time Socket.io updates, and optional Nodemailer notifications.

## Features

- Admin, Manager, and User roles
- Secure JWT login and protected APIs
- Create, assign, edit, delete, filter, paginate, and search tasks
- Pending, In Progress, and Completed task statuses
- Low, Medium, and High priorities and due dates
- Drag-and-drop status updates
- Real-time task change events
- Email notifications on assignment and updates
- Responsive Tailwind UI with dark mode
- Admin/Manager team directory

## Project Structure

```text
client/  React + Vite + Tailwind frontend
server/  Express + MongoDB + Socket.io backend
```

## Local Setup

### 1. Install prerequisites

- Node.js 20+
- MongoDB Community Server or MongoDB Atlas

### 2. Install dependencies

```powershell
npm.cmd --prefix server install
npm.cmd --prefix client install
```

### 3. Configure environment

Copy `server/.env.example` to `server/.env` and set values.

Copy `client/.env.example` to `client/.env`.

For Gmail SMTP, use a Google App Password rather than your normal password.

### 4. Start MongoDB and run both apps

```powershell
npm.cmd --prefix server run dev
npm.cmd --prefix client run dev
```

Open `http://localhost:5173`. The API runs at `http://localhost:5000`.

## API Reference

All protected endpoints require:

```text
Authorization: Bearer <JWT>
```

### Authentication

| Method | Endpoint | Description | Access |
|---|---|---|---|
| POST | `/api/auth/register` | Register a user | Public |
| POST | `/api/auth/login` | Login and receive JWT | Public |
| GET | `/api/auth/me` | Current user | Authenticated |

Register body:

```json
{"name":"Alex Morgan","email":"alex@example.com","password":"secret123","role":"Manager"}
```

### Tasks

| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/api/tasks?page=1&limit=20&status=Pending&priority=High&search=launch` | List filtered tasks | Authenticated |
| POST | `/api/tasks` | Create task | Admin, Manager |
| PUT | `/api/tasks/:id` | Update task | Admin, Manager, assignee |
| DELETE | `/api/tasks/:id` | Delete task | Admin, Manager, creator |

Create/update body:

```json
{
  "title":"Prepare launch report",
  "description":"Compile metrics and risks",
  "status":"Pending",
  "priority":"High",
  "dueDate":"2026-12-20",
  "assignee":"<user-id>"
}
```

Users may update only `status` on assigned tasks. Managers and admins can update every field.

### Users

| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/api/users?page=1&limit=20&role=User&search=alex` | List users | Admin, Manager |
| DELETE | `/api/users/:id` | Delete user | Admin |

### Socket.io

Connect to the backend Socket URL and listen for:

```text
task:changed
```

The event contains `{ action, task }` or `{ action: 'deleted', taskId }`.

## Deployment

### Render backend

1. Create a Render Web Service from the `server` directory (or use the included `render.yaml` blueprint).
2. Set build command to `npm install` and start command to `npm start`.
3. Configure `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`, and SMTP variables.
4. Ensure MongoDB Atlas allows Render network access.

### Vercel frontend

1. Import the `client` directory (Vercel config is in `vercel.json`).
2. Set build command `npm run build` and output directory `dist`.
3. Configure `VITE_API_URL` to the Render `/api` URL and `VITE_SOCKET_URL` to the Render origin.
4. Add the deployed frontend URL to backend `CLIENT_URL`.

Production email requires `SMTP_USER`/`SMTP_PASS` (use a Gmail App Password); otherwise notifications are skipped silently.
