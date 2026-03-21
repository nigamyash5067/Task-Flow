import React, { useState, useMemo } from 'react';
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
import { createTask } from '../../services/taskService';
import InputField from '../../components/InputField';
import CustomButton from '../../components/CustomButton';
import { PRIORITY, PRIORITY_COLORS, SPACING, FONTS } from '../../utils/constants';

const PRIORITIES = [PRIORITY.HIGH, PRIORITY.MEDIUM, PRIORITY.LOW];

const AddTaskScreen = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState(PRIORITY.MEDIUM);
  const [dueDate, setDueDate] = useState(null);
  const [showPicker, setShowPicker] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const styles = useMemo(() => makeStyles(colors), [colors]);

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
        dueDate,
      });
      navigation.goBack();
    } catch {
      Alert.alert('Error', 'Failed to create task. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const onDateChange = (event, selected) => {
    if (Platform.OS === 'android') setShowPicker(false);
    if (selected) setDueDate(selected);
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
                    <View style={[styles.priorityDot, { backgroundColor: pStyle.dot }]} />
                    <Text style={[styles.priorityChipText, { color: isSelected ? pStyle.text : colors.textSecondary }]}>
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
                {dueDate ? format(dueDate, 'EEEE, MMM dd, yyyy') : 'Select a date (optional)'}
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
              minimumDate={new Date()}
              themeVariant="light"
            />
          )}
          {Platform.OS === 'ios' && showPicker && (
            <TouchableOpacity style={styles.donePicker} onPress={() => setShowPicker(false)}>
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
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    padding: SPACING.md,
    paddingBottom: SPACING.xl,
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
  priorityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  priorityChipText: {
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
    marginBottom: SPACING.sm,
  },
  donePickerText: {
    fontSize: FONTS.sizes.base,
    fontWeight: '700',
    color: colors.primary,
  },
  createBtn: {
    marginTop: SPACING.md,
  },
});

export default AddTaskScreen;
