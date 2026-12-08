import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Copy, palette } from '@/components/daily-ui';
import { cardDate, usePreview } from '@/lib/preview';
import { questionOutcome, type PreviewCard } from '@/lib/preview-model';

export function CardList({
  cards,
  onOpen,
  saved = false,
}: {
  cards: PreviewCard[];
  onOpen: (id: string) => void;
  saved?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const { answers } = usePreview();
  const symbols = { term: 'Aa', tip: '↗', question: '?', trend: '◈' };
  return (
    <View style={styles.list}>
      {cards.map((card, index) => {
        const outcome = questionOutcome(card, answers);
        return (
          <Pressable
            key={card.id}
            accessibilityRole="button"
            accessibilityLabel={t('favorites.openCard', {
              title: t(`samples.${card.id}.title`),
            })}
            onPress={() => onOpen(card.id)}
            style={({ pressed }) => [
              styles.row,
              index > 0 && styles.divider,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.icon}>
              <Copy style={styles.symbol}>
                {saved ? '☆' : symbols[card.type]}
              </Copy>
            </View>
            <View style={styles.content}>
              <Copy style={styles.type}>{t(`card.types.${card.type}`)}</Copy>
              <Copy numberOfLines={2} style={styles.title}>
                {t(`samples.${card.id}.title`)}
              </Copy>
              {card.type === 'question' ? (
                <Copy
                  style={[
                    styles.caption,
                    outcome === 'correct' && styles.correct,
                    outcome === 'incorrect' && styles.incorrect,
                  ]}
                >
                  {t(`catalog.outcomes.${outcome}`)}
                </Copy>
              ) : (
                <Copy style={styles.caption}>
                  {card.type === 'term'
                    ? card.sourceLabel
                    : t('catalog.dateSource', {
                        date: cardDate(card.offset).toLocaleDateString(
                          i18n.language,
                          { day: 'numeric', month: 'short' },
                        ),
                        source: card.sourceLabel,
                      })}
                </Copy>
              )}
            </View>
            <Copy style={styles.chevron}>›</Copy>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: 20,
    overflow: 'hidden',
  },
  row: {
    minHeight: 108,
    paddingHorizontal: 18,
    paddingVertical: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  divider: { borderTopWidth: 1, borderTopColor: palette.line },
  pressed: { backgroundColor: '#E9EFD9' },
  icon: {
    width: 40,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#E9EFD9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  symbol: {
    fontSize: 24,
    lineHeight: 32,
    color: palette.green,
    fontWeight: '500',
  },
  content: { flex: 1, gap: 3 },
  type: {
    fontSize: 11,
    lineHeight: 17,
    color: palette.green,
    fontWeight: '600',
  },
  title: {
    fontSize: 17,
    lineHeight: 23,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  caption: { fontSize: 12, lineHeight: 18, color: palette.muted },
  correct: { color: palette.green },
  incorrect: { color: palette.orange },
  chevron: { fontSize: 26, color: palette.muted },
});
