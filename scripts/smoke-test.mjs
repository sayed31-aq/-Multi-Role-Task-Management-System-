const base = 'http://localhost:5000/api';

async function request(path, options = {}) {
  const headers = { 'content-type': 'application/json' };
  if (options.token) headers.authorization = `Bearer ${options.token}`;
  const response = await fetch(base + path, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${response.status} ${data.message || JSON.stringify(data)}`);
  return data;
}

(async () => {
  const health = await fetch(base + '/health').then((response) => response.json());
  let admin;
  try {
    admin = await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name: 'Admin Test', email: 'admin.test@taskflow.local', password: 'Test123!', role: 'Admin' })
    });
  } catch {
    admin = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin.test@taskflow.local', password: 'Test123!' })
    });
  }

  let user;
  try {
    user = await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name: 'User Test', email: 'user.test@taskflow.local', password: 'Test123!', role: 'User' })
    });
  } catch {
    user = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'user.test@taskflow.local', password: 'Test123!' })
    });
  }

  const task = await request('/tasks', {
    token: admin.token,
    method: 'POST',
    body: JSON.stringify({
      title: 'End-to-end validation',
      description: 'Created by automated API test',
      status: 'Pending',
      priority: 'High',
      dueDate: new Date(Date.now() + 86400000).toISOString(),
      assignee: user.user.id
    })
  });

  const updated = await request(`/tasks/${task._id}`, {
    token: admin.token,
    method: 'PUT',
    body: JSON.stringify({ status: 'Completed' })
  });
  const list = await request('/tasks?page=1&limit=20', { token: admin.token });
  await request(`/tasks/${task._id}`, { token: admin.token, method: 'DELETE' });

  console.log(JSON.stringify({
    health,
    adminRole: admin.user.role,
    taskCreated: Boolean(updated._id),
    taskCompleted: updated.status === 'Completed',
    pagination: list.pagination,
    taskDeleted: true
  }, null, 2));
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
