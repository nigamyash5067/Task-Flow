import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Alert,
  RefreshControl,
  StatusBar,
  ScrollView,
  Modal,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import TaskCard from '../../components/TaskCard';
import EmptyState from '../../components/EmptyState';
import useAppUpdates from '../../hooks/useAppUpdates';
import useTaskService from '../../hooks/useTaskService';
import { getCategories, addCategory, removeCategory } from '../../services/categoryService';
import { SPACING, FONTS, DISPLAY_VERSION } from '../../utils/constants';

const SMART_FILTERS = ['All', 'Pinned', 'Today', 'Upcoming', 'Active', 'Completed'];

const isTaskToday = (dueDate) => {
  const d = new Date(dueDate);
  const now = new Date();
  return d.getDate() === now.getDate() && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
};

const isTaskUpcoming = (dueDate) => {
  const d = new Date(dueDate);
  const startOfTomorrow = new Date();
  startOfTomorrow.setHours(24, 0, 0, 0);
  return d >= startOfTomorrow;
};

const HomeScreen = ({ navigation }) => {
  const { user, logout } = useAuth();
  const { colors, isDark, toggleTheme } = useTheme();
  const { subscribeToTasks, toggleTaskComplete, deleteTask, toggleTaskPin } = useTaskService();
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [categories, setCategories] = useState([]);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  useAppUpdates();

  useEffect(() => {
    if (!user) return;
    const unsubscribe = subscribeToTasks(user.uid, (fetchedTasks) => {
      setTasks(fetchedTasks);
      setLoading(false);
    });
    return unsubscribe;
  }, [user]);

  useEffect(() => {
    getCategories().then(setCategories);
  }, []);

  const filteredTasks = useMemo(() => {
    let base = tasks;
    if (filter === 'Pinned') base = tasks.filter((t) => t.pinned);
    else if (filter === 'Today') base = tasks.filter((t) => t.dueDate && isTaskToday(t.dueDate) && !t.completed);
    else if (filter === 'Upcoming') base = tasks.filter((t) => t.dueDate && isTaskUpcoming(t.dueDate) && !t.completed);
    else if (filter === 'Active') base = tasks.filter((t) => !t.completed);
    else if (filter === 'Completed') base = tasks.filter((t) => t.completed);
    else if (filter !== 'All') base = tasks.filter((t) => t.category === filter);
    // Pinned tasks always float to top
    return [...base].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
  }, [tasks, filter]);

  const stats = useMemo(() => ({
    total: tasks.length,
    completed: tasks.filter((t) => t.completed).length,
  }), [tasks]);

  const styles = useMemo(() => makeStyles(colors), [colors]);

  const handleToggle = useCallback(async (id, current) => {
    try {
      await toggleTaskComplete(id, current);
    } catch {
      Alert.alert('Error', 'Could not update task.');
    }
  }, []);

  const handleDelete = useCallback((id) => {
    Alert.alert('Delete Task', 'Are you sure you want to delete this task?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteTask(id);
          } catch {
            Alert.alert('Error', 'Could not delete task.');
          }
        },
      },
    ]);
  }, []);

  const handlePress = useCallback(
    (task) => navigation.navigate('TaskDetail', {
      task: {
        ...task,
        createdAt: task.createdAt instanceof Date ? task.createdAt.toISOString() : task.createdAt,
        dueDate: task.dueDate instanceof Date ? task.dueDate.toISOString() : task.dueDate,
      },
    }),
    [navigation]
  );

  const handleLogout = () => {
    const isGuest = user?.isGuest;
    Alert.alert(
      isGuest ? 'Exit Guest Mode' : 'Logout',
      isGuest
        ? 'Your tasks will remain saved on this device.'
        : 'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: isGuest ? 'Exit' : 'Logout', style: 'destructive', onPress: logout },
      ]
    );
  };

  const handlePin = useCallback(async (id, currentPinned) => {
    try { await toggleTaskPin(id, currentPinned); } catch {}
  }, [toggleTaskPin]);

  const handleAddCategory = async () => {
    const name = newCategoryName.trim();
    if (!name) return;
    await addCategory(name);
    const updated = await getCategories();
    setCategories(updated);
    setNewCategoryName('');
    setShowCategoryModal(false);
  };

  const handleDeleteCategory = (cat) => {
    Alert.alert('Delete Category', `Remove "${cat}"? Tasks won't be deleted.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          await removeCategory(cat);
          setCategories(await getCategories());
          if (filter === cat) setFilter('All');
        },
      },
    ]);
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 1500);
  }, []);

  const filterKey = filter.toLowerCase();

  const renderTask = useCallback(
    ({ item }) => (
      <TaskCard
        task={item}
        onToggle={handleToggle}
        onPress={handlePress}
        onDelete={handleDelete}
        onPin={handlePin}
      />
    ),
    [handleToggle, handlePress, handleDelete, handlePin]
  );

  const keyExtractor = useCallback((item) => item.id, []);

  const ListHeader = (
    <View>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.greeting}>
            Hello, {user?.isGuest ? 'Guest' : (user?.displayName?.split(' ')[0] || 'there')} 👋
          </Text>
          <Text style={styles.subtitle}>
            {stats.completed}/{stats.total} tasks completed
          </Text>
        </View>

        <View style={styles.headerRight}>
          {/* Guest badge */}
          {user?.isGuest && (
            <View style={styles.guestBadge}>
              <Ionicons name="person-outline" size={11} color={colors.warning} />
              <Text style={styles.guestBadgeText}>Guest</Text>
            </View>
          )}

          {/* Version badge */}
          {!user?.isGuest && (
            <View style={styles.versionBadge}>
              <Text style={styles.versionText}>{DISPLAY_VERSION}</Text>
            </View>
          )}

          {/* Dark mode toggle */}
          <TouchableOpacity style={styles.iconBtn} onPress={toggleTheme}>
            <Ionicons
              name={isDark ? 'sunny-outline' : 'moon-outline'}
              size={20}
              color={colors.textSecondary}
            />
          </TouchableOpacity>

          {/* Logout */}
          <TouchableOpacity style={styles.iconBtn} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={22} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Progress bar */}
      {stats.total > 0 && (
        <View style={styles.progressContainer}>
          <View style={styles.progressBg}>
            <View
              style={[
                styles.progressFill,
                { width: `${(stats.completed / stats.total) * 100}%` },
              ]}
            />
          </View>
          <Text style={styles.progressText}>
            {Math.round((stats.completed / stats.total) * 100)}% done
          </Text>
        </View>
      )}

      {/* Filter tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {SMART_FILTERS.map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.filterTab, filter === f && styles.filterTabActive]}
            onPress={() => setFilter(f)}
          >
            {f === 'Pinned' && (
              <Ionicons name="bookmark" size={11} color={filter === f ? '#fff' : colors.textSecondary} style={{ marginRight: 2 }} />
            )}
            <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>{f}</Text>
          </TouchableOpacity>
        ))}

        {/* User-created categories */}
        {categories.map((cat) => (
          <TouchableOpacity
            key={cat}
            style={[styles.filterTab, styles.filterTabCategory, filter === cat && styles.filterTabActive]}
            onPress={() => setFilter(cat)}
            onLongPress={() => handleDeleteCategory(cat)}
          >
            <Ionicons name="folder-outline" size={11} color={filter === cat ? '#fff' : colors.textSecondary} style={{ marginRight: 2 }} />
            <Text style={[styles.filterText, filter === cat && styles.filterTextActive]}>{cat}</Text>
          </TouchableOpacity>
        ))}

        {/* Add category button */}
        <TouchableOpacity style={styles.addCatBtn} onPress={() => setShowCategoryModal(true)}>
          <Ionicons name="add" size={18} color={colors.primary} />
        </TouchableOpacity>
      </ScrollView>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={colors.background}
      />
      <FlatList
        data={filteredTasks}
        renderItem={renderTask}
        keyExtractor={keyExtractor}
        ListHeaderComponent={ListHeader}
        ListEmptyComponent={!loading ? <EmptyState filter={filterKey} /> : null}
        contentContainerStyle={[styles.list, filteredTasks.length === 0 && { flex: 1 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      />

      {/* FAB */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('AddTask')}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={28} color="#FFFFFF" />
      </TouchableOpacity>

      {/* Add Category Modal */}
      <Modal visible={showCategoryModal} transparent animationType="fade" onRequestClose={() => setShowCategoryModal(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowCategoryModal(false)}>
          <TouchableOpacity style={styles.modalCard} activeOpacity={1}>
            <Text style={styles.modalTitle}>New Category</Text>
            <TextInput
              style={styles.modalInput}
              value={newCategoryName}
              onChangeText={setNewCategoryName}
              placeholder="e.g. Work, Personal, Shopping"
              placeholderTextColor={colors.textTertiary}
              autoFocus
              onSubmitEditing={handleAddCategory}
              returnKeyType="done"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalCancelBtn} onPress={() => { setShowCategoryModal(false); setNewCategoryName(''); }}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalAddBtn} onPress={handleAddCategory}>
                <Text style={styles.modalAddText}>Add</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
};

const makeStyles = (colors) => StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  list: {
    paddingBottom: 100,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  headerLeft: {
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  greeting: {
    fontSize: FONTS.sizes.xl,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: FONTS.sizes.sm,
    color: colors.textSecondary,
    marginTop: 2,
  },
  guestBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B44',
  },
  guestBadgeText: {
    fontSize: FONTS.sizes.xs,
    fontWeight: '700',
    color: '#F59E0B',
    letterSpacing: 0.5,
  },
  versionBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.primary + '33',
  },
  versionText: {
    fontSize: FONTS.sizes.xs,
    fontWeight: '700',
    color: colors.primary,
    letterSpacing: 0.5,
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.md,
    gap: SPACING.sm,
  },
  progressBg: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: colors.primary,
  },
  progressText: {
    fontSize: FONTS.sizes.xs,
    color: colors.primary,
    fontWeight: '700',
    minWidth: 50,
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.md,
    gap: SPACING.sm,
    alignItems: 'center',
  },
  filterTab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
    borderRadius: 20,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  filterTabCategory: {
    borderStyle: 'dashed',
  },
  filterTabActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    borderStyle: 'solid',
  },
  filterText: {
    fontSize: FONTS.sizes.sm,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  filterTextActive: {
    color: '#FFFFFF',
  },
  addCatBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.primary + '55',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  modalCard: {
    width: '100%',
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  modalTitle: {
    fontSize: FONTS.sizes.md,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  modalInput: {
    backgroundColor: colors.background,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    fontSize: FONTS.sizes.base,
    color: colors.textPrimary,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: SPACING.sm,
  },
  modalCancelBtn: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  modalCancelText: {
    fontSize: FONTS.sizes.sm,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  modalAddBtn: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: 10,
    backgroundColor: colors.primary,
  },
  modalAddText: {
    fontSize: FONTS.sizes.sm,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  fab: {
    position: 'absolute',
    bottom: SPACING.xl,
    right: SPACING.lg,
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 10,
  },
});

export default HomeScreen;
