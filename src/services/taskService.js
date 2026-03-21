import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../config/firebase';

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
      ...doc.data(),
      createdAt: doc.data().createdAt?.toDate() || new Date(),
      dueDate: doc.data().dueDate?.toDate() || null,
    }));
    callback(tasks);
  });
};

export const createTask = async (userId, taskData) => {
  const docRef = await addDoc(collection(db, TASKS_COLLECTION), {
    ...taskData,
    userId,
    completed: false,
    createdAt: serverTimestamp(),
    dueDate: taskData.dueDate ? taskData.dueDate : null,
  });
  return docRef.id;
};

export const updateTask = async (taskId, updates) => {
  const taskRef = doc(db, TASKS_COLLECTION, taskId);
  await updateDoc(taskRef, {
    ...updates,
    dueDate: updates.dueDate ? updates.dueDate : null,
  });
};

export const toggleTaskComplete = async (taskId, currentStatus) => {
  const taskRef = doc(db, TASKS_COLLECTION, taskId);
  await updateDoc(taskRef, { completed: !currentStatus });
};

export const deleteTask = async (taskId) => {
  await deleteDoc(doc(db, TASKS_COLLECTION, taskId));
};
