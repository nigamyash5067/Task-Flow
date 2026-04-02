import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { collection, query, where, getDocs, writeBatch, doc } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useAuth } from './AuthContext';
import {
  generateKey,
  saveKey,
  loadKey,
  setActiveKey,
  clearActiveKey,
  getKeyFingerprint,
  uint8ArrayToHex,
  importKeyFromHex,
  exportKeyAsFile,
  encryptString,
  isEncrypted,
  decryptTask,
} from '../services/encryptionService';

const MIGRATION_FLAG_PREFIX = 'enc_migrated_v1_';

const EncryptionContext = createContext({});
export const useEncryption = () => useContext(EncryptionContext);

export const EncryptionProvider = ({ children }) => {
  const { user } = useAuth();
  const [keyReady, setKeyReady] = useState(false);
  const [keyVersion, setKeyVersion] = useState(0); // bumps whenever active key changes → triggers task reload
  const [fingerprint, setFingerprint] = useState(null);
  const migrationRan = useRef(false);

  // -------------------------------------------------------------------------
  // Bootstrap: load or generate key whenever the logged-in user changes
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (!user) {
      clearActiveKey();
      setKeyReady(false);
      setFingerprint(null);
      migrationRan.current = false;
      return;
    }

    let cancelled = false;

    const bootstrap = async () => {
      const userId = user.uid;

      let key = await loadKey(userId);
      if (!key) {
        key = await generateKey();
        await saveKey(userId, key);
      }
      if (cancelled) return;

      setActiveKey(key);
      const fp = await getKeyFingerprint(key);
      if (cancelled) return;

      setFingerprint(fp);
      setKeyReady(true);
      setKeyVersion((v) => v + 1); // trigger task re-load with the now-ready key

      // One-time migration: encrypt any existing plaintext data
      const migrationFlag = MIGRATION_FLAG_PREFIX + userId;
      const alreadyMigrated = await AsyncStorage.getItem(migrationFlag);
      if (!alreadyMigrated && !migrationRan.current) {
        migrationRan.current = true;
        await runMigration(user, key);
        await AsyncStorage.setItem(migrationFlag, '1');
      }
    };

    bootstrap().catch((e) =>
      console.warn('[EncryptionContext] bootstrap error:', e)
    );

    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  // -------------------------------------------------------------------------
  // Migration helpers — encrypt plaintext fields using explicit key
  // (bypasses the singleton so migration can't race with setActiveKey)
  // -------------------------------------------------------------------------

  const encryptFieldWithKey = (value, key) => {
    if (!value) return value;
    if (isEncrypted(value)) return value; // already encrypted — skip
    return encryptString(String(value), key);
  };

  const runMigration = async (currentUser, key) => {
    if (currentUser.isGuest) {
      await migrateLocalTasks(key);
    } else {
      await migrateFirestoreTasks(currentUser.uid, key);
    }
    // Categories are no longer encrypted — categoryService self-heals on first read.
  };

  const migrateLocalTasks = async (key) => {
    try {
      const raw = await AsyncStorage.getItem('local_tasks');
      if (!raw) return;
      const tasks = JSON.parse(raw);
      let changed = false;
      const migrated = tasks.map((t) => {
        if (!isEncrypted(t.title)) {
          changed = true;
          return {
            ...t,
            title: encryptFieldWithKey(t.title, key),
            description: encryptFieldWithKey(t.description, key),
            category: t.category ? encryptFieldWithKey(t.category, key) : null,
          };
        }
        return t;
      });
      if (changed) {
        await AsyncStorage.setItem('local_tasks', JSON.stringify(migrated));
      }
    } catch (e) {
      console.warn('[Migration] local tasks failed:', e);
    }
  };

  const migrateFirestoreTasks = async (userId, key) => {
    try {
      const q = query(collection(db, 'tasks'), where('userId', '==', userId));
      const snapshot = await getDocs(q);
      const toMigrate = snapshot.docs.filter(
        (d) => !isEncrypted(d.data().title)
      );
      if (toMigrate.length === 0) return;

      // Firestore batch: max 500 writes; use 400 for safety
      const BATCH_SIZE = 400;
      for (let i = 0; i < toMigrate.length; i += BATCH_SIZE) {
        const batch = writeBatch(db);
        toMigrate.slice(i, i + BATCH_SIZE).forEach((d) => {
          const data = d.data();
          batch.update(doc(db, 'tasks', d.id), {
            title: encryptFieldWithKey(data.title, key),
            description: encryptFieldWithKey(data.description, key),
            category: data.category
              ? encryptFieldWithKey(data.category, key)
              : null,
          });
        });
        await batch.commit();
      }
    } catch (e) {
      console.warn('[Migration] Firestore tasks failed:', e);
    }
  };

  const migrateCategories = async (key) => {
    try {
      const raw = await AsyncStorage.getItem('user_categories');
      if (!raw) return;
      const cats = JSON.parse(raw);
      const migrated = cats.map((c) => encryptFieldWithKey(c, key));
      await AsyncStorage.setItem('user_categories', JSON.stringify(migrated));
    } catch (e) {
      console.warn('[Migration] categories failed:', e);
    }
  };

  // -------------------------------------------------------------------------
  // Exposed context actions (used by SecurityScreen)
  // -------------------------------------------------------------------------

  const exportKey = async () => {
    if (!user) throw new Error('Not authenticated');
    await exportKeyAsFile(user.uid);
  };

  const importKey = async (hex) => {
    if (!user) throw new Error('Not authenticated');
    const newKey = importKeyFromHex(hex); // throws if invalid
    await saveKey(user.uid, newKey);
    setActiveKey(newKey);
    setKeyVersion((v) => v + 1); // trigger task re-load so imported key takes effect immediately
    const fp = await getKeyFingerprint(newKey);
    setFingerprint(fp);
    // Reset migration flag so existing data gets re-migrated with the new key
    await AsyncStorage.removeItem(MIGRATION_FLAG_PREFIX + user.uid);
    migrationRan.current = false;
    // Re-run migration with the newly imported key
    await runMigration(user, newKey);
    await AsyncStorage.setItem(MIGRATION_FLAG_PREFIX + user.uid, '1');
  };

  const regenerateKey = async () => {
    if (!user) throw new Error('Not authenticated');
    const newKey = await generateKey();
    await saveKey(user.uid, newKey);
    setActiveKey(newKey);
    setKeyVersion((v) => v + 1); // trigger task re-load so new key takes effect immediately
    const fp = await getKeyFingerprint(newKey);
    setFingerprint(fp);
    // Reset migration flag — existing encrypted data is now permanently lost
    // (the caller must warn the user before reaching here)
    await AsyncStorage.removeItem(MIGRATION_FLAG_PREFIX + user.uid);
    migrationRan.current = false;
  };

  return (
    <EncryptionContext.Provider
      value={{ keyReady, keyVersion, fingerprint, exportKey, importKey, regenerateKey }}
    >
      {children}
    </EncryptionContext.Provider>
  );
};
