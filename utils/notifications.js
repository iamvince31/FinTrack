import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

// Configure how notifications appear when app is in foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Request permission and return true if granted. */
export async function requestNotificationPermission() {
  if (!Device.isDevice) return false; // won't work on emulator for push, but local notifs work
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

/** Fire an immediate local notification. */
export async function sendLocalNotification(title, body) {
  try {
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true },
      trigger: null, // immediate
    });
  } catch (e) {
    console.error('Error sending notification', e);
  }
}

/** Schedule a daily reminder at the given hour and minute (24h). 
 *  Cancels any existing reminder with the same identifier first.
 */
export async function scheduleDailyReminder(hour, minute) {
  try {
    await Notifications.cancelScheduledNotificationAsync('daily_reminder').catch(() => {});
    await Notifications.scheduleNotificationAsync({
      identifier: 'daily_reminder',
      content: {
        title: '💰 FinTrack Reminder',
        body: "Don't forget to log today's expenses!",
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
      },
    });
    return true;
  } catch (e) {
    console.error('Error scheduling reminder', e);
    return false;
  }
}

/** Cancel the daily reminder. */
export async function cancelDailyReminder() {
  try {
    await Notifications.cancelScheduledNotificationAsync('daily_reminder');
  } catch (e) {
    console.error('Error cancelling reminder', e);
  }
}

/** Check if a daily reminder is currently scheduled. */
export async function getDailyReminderStatus() {
  try {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    return all.find(n => n.identifier === 'daily_reminder') || null;
  } catch (e) {
    return null;
  }
}

/** Send a budget alert notification for a category. */
export async function sendBudgetAlert(categoryLabel, emoji, pct, isOver) {
  const title = isOver
    ? `${emoji} ${categoryLabel} Budget Exceeded!`
    : `${emoji} ${categoryLabel} Budget Warning`;
  const body = isOver
    ? `You've gone over your ${categoryLabel} budget (${pct.toFixed(0)}% used).`
    : `You've used ${pct.toFixed(0)}% of your ${categoryLabel} budget.`;
  await sendLocalNotification(title, body);
}
