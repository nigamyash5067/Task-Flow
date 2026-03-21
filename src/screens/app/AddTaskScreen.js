import React, { useState, useMemo, useEffect } from 'react';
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
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import useTaskService from '../../hooks/useTaskService';
import { getCategories } from '../../services/categoryService';
import InputField from '../../components/InputField';
import CustomButton from '../../components/CustomButton';
import { PRIORITY, PRIORITY_COLORS, SPACING, FONTS } from '../../utils/constants';

const PRIORITIES = [PRIORITY.HIGH, PRIORITY.MEDIUM, PRIORITY.LOW];
const EARLY_REMINDERS = [
  { label: '30 min before', value: 30 },
  { label: '1 hr before', value: 60 },
  { label: '2 hrs before', value: 120 },
];

const AddTaskScreen = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const { createTask } = useTaskService();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState(PRIORITY.MEDIUM);
  const [dueDate, setDueDate] = useState(null);
  const [dueTime, setDueTime] = useState(null); // { hours, minutes }
  const [reminders, setReminders] = useState([]);
  const [category, setCategory] = useState(null);
  const [categories, setCategories] = useState([]);
  const [pickerMode, setPickerMode] = useState(null); // 'date' | 'time' | null
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => { getCategories().then(setCategories); }, []);

  const styles = useMemo(() => makeStyles(colors), [colors]);

  // Combined dueDateTime — only valid when both date AND time are chosen
  const dueDateTime = useMemo(() => {
    if (!dueDate || !dueTime) return null;
    const d = new Date(dueDate);
    d.setHours(dueTime.hours, dueTime.minutes, 0, 0);
    return d;
  }, [dueDate, dueTime]);

  const dueDateLabel = useMemo(() => {
    if (!dueDate) return 'Select date & time';
    if (!dueTime) return `${format(dueDate, 'EEE, MMM dd')} — tap to add time`;
    return format(dueDateTime, 'EEE, MMM dd · h:mm a');
  }, [dueDate, dueTime, dueDateTime]);

  const validate = () => {
    const newErrors = {};
    if (!title.trim()) newErrors.title = 'Title is required';
    else if (title.trim().length > 100) newErrors.title = 'Title must be under 100 characters';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleCreate = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      await createTask(user.uid, {
        title: title.trim(),
        description: description.trim(),
        priority,
        dueDate: dueDateTime || dueDate,
        reminders: dueDateTime ? reminders : [],
        category,
      });
      navigation.goBack();
    } catch (e) {
      console.error('[AddTaskScreen] createTask failed:', e);
      Alert.alert('Error', e?.message || 'Failed to create task. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const onPickerChange = (event, selected) => {
    if (Platform.OS === 'android') {
      if (event.type === 'dismissed') {
        setPickerMode(null);
        return;
      }
      if (pickerMode === 'date' && selected) {
        setDueDate(selected);
        // Immediately open time picker on Android
        setPickerMode('time');
        return;
      }
      if (pickerMode === 'time' && selected) {
        setDueTime({ hours: selected.getHours(), minutes: selected.getMinutes() });
        setPickerMode(null);
        return;
      }
    } else {
      // iOS — single picker handles both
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
          <InputField
            label="Task Title *"
            placeholder="What needs to be done?"
            value={title}
            onChangeText={(t) => { setTitle(t); setErrors((e) => ({ ...e, title: '' })); }}
            autoCapitalize="sentences"
            icon="create-outline"
            error={errors.title}
          />
          <InputField
            label="Description"
            placeholder="Add more details (optional)"
            value={description}
            onChangeText={setDescription}
            autoCapitalize="sentences"
            multiline
            numberOfLines={4}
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
                    <View style={[styles.priorityDot, { backgroundColor: pStyle.dot }]} />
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

          {/* Reminder — only if date+time selected */}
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

          {/* Date/Time Picker */}
          {pickerMode && (
            <DateTimePicker
              value={pickerMode === 'time' ? (dueDate || new Date()) : (dueDate || new Date())}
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

          <CustomButton
            title="Create Task"
            onPress={handleCreate}
            loading={loading}
            style={styles.createBtn}
            icon={<Ionicons name="add-circle-outline" size={20} color="#FFFFFF" />}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const makeStyles = (colors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: SPACING.md, paddingBottom: SPACING.xl },
  section: { marginBottom: SPACING.md },
  sectionLabel: {
    fontSize: FONTS.sizes.sm,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: SPACING.sm,
    letterSpacing: 0.2,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  priorityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  priorityDot: { width: 8, height: 8, borderRadius: 4 },
  chipText: { fontSize: FONTS.sizes.sm, fontWeight: '600', color: colors.textSecondary },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  categoryChipActive: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  categoryChipTextActive: { color: colors.primary },
  reminderChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  reminderChipActive: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  reminderChipTextActive: { color: colors.primary },
  reminderNote: {
    fontSize: FONTS.sizes.xs,
    color: colors.textTertiary,
    marginTop: SPACING.xs,
  },
  dateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: 50,
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  dateBtnText: { flex: 1, fontSize: FONTS.sizes.base, color: colors.textTertiary },
  dateBtnTextActive: { color: colors.textPrimary, fontWeight: '500' },
  donePicker: { alignSelf: 'flex-end', paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, marginBottom: SPACING.sm },
  donePickerText: { fontSize: FONTS.sizes.base, fontWeight: '700', color: colors.primary },
  createBtn: { marginTop: SPACING.md },
});

export default AddTaskScreen;
