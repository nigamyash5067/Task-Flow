import AsyncStorage from '@react-native-async-storage/async-storage';
import { scheduleReminders, cancelReminders } from './notificationService';
import { encryptTask, decryptTask } from './encryptionService';

const STORAGE_KEY = 'local_tasks';

// In-memory subscriber list (mirrors Firestore onSnapshot pattern)
let subscribers = [];

const generateId = () => `local_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

const loadTasks = async () => {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const tasks = JSON.parse(raw);
    // Convert ISO strings back to Date objects (same as Firestore does)
    return tasks.map((t) => ({
      ...decryptTask(t),
      createdAt: new Date(t.createdAt),
      dueDate: t.dueDate ? new Date(t.dueDate) : null,
    }));
  } catch {
    return [];
  }
};

const saveTasks = async (tasks) => {
  // Encrypt sensitive fields then store dates as ISO strings
  const serialized = tasks.map((t) => ({
    ...encryptTask(t),
    createdAt: t.createdAt instanceof Date ? t.createdAt.toISOString() : t.createdAt,
    dueDate: t.dueDate instanceof Date ? t.dueDate.toISOString() : t.dueDate,
  }));
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(serialized));
};

const notifySubscribers = (tasks) => {
  subscribers.forEach((cb) => cb(tasks));
};

// Mirror of subscribeToTasks(userId, callback) from taskService
export const subscribeToTasks = (userId, callback) => {
  subscribers.push(callback);
  // Immediately emit current tasks
  loadTasks().then((tasks) => callback(tasks));
  // Return unsubscribe function
  return () => {
    subscribers = subscribers.filter((cb) => cb !== callback);
  };
};

// Mirror of createTask(userId, taskData) from taskService
export const createTask = async (userId, taskData) => {
  let notificationIds = [];
  if (taskData.dueDate) {
    try {
      notificationIds = await scheduleReminders(
        null,
        taskData.title,
        taskData.dueDate,
        taskData.reminders || []
      );
    } catch {
      notificationIds = [];
    }
  }

  const newTask = {
    id: generateId(),
    title: taskData.title,
    description: taskData.description || '',
    priority: taskData.priority || 'Medium',
    completed: false,
    pinned: false,
    category: taskData.category || null,
    dueDate: taskData.dueDate || null,
    reminders: taskData.reminders || [],
    notificationIds,
    createdAt: new Date(),
    userId,
  };

  const tasks = await loadTasks();
  // Insert at front (match Firestore orderBy createdAt desc)
  const updated = [newTask, ...tasks];
  await saveTasks(updated);
  notifySubscribers(updated);
  return newTask.id;
};

// Mirror of updateTask(taskId, updates) from taskService
export const updateTask = async (taskId, updates) => {
  const tasks = await loadTasks();
  const existing = tasks.find((t) => t.id === taskId);
  if (!existing) return;

  // Cancel old notifications
  const oldIds = existing.notificationIds || [];
  await cancelReminders(oldIds);

  // Schedule new notifications
  let notificationIds = [];
  if (updates.dueDate && !updates.completed) {
    try {
      notificationIds = await scheduleReminders(
        taskId,
        updates.title || existing.title,
        updates.dueDate,
        updates.reminders || []
      );
    } catch {
      notificationIds = [];
    }
  }

  const updatedTask = {
    ...existing,
    ...updates,
    dueDate: updates.dueDate || null,
    reminders: updates.reminders || [],
    notificationIds,
  };

  const updated = tasks.map((t) => (t.id === taskId ? updatedTask : t));
  await saveTasks(updated);
  notifySubscribers(updated);
};

// Mirror of toggleTaskComplete(taskId, currentStatus) from taskService
export const toggleTaskComplete = async (taskId, currentStatus) => {
  const tasks = await loadTasks();
  const task = tasks.find((t) => t.id === taskId);
  if (!task) return;

  let updatedTask;
  if (!currentStatus) {
    // Completing — cancel notifications
    await cancelReminders(task.notificationIds || []);
    updatedTask = { ...task, completed: true, notificationIds: [] };
  } else {
    updatedTask = { ...task, completed: false };
  }

  const updated = tasks.map((t) => (t.id === taskId ? updatedTask : t));
  await saveTasks(updated);
  notifySubscribers(updated);
};

// Mirror of toggleTaskPin(taskId, currentPinned) from taskService
export const toggleTaskPin = async (taskId, currentPinned) => {
  const tasks = await loadTasks();
  const updated = tasks.map((t) => (t.id === taskId ? { ...t, pinned: !currentPinned } : t));
  await saveTasks(updated);
  notifySubscribers(updated);
};

// Mirror of deleteTask(taskId) from taskService
export const deleteTask = async (taskId) => {
  const tasks = await loadTasks();
  const task = tasks.find((t) => t.id === taskId);
  if (task) {
    await cancelReminders(task.notificationIds || []);
  }
  const updated = tasks.filter((t) => t.id !== taskId);
  await saveTasks(updated);
  notifySubscribers(updated);
};
