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
import { updateTask, deleteTask } from '../../services/taskService';
import { useTheme } from '../../context/ThemeContext';
import InputField from '../../components/InputField';
import CustomButton from '../../components/CustomButton';
import { PRIORITY, PRIORITY_COLORS, SPACING, FONTS } from '../../utils/constants';

const PRIORITIES = [PRIORITY.HIGH, PRIORITY.MEDIUM, PRIORITY.LOW];

const TaskDetailScreen = ({ route, navigation }) => {
  const { task } = route.params;
  const { colors } = useTheme();
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description || '');
  const [priority, setPriority] = useState(task.priority || PRIORITY.MEDIUM);
  const [dueDate, setDueDate] = useState(task.dueDate ? new Date(task.dueDate) : null);
  const [completed, setCompleted] = useState(task.completed);
  const [showPicker, setShowPicker] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [isDirty, setIsDirty] = useState(false);

  const styles = useMemo(() => makeStyles(colors), [colors]);

  useEffect(() => {
    const changed =
      title !== task.title ||
      description !== (task.description || '') ||
      priority !== (task.priority || PRIORITY.MEDIUM) ||
      completed !== task.completed ||
      (dueDate?.toISOString() || null) !== (task.dueDate ? new Date(task.dueDate).toISOString() : null);
    setIsDirty(changed);
  }, [title, description, priority, dueDate, completed]);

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
      await updateTask(task.id, { title: title.trim(), description: description.trim(), priority, dueDate, completed });
      navigation.goBack();
    } catch {
      Alert.alert('Error', 'Failed to update task. Please try again.');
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

  const onDateChange = (event, selected) => {
    if (Platform.OS === 'android') setShowPicker(false);
    if (selected) setDueDate(selected);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {/* Status toggle */}
          <TouchableOpacity
            style={[styles.statusRow, completed && styles.statusRowCompleted]}
            onPress={() => setCompleted((c) => !c)}
            activeOpacity={0.75}
          >
            <View style={[styles.statusCheck, completed && styles.statusCheckDone]}>
              {completed && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
            </View>
            <Text style={[styles.statusText, completed && styles.statusTextDone]}>
              {completed ? 'Completed' : 'Mark as complete'}
            </Text>
          </TouchableOpacity>

          <InputField
            label="Title *"
            placeholder="Task title"
            value={title}
            onChangeText={(t) => { setTitle(t); setErrors((e) => ({ ...e, title: '' })); }}
            autoCapitalize="sentences"
            icon="create-outline"
            error={errors.title}
          />
          <InputField
            label="Description"
            placeholder="Add details..."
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
            <View style={styles.priorityRow}>
              {PRIORITIES.map((p) => {
                const pStyle = PRIORITY_COLORS[p];
                const isSelected = priority === p;
                return (
                  <TouchableOpacity
                    key={p}
                    style={[
                      styles.priorityChip,
                      { borderColor: pStyle.dot },
                      isSelected && { backgroundColor: pStyle.bg },
                    ]}
                    onPress={() => setPriority(p)}
                  >
                    <View style={[styles.dot, { backgroundColor: pStyle.dot }]} />
                    <Text style={[styles.chipText, { color: isSelected ? pStyle.text : colors.textSecondary }]}>
                      {p}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Due date */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Due Date</Text>
            <TouchableOpacity style={styles.dateBtn} onPress={() => setShowPicker(true)}>
              <Ionicons name="calendar-outline" size={18} color={dueDate ? colors.primary : colors.textTertiary} />
              <Text style={[styles.dateBtnText, dueDate && styles.dateBtnTextActive]}>
                {dueDate ? format(dueDate, 'EEEE, MMM dd, yyyy') : 'No due date set'}
              </Text>
              {dueDate && (
                <TouchableOpacity onPress={() => setDueDate(null)}>
                  <Ionicons name="close-circle" size={18} color={colors.textTertiary} />
                </TouchableOpacity>
              )}
            </TouchableOpacity>
          </View>

          {showPicker && (
            <DateTimePicker
              value={dueDate || new Date()}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={onDateChange}
              themeVariant="light"
            />
          )}
          {Platform.OS === 'ios' && showPicker && (
            <TouchableOpacity style={styles.donePicker} onPress={() => setShowPicker(false)}>
              <Text style={styles.donePickerText}>Done</Text>
            </TouchableOpacity>
          )}

          <Text style={styles.createdAt}>
            Created {format(new Date(task.createdAt), 'MMM dd, yyyy · h:mm a')}
          </Text>

          <View style={styles.actions}>
            <CustomButton title="Save Changes" onPress={handleSave} loading={loading} disabled={!isDirty} style={styles.saveBtn} />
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
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    padding: SPACING.md,
    paddingBottom: SPACING.xl,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  statusRowCompleted: {
    backgroundColor: '#F0FDF4',
    borderColor: '#10B981',
  },
  statusCheck: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusCheckDone: {
    backgroundColor: '#10B981',
    borderColor: '#10B981',
  },
  statusText: {
    fontSize: FONTS.sizes.base,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  statusTextDone: {
    color: '#10B981',
  },
  section: {
    marginBottom: SPACING.md,
  },
  sectionLabel: {
    fontSize: FONTS.sizes.sm,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: SPACING.sm,
    letterSpacing: 0.2,
  },
  priorityRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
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
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  chipText: {
    fontSize: FONTS.sizes.sm,
    fontWeight: '600',
  },
  dateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    height: 50,
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingHorizontal: SPACING.md,
  },
  dateBtnText: {
    flex: 1,
    fontSize: FONTS.sizes.base,
    color: colors.textTertiary,
  },
  dateBtnTextActive: {
    color: colors.textPrimary,
    fontWeight: '500',
  },
  donePicker: {
    alignSelf: 'flex-end',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  donePickerText: {
    fontSize: FONTS.sizes.base,
    fontWeight: '700',
    color: colors.primary,
  },
  createdAt: {
    fontSize: FONTS.sizes.xs,
    color: colors.textTertiary,
    textAlign: 'center',
    marginBottom: SPACING.lg,
  },
  actions: {
    gap: SPACING.sm,
  },
  saveBtn: {},
});

export default TaskDetailScreen;
