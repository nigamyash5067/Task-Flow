import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export const requestPermissions = async () => {
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
};

export const setupAndroidChannel = async () => {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('task-reminders', {
      name: 'Task Reminders',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
      vibrationPattern: [0, 300, 200, 300],
      lightColor: '#5B4FCF',
    });
  }
};

const REMINDER_LABELS = {
  0: 'now',
  30: '30 minutes',
  60: '1 hour',
  120: '2 hours',
};


export const scheduleReminder = async (taskId, taskTitle, dueDateTime, reminderMinutes) => {
  try {
    const fireAt = new Date(dueDateTime.getTime() - reminderMinutes * 60 * 1000);
    const secondsUntilFire = Math.floor((fireAt.getTime() - Date.now()) / 1000);

    if (secondsUntilFire <= 0) return null; // already in the past

    const body = reminderMinutes === 0
      ? `"${taskTitle}" is due now`
      : `"${taskTitle}" is due in ${REMINDER_LABELS[reminderMinutes]}`;

    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: '⏰ Task Reminder',
        body,
        sound: 'default',
        data: { taskId },
      },
      trigger: {
        seconds: secondsUntilFire,
        channelId: 'task-reminders',
      },
    });

    return notificationId;
  } catch {
    return null;
  }
};

export const cancelReminder = async (notificationId) => {
  if (!notificationId) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {}
};

// Schedule at-due-time + all selected early reminders. Returns array of notification IDs.
export const scheduleReminders = async (taskId, taskTitle, dueDateTime, earlyMinutes = []) => {
  const allMinutes = [0, ...earlyMinutes]; // 0 = at due time, always included
  const ids = [];
  for (const mins of allMinutes) {
    const id = await scheduleReminder(taskId, taskTitle, dueDateTime, mins);
    if (id) ids.push(id);
  }
  return ids;
};

// Cancel all notification IDs in an array
export const cancelReminders = async (notificationIds) => {
  if (!notificationIds?.length) return;
  await Promise.all(notificationIds.map((id) => cancelReminder(id)));
};
