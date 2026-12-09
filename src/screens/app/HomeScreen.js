import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  RefreshControl,
  StatusBar,
  Modal,
  TextInput,
  ScrollView,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import DraggableFlatList, { ScaleDecorator } from 'react-native-draggable-flatlist';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, runOnJS } from 'react-native-reanimated';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useEncryption } from '../../context/EncryptionContext';
import TaskCard from '../../components/TaskCard';
import EmptyState from '../../components/EmptyState';
import useAppUpdates from '../../hooks/useAppUpdates';
import useTaskService from '../../hooks/useTaskService';
import { getCategories, addCategory, removeCategory, getCategoryOrder, saveCategoryOrder } from '../../services/categoryService';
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

// Per-tab draggable wrapper. Module-level so hooks (useSharedValue, useAnimatedStyle) work correctly.
const DraggableTab = React.memo(({
  item, index, isSelected, isSmartFilter, colors, tabStyles,
  dragIndex, dragTranslateX, dragScale, swapOffsetSV,
  onTabPress, onDeleteCategory,
  onDragStart, onDragUpdate, onDragEnd, onDragFinalize,
  onTabLayout,
}) => {
  const myIndex = useSharedValue(index);
  myIndex.value = index;

  const gesture = useMemo(() =>
    Gesture.Pan()
      .activateAfterLongPress(300)
      .onStart(() => {
        'worklet';
        dragIndex.value = myIndex.value;
        dragScale.value = withSpring(1.07, { damping: 15, stiffness: 150 });
        runOnJS(onDragStart)(myIndex.value);
      })
      .onUpdate((e) => {
        'worklet';
        dragTranslateX.value = e.translationX + swapOffsetSV.value;
        runOnJS(onDragUpdate)(e.translationX, e.absoluteX);
      })
      .onEnd(() => {
        'worklet';
        dragTranslateX.value = withSpring(0, { damping: 20, stiffness: 200 });
        dragScale.value = withSpring(1, { damping: 15, stiffness: 150 });
        swapOffsetSV.value = 0;
        runOnJS(onDragEnd)();
      })
      .onFinalize(() => {
        'worklet';
        dragIndex.value = -1;
        runOnJS(onDragFinalize)();
      }),
    [dragIndex, dragTranslateX, dragScale, swapOffsetSV]
  );

  const animatedStyle = useAnimatedStyle(() => {
    const isMe = dragIndex.value === myIndex.value;
    return {
      transform: [
        { translateX: isMe ? dragTranslateX.value : 0 },
        { scale: isMe ? dragScale.value : 1 },
      ],
      zIndex: isMe ? 100 : 0,
    };
  });

  const handleLayout = useCallback((e) => {
    const { x, width } = e.nativeEvent.layout;
    onTabLayout(index, { x, width });
  }, [index, onTabLayout]);

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={animatedStyle} onLayout={handleLayout}>
        <TouchableOpacity
          onPress={onTabPress}
          activeOpacity={0.75}
          style={[
            tabStyles.filterTab,
            !isSmartFilter && tabStyles.filterTabCategory,
            isSelected && tabStyles.filterTabActive,
          ]}
        >
          {item === 'Pinned' && (
            <Ionicons name="bookmark" size={11} color={isSelected ? '#fff' : colors.textSecondary} style={{ marginRight: 2 }} />
          )}
          {!isSmartFilter && (
            <Ionicons name="folder-outline" size={11} color={isSelected ? '#fff' : colors.textSecondary} style={{ marginRight: 2 }} />
          )}
          <Text style={[tabStyles.filterText, isSelected && tabStyles.filterTextActive]}>{item}</Text>
          {!isSmartFilter && (
            <TouchableOpacity
              onPress={onDeleteCategory}
              hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
              style={{ marginLeft: 4 }}
            >
              <Ionicons name="close-circle" size={13} color={isSelected ? '#ffffff99' : colors.textTertiary} />
            </TouchableOpacity>
          )}
        </TouchableOpacity>
      </Animated.View>
    </GestureDetector>
  );
});

