import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { io } from 'socket.io-client';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const SOCKET = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
const api = axios.create({ baseURL: API });
const statuses = ['Pending', 'In Progress', 'Completed'];

function App() {
  const [auth, setAuth] = useState(() => JSON.parse(localStorage.getItem('taskflow-auth') || 'null'));
  const [dark, setDark] = useState(() => localStorage.getItem('taskflow-theme') === 'dark');
  const [view, setView] = useState('tasks');
  const [tasks, setTasks] = useState([]);
  const [users, setUsers] = useState([]);
  const [filters, setFilters] = useState({ search: '', status: '', priority: '' });
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [taskModal, setTaskModal] = useState(null);

  useEffect(() => { document.documentElement.classList.toggle('dark', dark); localStorage.setItem('taskflow-theme', dark ? 'dark' : 'light'); }, [dark]);
  useEffect(() => { if (!auth) return; api.defaults.headers.common.Authorization = `Bearer ${auth.token}`; }, [auth]);

  const loadTasks = async () => {
    if (!auth) return;
    const { data } = await api.get('/tasks', { params: { ...filters, page, limit: 30 } });
    setTasks(data.tasks); setPages(data.pagination.pages);
  };
  const loadUsers = async () => { if (!auth) return; const { data } = await api.get('/users', { params: { limit: 100 } }); setUsers(data.users); };

  useEffect(() => { loadTasks(); loadUsers(); }, [auth, page, filters.status, filters.priority]);
  useEffect(() => {
    if (!auth) return;
    const socket = io(SOCKET);
    socket.emit('join', auth.user.id);
    socket.on('task:changed', () => loadTasks());
    return () => socket.disconnect();
  }, [auth]);

  const saveAuth = (data) => { localStorage.setItem('taskflow-auth', JSON.stringify(data)); setAuth(data); };
  const logout = () => { localStorage.removeItem('taskflow-auth'); setAuth(null); };
  const counts = useMemo(() => Object.fromEntries(statuses.map(s => [s, tasks.filter(t => t.status === s).length])), [tasks]);

  const updateStatus = async (task, status) => {
    await api.put(`/tasks/${task._id}`, { status });
  };
  const onDrop = (event, status) => {
    const taskId = event.dataTransfer.getData('text/plain');
    const task = tasks.find(t => t._id === taskId);
    if (task && task.status !== status) updateStatus(task, status);
  };

  if (!auth) return <AuthScreen onAuth={saveAuth} dark={dark} setDark={setDark} />;

  return <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 md:flex md:flex-col">
      <Logo />
      <nav className="mt-10 space-y-2">
        <NavButton active={view === 'tasks'} onClick={() => setView('tasks')} label="Tasks" icon="▦" />
        {['Admin', 'Manager'].includes(auth.user.role) && <NavButton active={view === 'users'} onClick={() => setView('users')} label="Team" icon="◎" />}
      </nav>
      <div className="mt-auto">
        <button onClick={() => setDark(!dark)} className="mb-3 w-full rounded-xl px-3 py-2 text-left text-sm text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">{dark ? '☀ Light mode' : '☾ Dark mode'}</button>
        <div className="flex items-center gap-3 rounded-xl bg-slate-100 p-3 dark:bg-slate-800"><Avatar name={auth.user.name} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{auth.user.name}</p><p className="text-xs text-slate-500">{auth.user.role}</p></div><button onClick={logout} title="Log out" className="text-slate-400">↪</button></div>
      </div>
    </aside>

    <main className="md:ml-64">
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 md:px-8">
        <div className="flex items-center gap-3 md:hidden"><Logo /></div>
        <div className="hidden md:block"><p className="text-xs text-slate-500">Workspace / {view === 'tasks' ? 'Task board' : 'Team'}</p></div>
        <div className="flex items-center gap-2"><button onClick={() => setDark(!dark)} className="rounded-lg p-2 md:hidden">{dark ? '☀' : '☾'}</button>{view === 'tasks' && ['Admin', 'Manager'].includes(auth.user.role) && <button onClick={() => setTaskModal({})} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white shadow-lg shadow-indigo-500/20">＋ <span className="hidden sm:inline">New task</span></button>}</div>
      </header>

      {view === 'tasks' && (
        <section className="p-4 md:p-8">
          <div className="mb-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-center"><div><h1 className="text-2xl font-bold">Task board</h1><p className="mt-1 text-sm text-slate-500">Drag tasks to update their progress</p></div><div className="flex flex-wrap gap-2"><input value={filters.search} onChange={e => setFilters({...filters, search: e.target.value})} onKeyDown={e => e.key === 'Enter' && loadTasks()} placeholder="Search tasks..." className="input w-44" /><select value={filters.status} onChange={e => setFilters({...filters, status: e.target.value})} className="input"><option value="">All status</option>{statuses.map(s => <option key={s}>{s}</option>)}</select><select value={filters.priority} onChange={e => setFilters({...filters, priority: e.target.value})} className="input"><option value="">All priority</option>{['Low','Medium','High'].map(p => <option key={p}>{p}</option>)}</select></div></div>
          <div className="grid gap-4 lg:grid-cols-3">{statuses.map(status => <div key={status} onDragOver={e => e.preventDefault()} onDrop={e => onDrop(e, status)} className="min-h-[420px] rounded-2xl border border-slate-200 bg-slate-100/60 p-3 dark:border-slate-800 dark:bg-slate-900/60"><div className="mb-3 flex items-center justify-between px-1"><h2 className="flex items-center gap-2 text-sm font-bold"><span className={`h-2 w-2 rounded-full ${status === 'Pending' ? 'bg-amber-400' : status === 'In Progress' ? 'bg-indigo-500' : 'bg-emerald-500'}`}></span>{status}</h2><span className="rounded-full bg-white px-2 py-0.5 text-xs text-slate-500 dark:bg-slate-800">{counts[status] || 0}</span></div><div className="space-y-3">{tasks.filter(t => t.status === status).map(task => <TaskCard key={task._id} task={task} onEdit={() => setTaskModal(task)} />)}</div></div>)}</div>
          {pages > 1 && <div className="mt-5 flex justify-center gap-2"><button disabled={page === 1} onClick={() => setPage(page - 1)} className="button-secondary">Previous</button><span className="px-3 py-2 text-sm">{page} / {pages}</span><button disabled={page === pages} onClick={() => setPage(page + 1)} className="button-secondary">Next</button></div>}
        </section>
      )}
      {view !== 'tasks' && <TeamView users={users} />}
    </main>
    {taskModal && <TaskModal task={taskModal} users={users} onClose={() => setTaskModal(null)} onSaved={() => { setTaskModal(null); loadTasks(); }} />}
  </div>;
}

function Logo(){return <div className="flex items-center gap-2 font-bold"><div className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-600 text-white">✓</div><span>TaskFlow</span></div>}
function NavButton({active,onClick,label,icon}){return <button onClick={onClick} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${active?'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300':'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}><span className="text-lg">{icon}</span>{label}</button>}
function Avatar({name}){return <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">{name?.split(' ').map(n=>n[0]).slice(0,2).join('').toUpperCase()}</div>}

function TaskCard({task,onEdit}){
 const priority = {Low:'bg-sky-100 text-sky-700',Medium:'bg-amber-100 text-amber-700',High:'bg-rose-100 text-rose-700'};
 return <article draggable onDragStart={e=>e.dataTransfer.setData('text/plain',task._id)} onClick={onEdit} className="cursor-grab rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md active:cursor-grabbing dark:border-slate-800 dark:bg-slate-800"><div className="mb-3 flex items-start justify-between gap-2"><h3 className="font-bold leading-snug">{task.title}</h3><span className={`rounded-md px-2 py-1 text-[10px] font-bold ${priority[task.priority]}`}>{task.priority}</span></div>{task.description && <p className="mb-4 line-clamp-2 text-xs text-slate-500">{task.description}</p>}<div className="flex items-center justify-between"><div className="flex items-center gap-2"><Avatar name={task.assignee?.name}/><span className="max-w-24 truncate text-xs text-slate-500">{task.assignee?.name}</span></div><span className="text-xs text-slate-400">{new Date(task.dueDate).toLocaleDateString()}</span></div></article>
}

function TaskModal({task,users,onClose,onSaved}){
 const [form,setForm]=useState({title:task.title||'',description:task.description||'',status:task.status||'Pending',priority:task.priority||'Medium',dueDate:task.dueDate?.slice(0,10)||'',assignee:task.assignee?._id||''});
 const [error,setError]=useState('');
 const submit=async(e)=>{e.preventDefault(); try{if(task._id) await api.put(`/tasks/${task._id}`,form); else await api.post('/tasks',form); onSaved()}catch(x){setError(x.response?.data?.message||'Could not save task')}};
 const remove=async()=>{if(confirm('Delete this task?')){await api.delete(`/tasks/${task._id}`); onSaved()}};
 return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4 backdrop-blur-sm"><form onSubmit={submit} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900"><div className="mb-5 flex items-center justify-between"><h2 className="text-xl font-bold">{task._id?'Edit task':'Create task'}</h2><button type="button" onClick={onClose} className="text-xl text-slate-400">×</button></div>{error&&<p className="mb-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-600">{error}</p>}<div className="space-y-3"><input required placeholder="Task title" value={form.title} onChange={e=>setForm({...form,title:e.target.value})} className="input w-full"/><textarea placeholder="Description" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} className="input min-h-24 w-full"/><div className="grid grid-cols-2 gap-3"><select value={form.status} onChange={e=>setForm({...form,status:e.target.value})} className="input">{statuses.map(s=><option key={s}>{s}</option>)}</select><select value={form.priority} onChange={e=>setForm({...form,priority:e.target.value})} className="input">{['Low','Medium','High'].map(p=><option key={p}>{p}</option>)}</select><input required type="date" value={form.dueDate} onChange={e=>setForm({...form,dueDate:e.target.value})} className="input"/><select required value={form.assignee} onChange={e=>setForm({...form,assignee:e.target.value})} className="input"><option value="">Assignee</option>{users.map(u=><option key={u._id} value={u._id}>{u.name} · {u.role}</option>)}</select></div></div><div className="mt-6 flex justify-between"><div>{task._id&&<button type="button" onClick={remove} className="text-sm font-bold text-rose-500">Delete</button>}</div><div className="flex gap-2"><button type="button" onClick={onClose} className="button-secondary">Cancel</button><button className="button-primary">Save task</button></div></div></form></div>
}

function TeamView({users}){return <section className="p-4 md:p-8"><h1 className="mb-6 text-2xl font-bold">Team</h1><div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"><table className="w-full text-left"><thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800"><tr><th className="p-4">Member</th><th className="p-4">Email</th><th className="p-4">Role</th></tr></thead><tbody>{users.map(u=><tr key={u._id} className="border-t border-slate-100 dark:border-slate-800"><td className="p-4"><div className="flex items-center gap-3"><Avatar name={u.name}/><b>{u.name}</b></div></td><td className="p-4 text-sm text-slate-500">{u.email}</td><td className="p-4"><span className="rounded-full bg-indigo-50 px-2 py-1 text-xs font-bold text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300">{u.role}</span></td></tr>)}</tbody></table></div></section>}

function AuthScreen({onAuth,dark,setDark}){const [mode,setMode]=useState('login');const [form,setForm]=useState({name:'',email:'',password:'',role:'User'});const [error,setError]=useState('');const submit=async(e)=>{e.preventDefault();try{const {data}=await api.post(`/auth/${mode}`,form);onAuth(data)}catch(x){setError(x.response?.data?.message||'Authentication failed')}};return <div className="grid min-h-screen place-items-center bg-slate-100 p-4 dark:bg-slate-950"><button onClick={()=>setDark(!dark)} className="fixed right-5 top-5 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">{dark?'☀':'☾'}</button><div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl dark:border-slate-800 dark:bg-slate-900"><div className="mb-8"><Logo/><p className="mt-3 text-sm text-slate-500">Collaborate, prioritize, and deliver.</p></div><div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"><button onClick={()=>setMode('login')} className={`rounded-lg py-2 text-sm font-bold ${mode==='login'?'bg-white shadow dark:bg-slate-700':''}`}>Sign in</button><button onClick={()=>setMode('register')} className={`rounded-lg py-2 text-sm font-bold ${mode==='register'?'bg-white shadow dark:bg-slate-700':''}`}>Register</button></div><form onSubmit={submit} className="space-y-3">{mode==='register'&&<input required placeholder="Full name" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} className="input w-full"/>}<input required type="email" placeholder="Email address" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} className="input w-full"/><input required type="password" minLength="6" placeholder="Password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} className="input w-full"/>{mode==='register'&&<select value={form.role} onChange={e=>setForm({...form,role:e.target.value})} className="input w-full"><option>User</option><option>Manager</option><option>Admin</option></select>}{error&&<p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-600">{error}</p>}<button className="button-primary w-full py-3">{mode==='login'?'Sign in':'Create account'}</button></form></div></div>}

export default App;
