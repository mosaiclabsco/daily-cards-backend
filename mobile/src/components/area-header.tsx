import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';

import { Copy, palette, ui } from '@/components/daily-ui';
import { areas, usePreview } from '@/lib/preview';

export function AreaHeader() {
  const { t } = useTranslation();
  const { area, changeArea } = usePreview();
  const current = areas.find((item) => item.slug === area);
  return (
    <View
      style={[
        ui.row,
        { borderBottomWidth: 1, borderColor: palette.line, paddingBottom: 18 },
      ]}
    >
      <Copy style={{ fontSize: 13, fontWeight: '600', flex: 1 }}>
        {current ? t(`area.${current.key}`) : ''}
      </Copy>
      <Pressable
        accessibilityRole="button"
        hitSlop={8}
        onPress={() => {
          router.replace('/');
          changeArea();
        }}
      >
        <Copy style={ui.link}>{t('reading.changeArea')}</Copy>
      </Pressable>
    </View>
  );
}

export function NoSamples() {
  const { t } = useTranslation();
  const { chooseArea, relationship } = usePreview();
  return (
    <View style={ui.empty}>
      <Copy style={ui.heading}>{t('preview.noSamplesTitle')}</Copy>
      <Copy style={ui.subtitle}>{t('preview.noSamplesBody')}</Copy>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          chooseArea('software', relationship);
          router.replace('/');
        }}
      >
        <Copy style={ui.link}>{t('preview.trySoftware')}</Copy>
      </Pressable>
    </View>
  );
}
