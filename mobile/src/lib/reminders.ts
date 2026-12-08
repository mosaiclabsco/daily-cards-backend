import { createReminderController } from './reminder-controller';

export const reminderService = createReminderController({
  supported: false,
  prepare: async () => {},
  permission: async () => ({ allowed: false, canAskAgain: false }),
  list: async () => [],
  schedule: async () => {
    throw new Error('Local notifications require a native device');
  },
  cancel: async () => {},
});

export function subscribeReminderPress(_listener: () => void) {
  return () => {};
}
export function consumeInitialReminderPress() {
  return false;
}
