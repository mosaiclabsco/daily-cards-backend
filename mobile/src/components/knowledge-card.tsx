import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Linking,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  View,
} from 'react-native';

import { CardFeedback } from '@/components/card-feedback';
import { Button, Copy, palette, ui } from '@/components/daily-ui';
import { usePreview, type PreviewCard } from '@/lib/preview';

export function KnowledgeCard({
  card,
  sample = false,
}: {
  card: PreviewCard;
  sample?: boolean;
}) {
  const { t } = useTranslation();
  const { favorites, read, answers, answerQuestion, toggleFavorite, markRead } =
    usePreview();
  const answer = answers[card.id] ?? null;
  const [shareState, setShareState] = useState<
    'idle' | 'busy' | 'copied' | 'error'
  >('idle');
  const [sourceError, setSourceError] = useState(false);
  const saved = favorites.includes(card.id);
  const completed = read.includes(card.id);
  const options =
    card.type === 'question'
      ? (t(`samples.${card.id}.options`, { returnObjects: true }) as string[])
      : [];

  async function shareCard() {
    const message = t('reading.shareText', {
      title: t(`samples.${card.id}.title`),
      summary: t(`samples.${card.id}.summary`),
      source: card.sourceLabel,
      url: card.sourceUrl,
    });
    setShareState('busy');
    try {
      if (Platform.OS === 'web') {
        if (typeof navigator === 'undefined' || !navigator.clipboard)
          throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(message);
        setShareState('copied');
      } else {
        await Share.share({ message, title: t(`samples.${card.id}.title`) });
        setShareState('idle');
      }
    } catch {
      setShareState('error');
    }
  }

  return (
    <View style={styles.wrapper}>
      <View style={styles.card}>
        <View style={ui.row}>
          <View style={styles.type}>
            <Copy style={styles.typeText}>{t(`card.types.${card.type}`)}</Copy>
          </View>
          <Copy style={styles.number}>{t('reading.duration')}</Copy>
        </View>
        <Copy accessibilityRole="header" style={styles.title}>
          {t(`samples.${card.id}.title`)}
        </Copy>
        <View style={styles.divider} />
        <Copy style={styles.summary}>{t(`samples.${card.id}.summary`)}</Copy>
        {options.map((option, index) => (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityState={{
              checked: answer === index,
              disabled: answer !== null,
            }}
            disabled={answer !== null}
            onPress={() => answerQuestion(card.id, index)}
            style={[
              styles.option,
              answer === index && styles.chosen,
              answer !== null && index === card.answer && styles.correct,
            ]}
          >
            <Copy style={styles.optionText}>{option}</Copy>
            {answer !== null && index === card.answer && (
              <Copy style={styles.optionText}>✓</Copy>
            )}
          </Pressable>
        ))}
        {(card.type !== 'question' || answer !== null) && (
          <View style={styles.detail}>
            {card.type === 'question' && (
              <Copy accessibilityRole="alert" style={styles.feedback}>
                {t(
                  answer === card.answer
                    ? 'reading.correct'
                    : 'reading.incorrect',
                )}
              </Copy>
            )}
            <Copy style={styles.body}>{t(`samples.${card.id}.body`)}</Copy>
          </View>
        )}
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={t('reading.openSource', {
            source: card.sourceLabel,
          })}
          style={styles.source}
          onPress={() => {
            setSourceError(false);
            void Linking.openURL(card.sourceUrl).catch(() =>
              setSourceError(true),
            );
          }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Copy style={styles.sourceCaption}>{t('card.source')}</Copy>
            <Copy style={styles.sourceName}>{card.sourceLabel}</Copy>
          </View>
          <Copy style={styles.sourceLink}>{t('reading.sourceLink')}</Copy>
        </Pressable>
        {sourceError && (
          <Copy accessibilityRole="alert" style={styles.sourceError}>
            {t('reading.sourceError')}
          </Copy>
        )}
      </View>
      {!sample && (
        <View style={styles.actions}>
          <Button
            label={t(completed ? 'reading.completed' : 'reading.markRead')}
            disabled={
              completed || (card.type === 'question' && answer === null)
            }
            onPress={() => markRead(card.id)}
            style={{ flex: 1 }}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: saved }}
            accessibilityLabel={t(saved ? 'reading.unsave' : 'reading.save')}
            onPress={() => toggleFavorite(card.id)}
            style={[styles.save, saved && styles.saved]}
          >
            <Copy style={styles.saveIcon}>{saved ? '★' : '☆'}</Copy>
          </Pressable>
        </View>
      )}
      {!sample && (
        <Button
          secondary
          disabled={shareState === 'busy'}
          label={t(
            shareState === 'copied'
              ? 'reading.copied'
              : Platform.OS === 'web'
                ? 'reading.copy'
                : 'reading.share',
          )}
          onPress={() => {
            void shareCard();
          }}
        />
      )}
      {shareState === 'error' && (
        <Copy accessibilityRole="alert" style={ui.notice}>
          {t('reading.shareError')}
        </Copy>
      )}
      {!sample && <CardFeedback cardId={card.id} />}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 18 },
  card: {
    backgroundColor: palette.ink,
    borderRadius: 28,
    padding: 26,
    gap: 20,
    overflow: 'hidden',
  },
  type: {
    backgroundColor: '#FFFFFF15',
    borderWidth: 1,
    borderColor: '#FFFFFF25',
    borderRadius: 20,
    paddingHorizontal: 13,
    paddingVertical: 4,
  },
  typeText: { color: palette.lime, fontSize: 12, fontWeight: '600' },
  number: { fontSize: 11, color: '#B1C4B6' },
  title: {
    color: '#F7F6F0',
    fontSize: 35,
    lineHeight: 42,
    fontWeight: '500',
    letterSpacing: -1,
    marginTop: 4,
  },
  divider: { backgroundColor: '#FFFFFF25', height: 1 },
  summary: {
    color: palette.lime,
    fontSize: 20,
    lineHeight: 29,
    fontWeight: '500',
  },
  detail: { gap: 12 },
  body: { color: '#D8E1D9', fontSize: 15, lineHeight: 25 },
  option: {
    borderWidth: 1,
    borderColor: '#FFFFFF35',
    padding: 14,
    borderRadius: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  chosen: { borderColor: '#E8B393', backgroundColor: '#FFFFFF10' },
  correct: { borderColor: palette.lime, backgroundColor: '#D8ED9B20' },
  optionText: { color: '#F7F6F0', fontSize: 15 },
  feedback: { color: palette.lime, fontSize: 14, fontWeight: '600' },
  source: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderTopWidth: 1,
    borderTopColor: '#FFFFFF25',
    paddingTop: 18,
    minHeight: 60,
  },
  sourceCaption: { color: '#B1C4B6', fontSize: 11, lineHeight: 18 },
  sourceName: { color: palette.paper, fontSize: 13, fontWeight: '600' },
  sourceLink: { color: palette.lime, fontSize: 13, fontWeight: '600' },
  sourceError: { color: '#E8B393', fontSize: 13, lineHeight: 20 },
  actions: { flexDirection: 'row', gap: 10 },
  save: {
    width: 58,
    minHeight: 54,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saved: { backgroundColor: '#E9EFD9', borderColor: palette.green },
  saveIcon: { color: palette.green, fontSize: 28, lineHeight: 34 },
});
