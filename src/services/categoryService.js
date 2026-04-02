import AsyncStorage from '@react-native-async-storage/async-storage';
import { decryptField } from './encryptionService';

const CATEGORIES_KEY = 'user_categories';
const CATEGORY_ORDER_KEY = 'category_tab_order';

export const getCategoryOrder = async () => {
  try {
    const raw = await AsyncStorage.getItem(CATEGORY_ORDER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
};

export const saveCategoryOrder = async (order) => {
  try {
    await AsyncStorage.setItem(CATEGORY_ORDER_KEY, JSON.stringify(order));
  } catch {}
};

// Returns plaintext category names.
// Self-healing: if any stored values are encrypted (from old code), decrypts and
// saves them back as plaintext so the picker always shows readable names.
export const getCategories = async () => {
  try {
    const raw = await AsyncStorage.getItem(CATEGORIES_KEY);
    if (!raw) return [];
    const cats = JSON.parse(raw);
    const needsMigration = cats.some((c) => typeof c === 'string' && c.startsWith('enc:v1:'));
    if (needsMigration) {
      const plain = cats.map((c) => decryptField(c));
      await AsyncStorage.setItem(CATEGORIES_KEY, JSON.stringify(plain));
      return plain;
    }
    return cats;
  } catch {
    return [];
  }
};

// Stores category names as plaintext — no encryption needed for labels.
export const addCategory = async (name) => {
  const trimmed = name.trim();
  if (!trimmed) return;
  const existing = await getCategories();
  if (existing.includes(trimmed)) return;
  await AsyncStorage.setItem(CATEGORIES_KEY, JSON.stringify([...existing, trimmed]));
};

export const removeCategory = async (name) => {
  const existing = await getCategories();
  await AsyncStorage.setItem(
    CATEGORIES_KEY,
    JSON.stringify(existing.filter((c) => c !== name))
  );
};
