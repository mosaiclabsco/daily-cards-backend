import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button, Copy, Page, ui } from '@/components/daily-ui';
import { accountActions } from '@/lib/account';
import {
  accountIssue,
  callbackCode,
  type AccountIssue,
} from '@/lib/account-model';

export default function AccountCallback() {
  const params = useLocalSearchParams<{
    code?: string;
    sb_flow_id?: string;
    error?: string;
    error_code?: string;
  }>();
  const [error, setError] = useState<AccountIssue | null>(null);
  const { t } = useTranslation();
  const { code, sb_flow_id, error: providerError, error_code } = params;
  useEffect(() => {
    let active = true;
    async function complete() {
      try {
        const parsed = callbackCode({
          code,
          sb_flow_id,
          error: providerError,
          error_code,
        });
        const recovery = await accountActions.complete(
          parsed.code,
          parsed.flowId,
        );
        if (active) router.replace(recovery ? '/account/password' : '/account');
      } catch (error) {
        if (active) setError(accountIssue(error));
      }
    }
    void complete();
    return () => {
      active = false;
    };
  }, [code, sb_flow_id, providerError, error_code]);
  return (
    <Page>
      <Copy style={ui.title}>
        {t(error ? 'account.linkFailed' : 'account.wait')}
      </Copy>
      {error && (
        <>
          <Copy accessibilityRole="alert" style={ui.notice}>
            {t(`account.errors.${error}`)}
          </Copy>
          <Button
            label={t('account.haveAccount')}
            onPress={() => router.replace('/account')}
          />
        </>
      )}
    </Page>
  );
}