const HomeScreen = ({ navigation }) => {
  const { user, logout } = useAuth();
  const { colors, isDark, toggleTheme } = useTheme();
  const { keyVersion } = useEncryption();
  const insets = useSafeAreaInsets();
  const { subscribeToTasks, toggleTaskComplete, deleteTask, toggleTaskPin } = useTaskService();
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [categories, setCategories] = useState([]);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [allTabs, setAllTabs] = useState([]);
  const [taskOrder, setTaskOrder] = useState([]);
  const [isDragging, setIsDragging] = useState(false);

  // Shared values for category tab drag-to-reorder
  const dragIndex = useSharedValue(-1);
  const dragTranslateX = useSharedValue(0);
  const dragScale = useSharedValue(1);
  const swapOffsetSV = useSharedValue(0);      // accumulates position deltas from swaps
  const tabLayoutsRef = useRef({});            // { [index]: { x, width } }
  const dragCurrentIndexRef = useRef(-1);      // dragged tab's current index (JS thread)
  const scrollViewRef = useRef(null);
  const scrollViewWidthRef = useRef(0);
  const scrollContentWidthRef = useRef(0);
  const scrollOffsetRef = useRef(0);
  const autoScrollRef = useRef(null);          // setInterval ID
  const autoScrollSpeedRef = useRef(0);        // current scroll direction/speed

  useAppUpdates();

  useEffect(() => {
    if (!user || keyVersion === 0) return; // wait for key to be ready (keyVersion starts at 0)
    const unsubscribe = subscribeToTasks(user.uid, (fetchedTasks) => {
      setTasks(fetchedTasks);
      setLoading(false);
    });
    return unsubscribe;
  }, [user, keyVersion]);

  // Keep taskOrder in sync when tasks array changes (add new, remove deleted)
  useEffect(() => {
    if (!tasks.length) return;
    setTaskOrder(prev => {
      const taskIdSet = new Set(tasks.map(t => t.id));
      const cleaned = prev.filter(id => taskIdSet.has(id));
      const cleanedSet = new Set(cleaned);
      const newIds = tasks.filter(t => !cleanedSet.has(t.id)).map(t => t.id);
      if (newIds.length === 0 && cleaned.length === prev.length) return prev;
      return cleaned.length === 0 ? tasks.map(t => t.id) : [...cleaned, ...newIds];
    });
  }, [tasks]);

  // Load categories + initialize allTabs order
  useEffect(() => {
    const initTabs = async () => {
      const [savedOrder, cats] = await Promise.all([getCategoryOrder(), getCategories()]);
      setCategories(cats);
      // Only use savedOrder if it contains all smart filters (guards against stale/incomplete saved data)
      let finalTabs;
      if (savedOrder && SMART_FILTERS.every(f => savedOrder.includes(f))) {
        const savedSet = new Set(savedOrder);
        const newCats = cats.filter(c => !savedSet.has(c));
        finalTabs = [...savedOrder, ...newCats];
      } else {
        finalTabs = [...SMART_FILTERS, ...cats];
      }
      // Deduplicate — guard against corrupted saved data
      setAllTabs([...new Set(finalTabs)]);
    };
    initTabs();
  }, []);

  // Load saved task order from AsyncStorage (once per user)
  useEffect(() => {
    if (!user) return;
    AsyncStorage.getItem(`task_order_${user.uid}`)
      .then(raw => { if (raw) setTaskOrder(JSON.parse(raw)); })
      .catch(() => {});
  }, [user?.uid]);

  const filteredTasks = useMemo(() => {
    let base = tasks;
    if (filter === 'Pinned') base = tasks.filter((t) => t.pinned);
    else if (filter === 'Today') base = tasks.filter((t) => t.dueDate && isTaskToday(t.dueDate) && !t.completed);
    else if (filter === 'Upcoming') base = tasks.filter((t) => t.dueDate && isTaskUpcoming(t.dueDate) && !t.completed);
    else if (filter === 'Active') base = tasks.filter((t) => !t.completed);
    else if (filter === 'Completed') base = tasks.filter((t) => t.completed);
    else if (filter !== 'All') base = tasks.filter((t) => t.category === filter);
    // Sort by manual drag order
    if (!taskOrder.length) return base;
    return [...base].sort((a, b) => {
      const ia = taskOrder.indexOf(a.id);
      const ib = taskOrder.indexOf(b.id);
      if (ia === -1 && ib === -1) return 0;
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
  }, [tasks, filter, taskOrder]);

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
            setTaskOrder(prev => {
              const updated = prev.filter(tid => tid !== id);
              AsyncStorage.setItem(`task_order_${user?.uid}`, JSON.stringify(updated)).catch(() => {});
              return updated;
            });
          } catch {
            Alert.alert('Error', 'Could not delete task.');
          }
        },
      },
    ]);
  }, [user?.uid]);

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

  // Reconcile filtered drag order back to global task order
  const reconcileTaskOrder = useCallback((newFilteredTasks) => {
    const filteredIds = newFilteredTasks.map(t => t.id);
    const filteredIdSet = new Set(filteredIds);
    const indices = taskOrder
      .map((id, i) => ({ id, i }))
      .filter(({ id }) => filteredIdSet.has(id))
      .map(({ i }) => i)
      .sort((a, b) => a - b);
    const newOrder = [...taskOrder];
    indices.forEach((globalIdx, i) => { newOrder[globalIdx] = filteredIds[i]; });
    return newOrder;
  }, [taskOrder]);

  const handleTaskDragEnd = useCallback(({ data }) => {
    const newOrder = reconcileTaskOrder(data);
    setTaskOrder(newOrder);
    AsyncStorage.setItem(`task_order_${user?.uid}`, JSON.stringify(newOrder)).catch(() => {});
  }, [reconcileTaskOrder, user?.uid]);

  // ── Category tab drag-to-reorder callbacks ──

  const handleTabLayout = useCallback((index, layout) => {
    tabLayoutsRef.current[index] = layout;
  }, []);

  const EDGE_ZONE = 60;
  const SCROLL_SPEED = 6;

  const stopAutoScroll = useCallback(() => {
    if (autoScrollRef.current) {
      clearInterval(autoScrollRef.current);
      autoScrollRef.current = null;
      autoScrollSpeedRef.current = 0;
    }
  }, []);

  const startAutoScroll = useCallback((speed) => {
    if (autoScrollSpeedRef.current === speed) return;
    stopAutoScroll();
    autoScrollSpeedRef.current = speed;
    autoScrollRef.current = setInterval(() => {
      const maxOffset = Math.max(0, scrollContentWidthRef.current - scrollViewWidthRef.current);
      const next = Math.max(0, Math.min(maxOffset, scrollOffsetRef.current + speed));
      if (next === scrollOffsetRef.current) return;
      const delta = next - scrollOffsetRef.current;
      scrollOffsetRef.current = next;
      scrollViewRef.current?.scrollTo({ x: next, animated: false });
      swapOffsetSV.value += delta;
    }, 16);
  }, [stopAutoScroll]);

  const handleDragStart = useCallback((index) => {
    setIsDragging(true);
    dragCurrentIndexRef.current = index;
  }, []);

  const swapTabs = useCallback((fromIdx, toIdx) => {
    const layouts = tabLayoutsRef.current;
    const fromLayout = layouts[fromIdx];
    const toLayout = layouts[toIdx];
    if (!fromLayout || !toLayout) return;

    // Compute gap between adjacent tabs
    const gap = toIdx > fromIdx
      ? toLayout.x - (fromLayout.x + fromLayout.width)
      : fromLayout.x - (toLayout.x + toLayout.width);

    // Compute how far the dragged tab's natural position shifts
    let positionDelta;
    if (toIdx > fromIdx) {
      positionDelta = toLayout.width + gap;
      // Update layouts immediately (don't wait for onLayout)
      layouts[fromIdx] = { x: fromLayout.x, width: toLayout.width };
      layouts[toIdx]   = { x: fromLayout.x + toLayout.width + gap, width: fromLayout.width };
    } else {
      positionDelta = toLayout.x - fromLayout.x; // negative
      layouts[toIdx]   = { x: toLayout.x, width: fromLayout.width };
      layouts[fromIdx] = { x: toLayout.x + fromLayout.width + gap, width: toLayout.width };
    }

    // Offset so the dragged tab doesn't visually jump
    swapOffsetSV.value -= positionDelta;
    dragIndex.value = toIdx;
    dragCurrentIndexRef.current = toIdx;

    setAllTabs(prev => {
      const next = [...prev];
      [next[fromIdx], next[toIdx]] = [next[toIdx], next[fromIdx]];
      return next;
    });
  }, []);

  const handleDragUpdate = useCallback((translationX, absoluteX) => {
    const currentIndex = dragCurrentIndexRef.current;
    if (currentIndex < 0) return;
    const layouts = tabLayoutsRef.current;
    const from = layouts[currentIndex];
    if (!from) return;

    // ── Auto-scroll when finger is near left/right edge ──
    const svWidth = scrollViewWidthRef.current;
    if (svWidth > 0) {
      if (absoluteX < EDGE_ZONE) {
        startAutoScroll(-SCROLL_SPEED);
      } else if (absoluteX > svWidth - EDGE_ZONE) {
        startAutoScroll(SCROLL_SPEED);
      } else {
        stopAutoScroll();
      }
    }

    // ── Swap detection ──
    const adjusted = translationX + swapOffsetSV.value;
    const draggedCenter = from.x + from.width / 2 + adjusted;

    const right = layouts[currentIndex + 1];
    if (right && draggedCenter > right.x + right.width / 2) {
      swapTabs(currentIndex, currentIndex + 1);
      return;
    }
    if (currentIndex > 0) {
      const left = layouts[currentIndex - 1];
      if (left && draggedCenter < left.x + left.width / 2) {
        swapTabs(currentIndex, currentIndex - 1);
      }
    }
  }, [swapTabs, startAutoScroll, stopAutoScroll]);

  const handleCategoryDragEnd = useCallback(() => {
    // Use setter form so we don't need allTabs in deps
    setAllTabs(current => {
      saveCategoryOrder(current);
      return current;
    });
  }, []);

  const handleDragFinalize = useCallback(() => {
    stopAutoScroll();
    setIsDragging(false);
    dragCurrentIndexRef.current = -1;
  }, [stopAutoScroll]);

  const handleAddCategory = async () => {
    const name = newCategoryName.trim();
    if (!name) return;
    await addCategory(name);
    const updated = await getCategories();
    setCategories(updated);
    setAllTabs(prev => {
      const newTabs = [...prev, name];
      saveCategoryOrder(newTabs);
      return newTabs;
    });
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
          setAllTabs(prev => {
            const updated = prev.filter(t => t !== cat);
            saveCategoryOrder(updated);
            return updated;
          });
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
    ({ item, drag, isActive }) => (
      <ScaleDecorator>
        <TaskCard
          task={item}
          onToggle={handleToggle}
          onPress={handlePress}
          onDelete={handleDelete}
          onPin={handlePin}
          drag={drag}
          isActive={isActive}
        />
      </ScaleDecorator>
    ),
    [handleToggle, handlePress, handleDelete, handlePin]
  );

  const keyExtractor = useCallback((item) => item.id, []);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={colors.background}
      />

      {/* ── Static header (always visible while task list scrolls) ── */}
      <View>
        {/* Greeting + icons row */}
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
            {user?.isGuest && (
              <View style={styles.guestBadge}>
                <Ionicons name="person-outline" size={11} color={colors.warning} />
                <Text style={styles.guestBadgeText}>Guest</Text>
              </View>
            )}
            <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.navigate('Security')}>
              <Ionicons name="lock-closed-outline" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconBtn} onPress={toggleTheme}>
              <Ionicons name={isDark ? 'sunny-outline' : 'moon-outline'} size={20} color={colors.textSecondary} />
            </TouchableOpacity>
            <View style={styles.logoutWrapper}>
              <Text style={styles.versionLabel}>{DISPLAY_VERSION}</Text>
              <TouchableOpacity style={styles.iconBtn} onPress={handleLogout}>
                <Ionicons name="log-out-outline" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Progress bar */}
        {stats.total > 0 && (
          <View style={styles.progressContainer}>
            <View style={styles.progressBg}>
              <View style={[styles.progressFill, { width: `${(stats.completed / stats.total) * 100}%` }]} />
            </View>
            <Text style={styles.progressText}>{Math.round((stats.completed / stats.total) * 100)}% done</Text>
          </View>
        )}

        {/* Filter tabs — long-press any tab to drag and reorder */}
        <View style={styles.filterRowWrapper}>
          <ScrollView
            ref={scrollViewRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
            scrollEnabled={!isDragging}
            onLayout={(e) => { scrollViewWidthRef.current = e.nativeEvent.layout.width; }}
            onContentSizeChange={(w) => { scrollContentWidthRef.current = w; }}
            onScroll={(e) => { scrollOffsetRef.current = e.nativeEvent.contentOffset.x; }}
            scrollEventThrottle={16}
          >
            {allTabs.map((item, index) => (
              <DraggableTab
                key={item}
                item={item}
                index={index}
                isSelected={filter === item}
                isSmartFilter={SMART_FILTERS.includes(item)}
                colors={colors}
                tabStyles={styles}
                dragIndex={dragIndex}
                dragTranslateX={dragTranslateX}
                dragScale={dragScale}
                swapOffsetSV={swapOffsetSV}
                onTabPress={() => setFilter(item)}
                onDeleteCategory={() => handleDeleteCategory(item)}
                onDragStart={handleDragStart}
                onDragUpdate={handleDragUpdate}
                onDragEnd={handleCategoryDragEnd}
                onDragFinalize={handleDragFinalize}
                onTabLayout={handleTabLayout}
              />
            ))}
          </ScrollView>
          <TouchableOpacity style={styles.addCatBtn} onPress={() => setShowCategoryModal(true)}>
            <Ionicons name="add" size={18} color={colors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Task list ── */}
      <DraggableFlatList
        data={filteredTasks}
        renderItem={renderTask}
        keyExtractor={keyExtractor}
        onDragEnd={handleTaskDragEnd}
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
        style={[styles.fab, { bottom: SPACING.xl + insets.bottom }]}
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
  logoutWrapper: {
    alignItems: 'center',
    gap: 2,
  },
  versionLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.primary,
    letterSpacing: 0.4,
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
  filterRowWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: SPACING.sm,
  },
  filterRow: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm,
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
  filterTabDragging: {
    opacity: 0.85,
    elevation: 5,
    shadowOpacity: 0.15,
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
