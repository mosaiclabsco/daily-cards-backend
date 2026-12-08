import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { CorrectionForm } from '@/components/correction-form';
import { Button, Copy, palette, ui } from '@/components/daily-ui';
import { usePreview } from '@/lib/preview';

export function CardFeedback({ cardId }: { cardId: string }) {
  const { t } = useTranslation();
  const { ratings, reportDrafts, rateCard, storageError } = usePreview();
  const score = ratings[cardId] ?? 0;
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [ratingError, setRatingError] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);

  async function rate(value: number) {
    setSaving(true);
    setRatingError(false);
    const saved = await rateCard(cardId, value);
    setSaving(false);
    setRatingError(!saved);
  }

  return (
    <View style={styles.section}>
      <View style={ui.row}>
        <Copy style={styles.label}>{t('feedback.yourRating')}</Copy>
        {score > 0 && <Copy style={styles.score}>{score}/5</Copy>}
      </View>
      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map((value) => (
          <Pressable
            key={value}
            accessibilityRole="radio"
            accessibilityLabel={t('feedback.rate', { count: value })}
            accessibilityState={{ checked: score === value, disabled: saving }}
            disabled={saving}
            onPress={() => {
              void rate(value);
            }}
            style={({ pressed }) => [
              styles.starButton,
              (pressed || saving) && { opacity: 0.6 },
            ]}
          >
            <Copy style={[styles.star, value <= score && styles.filled]}>
              {value <= score ? '★' : '☆'}
            </Copy>
          </Pressable>
        ))}
      </View>
      {ratingError && storageError && (
        <Copy accessibilityRole="alert" style={ui.notice}>
          {t('feedback.errors.storage')}
        </Copy>
      )}
      <Button
        secondary
        label={t(
          reportDrafts[cardId] ? 'feedback.editDraft' : 'card.suggestFix',
        )}
        onPress={() => {
          setDraftSaved(false);
          setOpen(true);
        }}
      />
      {draftSaved && (
        <Copy accessibilityRole="alert" style={styles.saved}>
          {t('feedback.draftSaved')}
        </Copy>
      )}
      {open && (
        <CorrectionForm
          cardId={cardId}
          onClose={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            setDraftSaved(true);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    borderTopWidth: 1,
    borderTopColor: palette.line,
    paddingTop: 22,
    gap: 12,
  },
  label: { fontSize: 14, lineHeight: 22, fontWeight: '600' },
  score: { fontSize: 13, lineHeight: 22, color: palette.muted },
  stars: { flexDirection: 'row', gap: 6 },
  starButton: {
    flex: 1,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  star: { fontSize: 34, lineHeight: 42, color: palette.muted },
  filled: { color: palette.green },
  saved: { fontSize: 13, color: palette.green, textAlign: 'center' },
});
