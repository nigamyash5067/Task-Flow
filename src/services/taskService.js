import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { scheduleReminders, cancelReminders } from './notificationService';
import { encryptTask, decryptTask } from './encryptionService';

const TASKS_COLLECTION = 'tasks';

export const subscribeToTasks = (userId, callback) => {
  const q = query(
    collection(db, TASKS_COLLECTION),
    where('userId', '==', userId),
    orderBy('createdAt', 'desc')
  );

  return onSnapshot(q, (snapshot) => {
    const tasks = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...decryptTask(doc.data()),
      createdAt: doc.data().createdAt?.toDate() || new Date(),
      dueDate: doc.data().dueDate?.toDate() || null,
    }));
    callback(tasks);
  });
};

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

  const enc = encryptTask({
    title: taskData.title,
    description: taskData.description || '',
    category: taskData.category ?? null,
  });
  const docRef = await addDoc(collection(db, TASKS_COLLECTION), {
    title: enc.title,
    description: enc.description,
    priority: taskData.priority || 'Medium',
    category: enc.category,
    userId,
    completed: false,
    pinned: false,
    createdAt: serverTimestamp(),
    dueDate: taskData.dueDate || null,
    reminders: taskData.reminders || [],
    notificationIds,
  });
  return docRef.id;
};

export const updateTask = async (taskId, updates) => {
  const taskRef = doc(db, TASKS_COLLECTION, taskId);

  // Cancel existing notifications (support both old singular and new array format)
  const snap = await getDoc(taskRef);
  const existingRaw = snap.data();
  // Decrypt so existing.title is plaintext — needed for scheduleReminders
  const existing = existingRaw ? decryptTask(existingRaw) : null;
  const oldIds = existing?.notificationIds?.length
    ? existing.notificationIds
    : existing?.notificationId ? [existing.notificationId] : [];
  await cancelReminders(oldIds);

  // Schedule new notifications if dueDate set and task not completed
  let notificationIds = [];
  if (updates.dueDate && !updates.completed) {
    try {
      notificationIds = await scheduleReminders(
        taskId,
        updates.title || existing?.title,
        updates.dueDate,
        updates.reminders || []
      );
    } catch {
      notificationIds = [];
    }
  }

  const enc = encryptTask({
    title: updates.title,
    description: updates.description ?? '',
    category: updates.category ?? null,
  });
  await updateDoc(taskRef, {
    title: enc.title,
    description: enc.description,
    priority: updates.priority || 'Medium',
    category: enc.category,
    completed: updates.completed ?? false,
    pinned: updates.pinned ?? false,
    dueDate: updates.dueDate || null,
    reminders: updates.reminders || [],
    notificationIds,
  });
};

export const toggleTaskComplete = async (taskId, currentStatus) => {
  const taskRef = doc(db, TASKS_COLLECTION, taskId);

  // If completing the task, cancel all its notifications
  if (!currentStatus) {
    const snap = await getDoc(taskRef);
    const data = snap.data();
    const ids = data?.notificationIds?.length
      ? data.notificationIds
      : data?.notificationId ? [data.notificationId] : [];
    await cancelReminders(ids);
    await updateDoc(taskRef, { completed: true, notificationIds: [] });
  } else {
    await updateDoc(taskRef, { completed: false });
  }
};

export const toggleTaskPin = async (taskId, currentPinned) => {
  await updateDoc(doc(db, TASKS_COLLECTION, taskId), { pinned: !currentPinned });
};

export const deleteTask = async (taskId) => {
  const taskRef = doc(db, TASKS_COLLECTION, taskId);
  const snap = await getDoc(taskRef);
  const data = snap.data();
  const ids = data?.notificationIds?.length
    ? data.notificationIds
    : data?.notificationId ? [data.notificationId] : [];
  await cancelReminders(ids);
  await deleteDoc(taskRef);
};
