import * as Notifications from 'expo-notifications';
import { IosAuthorizationStatus, AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import i18n from './i18n';
import {
  createReminderController,
  ownsReminder,
  REMINDER_MARKER,
  type ReminderKind,
} from './reminder-controller';

const CHANNEL = 'dailycards-reminders';

Notifications.setNotificationHandler({
  handleNotification: async (notification) => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: !ownsReminder(notification.request.content.data ?? {}),
    shouldSetBadge: !ownsReminder(notification.request.content.data ?? {}),
  }),
});

function allowed(permission: Notifications.NotificationPermissionsStatus) {
  return (
    permission.granted ||
    permission.ios?.status === IosAuthorizationStatus.AUTHORIZED ||
    permission.ios?.status === IosAuthorizationStatus.PROVISIONAL ||
    permission.ios?.status === IosAuthorizationStatus.EPHEMERAL
  );
}

export const reminderService = createReminderController({
  supported: true,
  prepare: async () => {
    if (Platform.OS === 'android')
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: i18n.t('reminders.title'),
        importance: AndroidImportance.DEFAULT,
      });
  },
  permission: async (request) => {
    const result = request
      ? await Notifications.requestPermissionsAsync({
          ios: { allowAlert: true, allowBadge: false, allowSound: false },
        })
      : await Notifications.getPermissionsAsync();
    return { allowed: allowed(result), canAskAgain: result.canAskAgain };
  },
  list: async () =>
    (await Notifications.getAllScheduledNotificationsAsync()).map(
      (request) => ({
        identifier: request.identifier,
        data: request.content.data ?? {},
      }),
    ),
  schedule: async (kind: ReminderKind, time: string | null) => {
    const [hour, minute] = (time ?? '00:00').split(':').map(Number);
    return Notifications.scheduleNotificationAsync({
      content: {
        title: i18n.t('app.name'),
        body: i18n.t(kind === 'test' ? 'reminders.testBody' : 'reminders.body'),
        sound: false,
        data: { marker: REMINDER_MARKER, kind, time, url: '/' },
      },
      trigger:
        kind === 'test'
          ? {
              type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
              seconds: 5,
              repeats: false,
              channelId: CHANNEL,
            }
          : {
              type: Notifications.SchedulableTriggerInputTypes.DAILY,
              hour,
              minute,
              delivery: 'bestEffort',
              channelId: CHANNEL,
            },
    });
  },
  cancel: (id) => Notifications.cancelScheduledNotificationAsync(id),
});

let lastHandled: string | null = null;
function consume(response: Notifications.NotificationResponse | null) {
  if (
    !response ||
    response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER ||
    !ownsReminder(response.notification.request.content.data ?? {})
  )
    return false;
  const key = `${response.notification.request.identifier}:${response.notification.date}`;
  if (lastHandled === key) return false;
  lastHandled = key;
  Notifications.clearLastNotificationResponse();
  return true;
}

export function subscribeReminderPress(listener: () => void) {
  const subscription = Notifications.addNotificationResponseReceivedListener(
    (response) => {
      if (consume(response)) listener();
    },
  );
  return () => subscription.remove();
}
export function consumeInitialReminderPress() {
  return consume(Notifications.getLastNotificationResponse());
}
