import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { router } from 'expo-router';
import { KeyboardAvoidingView, Platform } from 'react-native';
import { AccountField } from '@/components/account-field';
import { Button, Copy, Page, ui } from '@/components/daily-ui';
import { accountActions, useAccount } from '@/lib/account';
import { accountIssue, type AccountIssue } from '@/lib/account-model';

export default function PasswordScreen() {
  const { t } = useTranslation();
  const { session, ready } = useAccount();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<AccountIssue | null>(null);
  const pending = useRef(false);
  async function save() {
    if (pending.current) return;
    if (password !== confirmation) {
      setError('mismatch');
      return;
    }
    pending.current = true;
    setBusy(true);
    setError(null);
    try {
      await accountActions.updatePassword(password);
      setPassword('');
      setConfirmation('');
      setSaved(true);
    } catch (error) {
      setError(accountIssue(error));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Page>
        <Copy style={ui.title}>{t('account.newPassword')}</Copy>
        {!session ? (
          <>
            <Copy style={ui.notice}>
              {t(ready ? 'account.errors.session' : 'account.wait')}
            </Copy>
            <Button
              label={t('account.haveAccount')}
              onPress={() => router.replace('/account')}
            />
          </>
        ) : saved ? (
          <>
            <Copy accessibilityRole="alert">{t('account.passwordSaved')}</Copy>
            <Button
              label={t('account.continue')}
              onPress={() => router.replace('/account')}
            />
          </>
        ) : (
          <>
            <Copy style={ui.subtitle}>{t('account.passwordHint')}</Copy>
            <AccountField
              kind="password"
              newPassword
              value={password}
              onChange={setPassword}
              disabled={busy}
            />
            <AccountField
              kind="password"
              confirmation
              value={confirmation}
              onChange={setConfirmation}
              disabled={busy}
            />
            {error && (
              <Copy accessibilityRole="alert" style={ui.notice}>
                {t(`account.errors.${error}`)}
              </Copy>
            )}
            <Button
              label={t(busy ? 'account.wait' : 'account.savePassword')}
              disabled={busy}
              onPress={save}
            />
            <Button
              secondary
              label={t('account.cancel')}
              disabled={busy}
              onPress={() => router.replace('/account')}
            />
          </>
        )}
      </Page>
    </KeyboardAvoidingView>
  );
}
