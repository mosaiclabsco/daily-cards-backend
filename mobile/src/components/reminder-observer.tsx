import { useEffect } from 'react';
import { router, useRootNavigationState } from 'expo-router';

import {
  consumeInitialReminderPress,
  subscribeReminderPress,
} from '@/lib/reminders';

export function ReminderObserver() {
  const navigation = useRootNavigationState();
  useEffect(() => {
    if (!navigation?.key) return;
    const open = () => router.navigate('/');
    const unsubscribe = subscribeReminderPress(open);
    if (consumeInitialReminderPress()) open();
    return unsubscribe;
  }, [navigation?.key]);
  return null;
}
