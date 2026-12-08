import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Modal, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Button, Copy, Page, ui } from '@/components/daily-ui';
import { ReminderOptions } from '@/components/onboarding-details';
import { useReminder } from '@/hooks/use-reminder';
import { usePreview } from '@/lib/preview';
import { reminderService } from '@/lib/reminders';
import type { ReminderError } from '@/lib/reminder-controller';

export function ReminderSettings() {
  const { t } = useTranslation();
  const state = useReminder();
  const { onboarding, updateOnboarding } = usePreview();
  const [open, setOpen] = useState(false);
  const [time, setTime] = useState<string | null>(null);
  const [valid, setValid] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ReminderError | null>(null);
  const [testQueued, setTestQueued] = useState(false);
  async function save() {
    if (busy) return;
    setBusy(true);
    const result = await reminderService.configure(time);
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? 'operation');
      return;
    }
    updateOnboarding({ type: 'notification', value: time });
    setError(null);
    setOpen(false);
  }
  async function test() {
    if (busy) return;
    setBusy(true);
    setTestQueued(false);
    const result = await reminderService.test();
    setBusy(false);
    setError(result.ok ? null : (result.error ?? 'operation'));
    setTestQueued(result.ok);
  }
  const feedback = error && (
    <Copy accessibilityRole="alert" style={ui.notice}>
      {t(`reminders.errors.${error}`)}
    </Copy>
  );
  const settings = (state.status === 'blocked' || error === 'permission') && (
    <Button
      secondary
      label={t('reminders.settings')}
      disabled={busy}
      onPress={() => {
        void Linking.openSettings().catch(() => setError('operation'));
      }}
    />
  );
  return (
    <View style={ui.section}>
      <Copy style={ui.heading}>{t('reminders.title')}</Copy>
      <Copy>{t(`reminders.${state.status}`, { time: state.time })}</Copy>
      {feedback}
      {settings}
      {state.status !== 'unsupported' && (
        <Button
          secondary
          disabled={busy || state.status === 'loading'}
          label={t('reminders.configure')}
          onPress={() => {
            setTime(state.time ?? onboarding.notificationTime);
            setValid(true);
            setError(null);
            setTestQueued(false);
            setOpen(true);
          }}
        />
      )}
      {state.status === 'active' && (
        <Button
          secondary
          disabled={busy}
          label={t('reminders.test')}
          onPress={test}
        />
      )}
      {testQueued && (
        <Copy accessibilityRole="alert" style={ui.subtitle}>
          {t('reminders.testQueued')}
        </Copy>
      )}
      <Modal
        visible={open}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => {
          if (!busy) setOpen(false);
        }}
      >
        <SafeAreaProvider>
          <Page
            footer={
              <>
                {feedback}
                {settings}
                <Button
                  disabled={busy || !valid}
                  label={t(busy ? 'reminders.saving' : 'reminders.save')}
                  onPress={save}
                />
                <Button
                  secondary
                  disabled={busy}
                  label={t('reminders.cancel')}
                  onPress={() => setOpen(false)}
                />
              </>
            }
          >
            <Copy style={ui.title}>{t('reminders.title')}</Copy>
            {open && (
              <ReminderOptions
                value={time}
                onChange={setTime}
                disabled={busy}
                onValidityChange={setValid}
              />
            )}
          </Page>
        </SafeAreaProvider>
      </Modal>
    </View>
  );
}
