import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { stackScreenOptions } from '@/constants/navigation';
import { useTheme } from '@/constants/theme';

// Ao sair da conta ou entrar sem profissão, o onboarding começa pelas boas-vindas.
export const unstable_settings = { anchor: 'welcome' };

export default function OnboardingLayout() {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <Stack screenOptions={{ ...stackScreenOptions(theme), headerTitle: '', headerBackTitle: t('common.back') }}>
      <Stack.Screen name="welcome" options={{ headerShown: false }} />
      <Stack.Screen name="waitlist" options={{ presentation: 'modal' }} />
    </Stack>
  );
}
