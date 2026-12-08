import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { Copy, palette } from '@/components/daily-ui';
import { cardTypes, type CardFilter } from '@/lib/catalog';

export function CardTypeFilters({
  value,
  onChange,
  includeAll = false,
}: {
  value: CardFilter;
  onChange: (value: CardFilter) => void;
  includeAll?: boolean;
}) {
  const { t } = useTranslation();
  const filters: CardFilter[] = includeAll ? ['all', ...cardTypes] : cardTypes;
  return (
    <ScrollView
      style={{ flexGrow: 0 }}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.filters}
    >
      {filters.map((filter) => (
        <Pressable
          key={filter}
          accessibilityRole="tab"
          accessibilityState={{ selected: value === filter }}
          onPress={() => onChange(filter)}
          style={({ pressed }) => [
            styles.filter,
            value === filter && styles.active,
            pressed && { opacity: 0.75 },
          ]}
        >
          <Copy style={[styles.label, value === filter && styles.activeLabel]}>
            {t(`catalog.types.${filter}`)}
          </Copy>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row', gap: 8, paddingBottom: 2 },
  filter: {
    minHeight: 44,
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: palette.line,
    justifyContent: 'center',
  },
  active: { backgroundColor: palette.green, borderColor: palette.green },
  label: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '600',
    color: palette.muted,
  },
  activeLabel: { color: palette.paper },
});
