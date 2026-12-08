import express from 'express';
import Task from '../models/Task.js';
import User from '../models/User.js';
import { protect, authorize } from '../middleware/auth.js';
import { sendTaskEmail } from '../utils/email.js';

const router = express.Router();
router.use(protect);

router.get('/', async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const filter = {};
  if (req.user.role === 'User') filter.$or = [{ assignee: req.user._id }, { createdBy: req.user._id }];
  if (req.query.status) filter.status = req.query.status;
  if (req.query.priority) filter.priority = req.query.priority;
  if (req.query.assignee) filter.assignee = req.query.assignee;
  if (req.query.search) filter.$text = { $search: req.query.search };
  const [tasks, total] = await Promise.all([
    Task.find(filter).populate('assignee createdBy', 'name email role').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Task.countDocuments(filter)
  ]);
  res.json({ tasks, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

router.post('/', authorize('Admin', 'Manager'), async (req, res) => {
  const { title, description, status, priority, dueDate, assignee } = req.body;
  if (!title || !dueDate || !assignee) return res.status(400).json({ message: 'Title, due date and assignee are required' });
  if (!(await User.findById(assignee))) return res.status(400).json({ message: 'Assignee does not exist' });
  const task = await (await Task.create({ title, description, status, priority, dueDate, assignee, createdBy: req.user._id })).populate('assignee createdBy', 'name email role');
  await sendTaskEmail({ to: task.assignee.email, subject: `New task assigned: ${task.title}`, text: `Hi ${task.assignee.name}, you have been assigned "${task.title}". Due: ${new Date(task.dueDate).toLocaleDateString()}.` }).catch(() => {});
  req.app.get('io')?.emit('task:changed', { action: 'created', task });
  res.status(201).json(task);
});

router.put('/:id', async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) return res.status(404).json({ message: 'Task not found' });
  const canManage = ['Admin', 'Manager'].includes(req.user.role);
  const isAssignee = task.assignee.toString() === req.user._id.toString();
  if (!canManage && !isAssignee && task.createdBy.toString() !== req.user._id.toString()) return res.status(403).json({ message: 'Insufficient permissions' });
  const allowed = canManage ? ['title', 'description', 'status', 'priority', 'dueDate', 'assignee'] : ['status'];
  allowed.forEach((key) => { if (req.body[key] !== undefined) task[key] = req.body[key]; });
  await task.save();
  await task.populate('assignee createdBy', 'name email role');
  await sendTaskEmail({ to: task.assignee.email, subject: `Task updated: ${task.title}`, text: `The task "${task.title}" was updated. Status: ${task.status}.` }).catch(() => {});
  req.app.get('io')?.emit('task:changed', { action: 'updated', task });
  res.json(task);
});

router.delete('/:id', async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) return res.status(404).json({ message: 'Task not found' });
  const canDelete = ['Admin', 'Manager'].includes(req.user.role) || task.createdBy.toString() === req.user._id.toString();
  if (!canDelete) return res.status(403).json({ message: 'Insufficient permissions' });
  await task.deleteOne();
  req.app.get('io')?.emit('task:changed', { action: 'deleted', taskId: task._id });
  res.json({ message: 'Task deleted' });
});

export default router;
