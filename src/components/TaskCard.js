import React, { useCallback, useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { PRIORITY_COLORS, SPACING, FONTS } from '../utils/constants';
import { format } from 'date-fns';

const TaskCard = React.memo(({ task, onToggle, onPress, onDelete, onPin, drag, isActive }) => {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const priorityStyle = PRIORITY_COLORS[task.priority] || PRIORITY_COLORS.Medium;

  const handleToggle = useCallback(() => onToggle(task.id, task.completed), [task.id, task.completed, onToggle]);
  const handlePress = useCallback(() => onPress(task), [task, onPress]);
  const handleDelete = useCallback(() => onDelete(task.id), [task.id, onDelete]);
  const handlePin = useCallback(() => onPin?.(task.id, task.pinned), [task.id, task.pinned, onPin]);

  return (
    <TouchableOpacity style={[styles.card, task.pinned && styles.cardPinned, isActive && styles.cardDragging]} onPress={handlePress} activeOpacity={0.75}>
      <View style={styles.row}>
        <TouchableOpacity
          style={[styles.checkbox, task.completed && styles.checkboxChecked]}
          onPress={handleToggle}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          {task.completed && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
        </TouchableOpacity>

        <View style={styles.content}>
          <View style={styles.titleRow}>
            <Text style={[styles.title, task.completed && styles.titleCompleted]} numberOfLines={2}>
              {task.title}
            </Text>
            <TouchableOpacity onPress={handlePin} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons
                name={task.pinned ? 'bookmark' : 'bookmark-outline'}
                size={16}
                color={task.pinned ? colors.primary : colors.textTertiary}
              />
            </TouchableOpacity>
            <TouchableOpacity onPress={handleDelete} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="trash-outline" size={18} color={colors.textTertiary} />
            </TouchableOpacity>
          </View>

          {task.description ? (
            <Text style={styles.description} numberOfLines={2}>
              {task.description}
            </Text>
          ) : null}

          <View style={styles.footer}>
            {task.category ? (
              <View style={styles.categoryBadge}>
                <Ionicons name="folder-outline" size={10} color={colors.textSecondary} />
                <Text style={styles.categoryBadgeText} numberOfLines={1}>{task.category}</Text>
              </View>
            ) : null}
            <View style={[styles.priorityBadge, { backgroundColor: priorityStyle.bg }]}>
              <View style={[styles.priorityDot, { backgroundColor: priorityStyle.dot }]} />
              <Text style={[styles.priorityText, { color: priorityStyle.text }]}>{task.priority || 'Medium'}</Text>
            </View>

            {task.dueDate && (
              <View style={styles.dueDateRow}>
                <Ionicons
                  name="calendar-outline"
                  size={12}
                  color={isOverdue(task.dueDate, task.completed) ? colors.danger : colors.textTertiary}
                />
                <Text style={[styles.dueDate, isOverdue(task.dueDate, task.completed) && styles.dueDateOverdue]}>
                  {hasTime(task.dueDate)
                    ? format(new Date(task.dueDate), 'MMM dd, h:mm a')
                    : format(new Date(task.dueDate), 'MMM dd')}
                </Text>
                {(task.reminders?.length > 0 || task.reminder != null) && (
                  <Ionicons name="notifications" size={11} color={colors.primary} style={{ marginLeft: 2 }} />
                )}
              </View>
            )}
          </View>
        </View>
        <TouchableOpacity
          onLongPress={drag}
          delayLongPress={150}
          style={styles.dragHandle}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="reorder-three-outline" size={22} color={colors.textTertiary} />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
});

const isOverdue = (dueDate, completed) => {
  if (completed) return false;
  return new Date(dueDate) < new Date();
};

const hasTime = (dueDate) => {
  const d = new Date(dueDate);
  return d.getHours() !== 0 || d.getMinutes() !== 0;
};

const makeStyles = (colors) => StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: SPACING.md,
    marginHorizontal: SPACING.md,
    marginBottom: SPACING.sm + 2,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 3,
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
  },
  cardPinned: {
    borderLeftColor: colors.primary,
  },
  cardDragging: {
    shadowOpacity: 0.18,
    elevation: 8,
    opacity: 0.95,
  },
  dragHandle: {
    paddingLeft: SPACING.xs,
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm + 4,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  content: {
    flex: 1,
    gap: SPACING.xs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  title: {
    flex: 1,
    fontSize: FONTS.sizes.base,
    fontWeight: '600',
    color: colors.textPrimary,
    lineHeight: 22,
  },
  titleCompleted: {
    textDecorationLine: 'line-through',
    color: colors.textTertiary,
  },
  description: {
    fontSize: FONTS.sizes.sm,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  priorityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: 20,
    gap: 5,
  },
  priorityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  priorityText: {
    fontSize: FONTS.sizes.xs,
    fontWeight: '600',
  },
  dueDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  dueDate: {
    fontSize: FONTS.sizes.xs,
    color: colors.textTertiary,
    fontWeight: '500',
  },
  dueDateOverdue: {
    color: colors.danger,
  },
  categoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: 20,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    maxWidth: 90,
  },
  categoryBadgeText: {
    fontSize: FONTS.sizes.xs,
    color: colors.textSecondary,
    fontWeight: '500',
  },
});

export default TaskCard;
