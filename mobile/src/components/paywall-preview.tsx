import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Copy, palette, ui } from '@/components/daily-ui';
import type { Relationship } from '@/lib/preview';

export function PaywallPreview({
  relationship,
}: {
  relationship: Relationship | null;
}) {
  const { t } = useTranslation();
  const [plan, setPlan] = useState<'annual' | 'monthly'>('annual');
  return (
    <View style={ui.section}>
      <View style={styles.promise}>
        <Copy style={styles.spark}>✦</Copy>
        <Copy style={styles.promiseText}>
          {t(`offer.message.${relationship ?? 'works'}`)}
        </Copy>
      </View>
      <View style={styles.benefits}>
        {['widget', 'archive', 'answers', 'review', 'professions'].map(
          (benefit) => (
            <View key={benefit} style={styles.benefit}>
              <Copy style={styles.tick}>✓</Copy>
              <Copy style={{ flex: 1, fontSize: 15 }}>
                {t(`offer.benefits.${benefit}`)}
              </Copy>
            </View>
          ),
        )}
      </View>
      {(['annual', 'monthly'] as const).map((value) => (
        <Pressable
          key={value}
          accessibilityRole="radio"
          accessibilityState={{ checked: plan === value }}
          onPress={() => {
            setPlan(value);
          }}
          style={[styles.plan, plan === value && styles.selected]}
        >
          <View style={{ flex: 1, gap: 4 }}>
            <View style={styles.planTitle}>
              <Copy style={{ fontWeight: '700' }}>
                {t(`offer.${value}.name`)}
              </Copy>
              {value === 'annual' && (
                <View style={styles.badge}>
                  <Copy style={styles.badgeText}>{t('offer.highlight')}</Copy>
                </View>
              )}
            </View>
            <Copy style={styles.caption}>{t(`offer.${value}.detail`)}</Copy>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Copy style={styles.price}>{t(`offer.${value}.price`)}</Copy>
            <Copy style={styles.caption}>{t(`offer.${value}.period`)}</Copy>
          </View>
          <Copy style={{ color: palette.green }}>
            {plan === value ? '●' : '○'}
          </Copy>
        </Pressable>
      ))}
      <Copy style={styles.billing}>{t(`offer.${plan}.billing`)}</Copy>
      <Copy style={styles.free}>{t('offer.free')}</Copy>
    </View>
  );
}

const styles = StyleSheet.create({
  promise: {
    padding: 22,
    gap: 12,
    backgroundColor: palette.ink,
    borderRadius: 24,
  },
  spark: { color: palette.lime, fontSize: 28, lineHeight: 32 },
  promiseText: {
    color: palette.paper,
    fontSize: 22,
    lineHeight: 30,
    letterSpacing: -0.5,
  },
  benefits: { gap: 14, paddingVertical: 18 },
  benefit: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tick: { color: palette.green, fontWeight: '700', fontSize: 18 },
  plan: {
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: palette.line,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  selected: {
    borderColor: palette.green,
    backgroundColor: '#E9EFD9',
    borderWidth: 2,
    padding: 17,
  },
  planTitle: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  badge: {
    backgroundColor: palette.green,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeText: {
    color: palette.paper,
    fontSize: 10,
    lineHeight: 16,
    fontWeight: '600',
  },
  caption: { color: palette.muted, fontSize: 12, lineHeight: 19 },
  price: {
    fontSize: 21,
    lineHeight: 28,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  billing: {
    color: palette.muted,
    fontSize: 12,
    lineHeight: 19,
    textAlign: 'center',
    paddingVertical: 8,
  },
  free: {
    color: palette.ink,
    fontSize: 13,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 8,
  },
});
