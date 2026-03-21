import AsyncStorage from '@react-native-async-storage/async-storage';

const CATEGORIES_KEY = 'user_categories';

export const getCategories = async () => {
  try {
    const raw = await AsyncStorage.getItem(CATEGORIES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const addCategory = async (name) => {
  const trimmed = name.trim();
  if (!trimmed) return;
  const cats = await getCategories();
  if (cats.includes(trimmed)) return;
  await AsyncStorage.setItem(CATEGORIES_KEY, JSON.stringify([...cats, trimmed]));
};

export const removeCategory = async (name) => {
  const cats = await getCategories();
  await AsyncStorage.setItem(CATEGORIES_KEY, JSON.stringify(cats.filter((c) => c !== name)));
};
