import { initializeApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: 'AIzaSyDtyskYVN6qYZhRXcI_NNaaKNuIPloCQu4',
  authDomain: 'taskflow-7b5b6.firebaseapp.com',
  projectId: 'taskflow-7b5b6',
  storageBucket: 'taskflow-7b5b6.firebasestorage.app',
  messagingSenderId: '94928985789',
  appId: '1:94928985789:web:944124b2f255fe79fda1d4',
};

const app = initializeApp(firebaseConfig);

export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage),
});

export const db = getFirestore(app);

export default app;
