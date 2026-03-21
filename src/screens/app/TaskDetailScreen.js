import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import useTaskService from '../../hooks/useTaskService';
import { getCategories } from '../../services/categoryService';
import { useTheme } from '../../context/ThemeContext';
import InputField from '../../components/InputField';
import CustomButton from '../../components/CustomButton';
import { PRIORITY, PRIORITY_COLORS, SPACING, FONTS } from '../../utils/constants';

const PRIORITIES = [PRIORITY.HIGH, PRIORITY.MEDIUM, PRIORITY.LOW];
const EARLY_REMINDERS = [
  { label: '30 min before', value: 30 },
  { label: '1 hr before', value: 60 },
  { label: '2 hrs before', value: 120 },
];

const TaskDetailScreen = ({ route, navigation }) => {
  const { task } = route.params;
  const { colors } = useTheme();
  const { updateTask, deleteTask } = useTaskService();

  const initialDate = task.dueDate ? new Date(task.dueDate) : null;
  const initialTime = initialDate
    ? { hours: initialDate.getHours(), minutes: initialDate.getMinutes() }
    : null;

  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description || '');
  const [priority, setPriority] = useState(task.priority || PRIORITY.MEDIUM);
  const [dueDate, setDueDate] = useState(initialDate);
  const [dueTime, setDueTime] = useState(initialTime);
  const [reminders, setReminders] = useState(
    task.reminders || (task.reminder != null ? [task.reminder] : [])
  );
  const [pinned, setPinned] = useState(task.pinned || false);
  const [category, setCategory] = useState(task.category || null);
  const [categories, setCategories] = useState([]);
  const [completed, setCompleted] = useState(task.completed);
  const [pickerMode, setPickerMode] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => { getCategories().then(setCategories); }, []);

  const styles = useMemo(() => makeStyles(colors), [colors]);

  const dueDateTime = useMemo(() => {
    if (!dueDate || !dueTime) return null;
    const d = new Date(dueDate);
    d.setHours(dueTime.hours, dueTime.minutes, 0, 0);
    return d;
  }, [dueDate, dueTime]);

  const dueDateLabel = useMemo(() => {
    if (!dueDate) return 'No due date set';
    if (!dueTime) return `${format(dueDate, 'EEE, MMM dd')} — tap to add time`;
    return format(dueDateTime, 'EEE, MMM dd · h:mm a');
  }, [dueDate, dueTime, dueDateTime]);

  useEffect(() => {
    const newDueDateTime = dueDateTime || dueDate;
    const oldDueDateTime = task.dueDate ? new Date(task.dueDate) : null;
    const oldReminders = task.reminders || (task.reminder != null ? [task.reminder] : []);
    const changed =
      title !== task.title ||
      description !== (task.description || '') ||
      priority !== (task.priority || PRIORITY.MEDIUM) ||
      completed !== task.completed ||
      pinned !== (task.pinned || false) ||
      category !== (task.category || null) ||
      JSON.stringify([...reminders].sort((a, b) => a - b)) !==
        JSON.stringify([...oldReminders].sort((a, b) => a - b)) ||
      (newDueDateTime?.toISOString() || null) !== (oldDueDateTime?.toISOString() || null);
    setIsDirty(changed);
  }, [title, description, priority, dueDate, dueTime, reminders, completed, pinned, category]);

  const validate = () => {
    const newErrors = {};
    if (!title.trim()) newErrors.title = 'Title is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      await updateTask(task.id, {
        title: title.trim(),
        description: description.trim(),
        priority,
        dueDate: dueDateTime || dueDate,
        reminders: dueDateTime ? reminders : [],
        completed,
        pinned,
        category,
      });
      navigation.goBack();
    } catch (e) {
      console.error('[TaskDetailScreen] updateTask failed:', e);
      Alert.alert('Error', e?.message || 'Failed to update task. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = () => {
    Alert.alert('Delete Task', 'This action cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteTask(task.id);
            navigation.goBack();
          } catch {
            Alert.alert('Error', 'Could not delete task.');
          }
        },
      },
    ]);
  };

  const onPickerChange = (event, selected) => {
    if (Platform.OS === 'android') {
      if (event.type === 'dismissed') { setPickerMode(null); return; }
      if (pickerMode === 'date' && selected) {
        setDueDate(selected);
        setPickerMode('time');
        return;
      }
      if (pickerMode === 'time' && selected) {
        setDueTime({ hours: selected.getHours(), minutes: selected.getMinutes() });
        setPickerMode(null);
        return;
      }
    } else {
      if (selected) {
        setDueDate(selected);
        setDueTime({ hours: selected.getHours(), minutes: selected.getMinutes() });
      }
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {/* Status + Pin toggles */}
          <View style={styles.toggleRow}>
            <TouchableOpacity
              style={[styles.statusRow, styles.statusRowFlex, completed && styles.statusRowCompleted]}
              onPress={() => setCompleted((c) => !c)}
              activeOpacity={0.75}
            >
              <View style={[styles.statusCheck, completed && styles.statusCheckDone]}>
                {completed && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
              </View>
              <Text style={[styles.statusText, completed && styles.statusTextDone]}>
                {completed ? 'Completed' : 'Mark complete'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.statusRow, styles.pinRow, pinned && styles.pinRowActive]}
              onPress={() => setPinned((p) => !p)}
              activeOpacity={0.75}
            >
              <Ionicons name={pinned ? 'bookmark' : 'bookmark-outline'} size={16} color={pinned ? colors.primary : colors.textSecondary} />
              <Text style={[styles.statusText, pinned && styles.pinTextActive]}>
                {pinned ? 'Pinned' : 'Pin'}
              </Text>
            </TouchableOpacity>
          </View>

          <InputField label="Title *" placeholder="Task title" value={title}
            onChangeText={(t) => { setTitle(t); setErrors((e) => ({ ...e, title: '' })); }}
            autoCapitalize="sentences" icon="create-outline" error={errors.title}
          />
          <InputField label="Description" placeholder="Add details..." value={description}
            onChangeText={setDescription} autoCapitalize="sentences" multiline numberOfLines={4}
            icon="document-text-outline"
          />

          {/* Priority */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Priority</Text>
            <View style={styles.chipRow}>
              {PRIORITIES.map((p) => {
                const pStyle = PRIORITY_COLORS[p];
                const isSelected = priority === p;
                return (
                  <TouchableOpacity
                    key={p}
                    style={[styles.priorityChip, { borderColor: pStyle.dot }, isSelected && { backgroundColor: pStyle.bg }]}
                    onPress={() => setPriority(p)}
                  >
                    <View style={[styles.dot, { backgroundColor: pStyle.dot }]} />
                    <Text style={[styles.chipText, { color: isSelected ? pStyle.text : colors.textSecondary }]}>{p}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Category */}
          {categories.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Category</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.chipRow}>
                  <TouchableOpacity
                    style={[styles.categoryChip, category === null && styles.categoryChipActive]}
                    onPress={() => setCategory(null)}
                  >
                    <Text style={[styles.chipText, category === null && styles.categoryChipTextActive]}>None</Text>
                  </TouchableOpacity>
                  {categories.map((cat) => (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.categoryChip, category === cat && styles.categoryChipActive]}
                      onPress={() => setCategory(cat)}
                    >
                      <Ionicons name="folder-outline" size={12} color={category === cat ? colors.primary : colors.textSecondary} />
                      <Text style={[styles.chipText, category === cat && styles.categoryChipTextActive]}>{cat}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
            </View>
          )}

          {/* Due date & time */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Due Date & Time</Text>
            <TouchableOpacity style={styles.dateBtn} onPress={() => setPickerMode('date')}>
              <Ionicons name="calendar-outline" size={18} color={dueDate ? colors.primary : colors.textTertiary} />
              <Text style={[styles.dateBtnText, dueDate && styles.dateBtnTextActive]}>{dueDateLabel}</Text>
              {dueDate && (
                <TouchableOpacity onPress={() => { setDueDate(null); setDueTime(null); setReminders([]); }}>
                  <Ionicons name="close-circle" size={18} color={colors.textTertiary} />
                </TouchableOpacity>
              )}
            </TouchableOpacity>
          </View>

          {/* Reminder */}
          {dueDateTime && (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>
                <Ionicons name="notifications-outline" size={13} /> Early reminders (tap to select multiple)
              </Text>
              <View style={styles.chipRow}>
                {EARLY_REMINDERS.map((r) => {
                  const isActive = reminders.includes(r.value);
                  return (
                    <TouchableOpacity
                      key={r.value}
                      style={[styles.reminderChip, isActive && styles.reminderChipActive]}
                      onPress={() =>
                        setReminders((prev) =>
                          isActive ? prev.filter((v) => v !== r.value) : [...prev, r.value]
                        )
                      }
                    >
                      {isActive && <Ionicons name="checkmark" size={12} color={colors.primary} style={{ marginRight: 3 }} />}
                      <Text style={[styles.chipText, isActive && styles.reminderChipTextActive]}>
                        {r.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Text style={styles.reminderNote}>
                <Ionicons name="notifications" size={11} /> Always notified at due time
              </Text>
            </View>
          )}

          {pickerMode && (
            <DateTimePicker
              value={dueDate || new Date()}
              mode={pickerMode}
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={onPickerChange}
              minimumDate={pickerMode === 'date' ? new Date() : undefined}
            />
          )}
          {Platform.OS === 'ios' && pickerMode && (
            <TouchableOpacity style={styles.donePicker} onPress={() => setPickerMode(null)}>
              <Text style={styles.donePickerText}>Done</Text>
            </TouchableOpacity>
          )}

          <Text style={styles.createdAt}>
            Created {format(new Date(task.createdAt), 'MMM dd, yyyy · h:mm a')}
          </Text>

          <View style={styles.actions}>
            <CustomButton title="Save Changes" onPress={handleSave} loading={loading} disabled={!isDirty} />
            <CustomButton
              title="Delete Task"
              onPress={handleDelete}
              variant="danger"
              icon={<Ionicons name="trash-outline" size={18} color="#EF4444" />}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const makeStyles = (colors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: SPACING.md, paddingBottom: SPACING.xl },
  toggleRow: { flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.md },
  statusRow: {
    flexDirection: 'row', alignItems: 'center', gap: SPACING.sm,
    backgroundColor: colors.card, borderRadius: 14, padding: SPACING.md,
    borderWidth: 1.5, borderColor: colors.border,
  },
  statusRowFlex: { flex: 1 },
  statusRowCompleted: { backgroundColor: '#F0FDF4', borderColor: '#10B981' },
  pinRow: { paddingHorizontal: SPACING.md },
  pinRowActive: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  pinTextActive: { color: colors.primary },
  statusCheck: {
    width: 24, height: 24, borderRadius: 8, borderWidth: 2,
    borderColor: colors.border, alignItems: 'center', justifyContent: 'center',
  },
  statusCheckDone: { backgroundColor: '#10B981', borderColor: '#10B981' },
  statusText: { fontSize: FONTS.sizes.base, fontWeight: '600', color: colors.textSecondary },
  statusTextDone: { color: '#10B981' },
  section: { marginBottom: SPACING.md },
  sectionLabel: {
    fontSize: FONTS.sizes.sm, fontWeight: '600', color: colors.textSecondary,
    marginBottom: SPACING.sm, letterSpacing: 0.2,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  priorityChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm,
    borderRadius: 20, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.card,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  chipText: { fontSize: FONTS.sizes.sm, fontWeight: '600', color: colors.textSecondary },
  categoryChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm,
    borderRadius: 20, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.card,
  },
  categoryChipActive: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  categoryChipTextActive: { color: colors.primary },
  reminderChip: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm,
    borderRadius: 20, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.card,
  },
  reminderChipActive: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  reminderChipTextActive: { color: colors.primary },
  reminderNote: { fontSize: FONTS.sizes.xs, color: colors.textTertiary, marginTop: SPACING.xs },
  dateBtn: {
    flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 50,
    backgroundColor: colors.card, borderRadius: 12, borderWidth: 1.5,
    borderColor: colors.border, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm,
  },
  dateBtnText: { flex: 1, fontSize: FONTS.sizes.base, color: colors.textTertiary },
  dateBtnTextActive: { color: colors.textPrimary, fontWeight: '500' },
  donePicker: { alignSelf: 'flex-end', paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm },
  donePickerText: { fontSize: FONTS.sizes.base, fontWeight: '700', color: colors.primary },
  createdAt: { fontSize: FONTS.sizes.xs, color: colors.textTertiary, textAlign: 'center', marginBottom: SPACING.lg },
  actions: { gap: SPACING.sm },
});

export default TaskDetailScreen;
