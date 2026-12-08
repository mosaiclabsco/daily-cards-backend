import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Brand, Button, Copy, Page, palette } from '@/components/daily-ui';

export function Welcome({ onStart }: { onStart: () => void }) {
  const { t } = useTranslation();
  return (
    <Page fill footer={<Button label={t('intro.start')} onPress={onStart} />}>
      <View style={styles.content}>
        <Brand prominent />
        <View style={styles.message}>
          <Copy accessibilityRole="header" style={styles.title}>
            {t('intro.title')}
          </Copy>
          <Copy style={styles.description}>{t('intro.description')}</Copy>
        </View>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, justifyContent: 'center', paddingVertical: 40, gap: 64 },
  message: { gap: 20 },
  title: {
    fontSize: 48,
    lineHeight: 53,
    fontWeight: '600',
    letterSpacing: -2,
    color: palette.ink,
  },
  description: {
    fontSize: 18,
    lineHeight: 28,
    color: palette.muted,
    maxWidth: 330,
  },
});
