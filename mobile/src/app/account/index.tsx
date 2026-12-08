import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { router } from 'expo-router';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';

import { Button, Copy, Page, ui } from '@/components/daily-ui';
import { AccountField } from '@/components/account-field';
import {
  accountActions,
  accountRedirect,
  socialEnabled,
  useAccount,
} from '@/lib/account';
import { accountIssue, type AccountIssue } from '@/lib/account-model';

WebBrowser.maybeCompleteAuthSession();
type Mode = 'login' | 'signup' | 'recover' | 'confirm';
export default function AccountScreen() {
  const { t } = useTranslation();
  const { session, configured, ready, error: sessionError } = useAccount();
  const [mode, setMode] = useState<Mode>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AccountIssue | null>(null);
  const [message, setMessage] = useState<'sent' | 'recoverySent' | null>(null);
  const pending = useRef(false);
  function changeMode(next: Mode) {
    setMode(next);
    setError(null);
    setMessage(null);
    setPassword('');
    setConfirmation('');
  }
  async function run(operation: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await operation();
    } catch (error) {
      setError(accountIssue(error));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  async function submit() {
    await run(async () => {
      if (mode === 'login') {
        await accountActions.signIn(email, password);
        setPassword('');
      }
      if (mode === 'signup') {
        if (password !== confirmation) {
          setError('mismatch');
          return;
        }
        const result = await accountActions.signUp(email, password);
        setPassword('');
        setConfirmation('');
        if (result.needsConfirmation) {
          setMode('confirm');
          setMessage('sent');
        }
      }
      if (mode === 'recover') {
        await accountActions.recover(email);
        setMessage('recoverySent');
      }
      if (mode === 'confirm') {
        await accountActions.resend(email);
        setMessage('sent');
      }
    });
  }
  async function social(provider: 'google' | 'apple') {
    await run(async () => {
      const url = await accountActions.oauth(provider);
      if (Platform.OS === 'web') {
        window.location.assign(url);
        return;
      }
      const result = await WebBrowser.openAuthSessionAsync(
        url,
        accountRedirect,
      );
      if (result.type !== 'success') return;
      const parsed = new URL(result.url);
      const code = parsed.searchParams.get('code');
      if (!code) {
        setError('expired');
        return;
      }
      router.replace({
        pathname: '/account/callback',
        params: {
          code,
          ...(parsed.searchParams.get('sb_flow_id')
            ? { sb_flow_id: parsed.searchParams.get('sb_flow_id')! }
            : {}),
        },
      });
    });
  }
  const disabled = busy || !configured || !ready;
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Page>
        <Button
          secondary
          label={t('flow.back')}
          disabled={busy}
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/');
          }}
        />
        <Copy accessibilityRole="header" style={ui.title}>
          {t(session ? 'account.connected' : `account.titles.${mode}`)}
        </Copy>
        {session ? (
          <View style={ui.section}>
            <Copy>{session.user.email}</Copy>
            <Button
              label={t('account.continue')}
              disabled={busy}
              onPress={() => router.replace('/')}
            />
            <Button
              secondary
              label={t('account.changePassword')}
              disabled={busy}
              onPress={() => router.push('/account/password')}
            />
            <Button
              secondary
              label={t('account.signOut')}
              disabled={busy}
              onPress={() => run(() => accountActions.signOut())}
            />
          </View>
        ) : (
          <>
            <AccountField
              kind="email"
              value={email}
              onChange={setEmail}
              disabled={busy}
            />
            {(mode === 'login' || mode === 'signup') && (
              <AccountField
                kind="password"
                newPassword={mode === 'signup'}
                value={password}
                onChange={setPassword}
                disabled={busy}
              />
            )}
            {mode === 'signup' && (
              <>
                <Copy style={ui.subtitle}>{t('account.passwordHint')}</Copy>
                <AccountField
                  kind="password"
                  confirmation
                  value={confirmation}
                  onChange={setConfirmation}
                  disabled={busy}
                />
              </>
            )}
            {mode === 'confirm' && (
              <Copy style={ui.subtitle}>{t('account.confirmBody')}</Copy>
            )}
            {message && (
              <Copy accessibilityRole="alert">{t(`account.${message}`)}</Copy>
            )}
            <Button
              label={t(busy ? 'account.wait' : `account.actions.${mode}`)}
              disabled={disabled}
              onPress={submit}
            />
            <Button
              secondary
              label={t(
                mode === 'login'
                  ? 'account.createAccount'
                  : 'account.haveAccount',
              )}
              disabled={busy}
              onPress={() => changeMode(mode === 'login' ? 'signup' : 'login')}
            />
            {mode === 'login' && (
              <Button
                secondary
                label={t('account.forgot')}
                disabled={busy}
                onPress={() => changeMode('recover')}
              />
            )}
            {socialEnabled && (mode === 'login' || mode === 'signup') && (
              <View style={ui.section}>
                <Button
                  secondary
                  disabled={disabled}
                  label={t('account.google')}
                  onPress={() => social('google')}
                />
                {Platform.OS !== 'android' && (
                  <Button
                    secondary
                    disabled={disabled}
                    label={t('account.apple')}
                    onPress={() => social('apple')}
                  />
                )}
              </View>
            )}
          </>
        )}
        {!configured && (
          <Copy style={ui.notice}>{t('account.errors.unavailable')}</Copy>
        )}
        {(error || sessionError) && (
          <Copy accessibilityRole="alert" style={ui.notice}>
            {t(`account.errors.${error ?? 'generic'}`)}
          </Copy>
        )}
      </Page>
    </KeyboardAvoidingView>
  );
}
