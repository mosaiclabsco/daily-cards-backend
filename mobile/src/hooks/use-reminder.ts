import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { reminderService } from '@/lib/reminders';

export function useReminder() {
  const state = useSyncExternalStore(
    reminderService.subscribe,
    reminderService.snapshot,
    reminderService.snapshot,
  );
  useEffect(() => {
    void reminderService.inspect();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void reminderService.inspect();
    });
    return () => subscription.remove();
  }, []);
  return state;
}
