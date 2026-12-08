import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BackHandler,
  Keyboard,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { Button, Copy, Page, palette, ui } from '@/components/daily-ui';
import { KnowledgeCard } from '@/components/knowledge-card';
import {
  AccountPreview,
  ReminderPreview,
  WidgetPreview,
} from '@/components/onboarding-details';
import { Welcome } from '@/components/welcome';
import { PaywallPreview } from '@/components/paywall-preview';
import { areas, previewCards, usePreview } from '@/lib/preview';
import { reminderService } from '@/lib/reminders';
import type { ReminderError } from '@/lib/reminder-controller';
import { canAdvance, groups, onboardingSteps } from '@/lib/preview-model';

export function Onboarding() {
  const { t } = useTranslation();
  const {
    onboarding: draft,
    updateOnboarding,
    completeOnboarding,
  } = usePreview();
  const [reminderBusy, setReminderBusy] = useState(false);
  const [reminderError, setReminderError] = useState<ReminderError | null>(
    null,
  );
  const [search, setSearch] = useState('');
  const [waitlistNotice, setWaitlistNotice] = useState(false);
  const [reminderValid, setReminderValid] = useState(true);
  const step = onboardingSteps.indexOf(draft.step);
  const selectedArea = areas.find((area) => area.slug === draft.profession);
  const normalize = (value: string) =>
    value
      .toLocaleLowerCase('pt-BR')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  const professions = areas.filter(
    (area) =>
      area.group === draft.group &&
      normalize(t(`area.${area.key}`)).includes(normalize(search.trim())),
  );

  useEffect(() => {
    if (Platform.OS !== 'android' || step === 0) return;
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (reminderBusy) return true;
        Keyboard.dismiss();
        setReminderValid(true);
        updateOnboarding({ type: 'back' });
        return true;
      },
    );
    return () => subscription.remove();
  }, [step, updateOnboarding, reminderBusy]);

  function advance() {
    Keyboard.dismiss();
    setSearch('');
    setReminderError(null);
    setReminderValid(true);
    updateOnboarding({ type: 'next' });
  }

  async function continueFlow() {
    if (reminderBusy) return;
    if (draft.step === 'notification' && Platform.OS !== 'web') {
      setReminderBusy(true);
      const result = await reminderService.configure(draft.notificationTime);
      setReminderBusy(false);
      if (!result.ok) {
        setReminderError(result.error ?? 'operation');
        return;
      }
    }
    advance();
  }

  if (draft.step === 'welcome') return <Welcome onStart={advance} />;

  return (
    <Page
      scrollKey={draft.step}
      footer={
        <>
          {reminderError && (
            <Copy accessibilityRole="alert" style={ui.notice}>
              {t(`reminders.errors.${reminderError}`)}
            </Copy>
          )}
          {reminderError === 'permission' && (
            <Button
              secondary
              label={t('reminders.settings')}
              onPress={() => {
                void Linking.openSettings().catch(() =>
                  setReminderError('operation'),
                );
              }}
            />
          )}
          <Button
            label={t(
              reminderBusy
                ? 'reminders.saving'
                : draft.step === 'notification' &&
                    draft.notificationTime &&
                    Platform.OS !== 'web'
                  ? 'reminders.activateContinue'
                  : draft.step === 'paywall'
                    ? 'offer.continueFree'
                    : draft.step === 'account'
                      ? 'flow.account.continue'
                      : 'flow.continue',
            )}
            disabled={
              reminderBusy ||
              !canAdvance(draft) ||
              (draft.step === 'notification' && !reminderValid)
            }
            onPress={
              draft.step === 'paywall' ? completeOnboarding : continueFlow
            }
          />
          {draft.step === 'notification' && (
            <Pressable
              accessibilityRole="button"
              disabled={reminderBusy}
              onPress={() => {
                updateOnboarding({ type: 'notification', value: null });
                advance();
              }}
              style={styles.skip}
            >
              <Copy style={ui.link}>{t('flow.notification.skip')}</Copy>
            </Pressable>
          )}
        </>
      }
    >
      <View style={ui.section}>
        <View style={ui.row}>
          {step > 0 ? (
            <Pressable
              accessibilityRole="button"
              disabled={reminderBusy}
              hitSlop={10}
              onPress={() => {
                Keyboard.dismiss();
                setSearch('');
                setReminderError(null);
                setReminderValid(true);
                updateOnboarding({ type: 'back' });
              }}
            >
              <Copy style={ui.link}>{t('flow.back')}</Copy>
            </Pressable>
          ) : (
            <Copy style={ui.eyebrow}>{t('flow.journey')}</Copy>
          )}
          <Copy style={styles.counter}>
            {t('flow.progress', {
              current: step,
              total: onboardingSteps.length - 1,
            })}
          </Copy>
        </View>
        <View
          accessibilityRole="progressbar"
          accessibilityLabel={t('flow.progressLabel')}
          accessibilityValue={{
            min: 1,
            max: onboardingSteps.length - 1,
            now: step,
          }}
          style={styles.track}
        >
          <View
            style={[
              styles.fill,
              { width: `${(step / (onboardingSteps.length - 1)) * 100}%` },
            ]}
          />
        </View>
      </View>
      <View style={ui.section}>
        <Copy accessibilityRole="header" style={ui.title}>
          {t(`flow.${draft.step}.title`)}
        </Copy>
        <Copy style={ui.subtitle}>{t(`flow.${draft.step}.subtitle`)}</Copy>
      </View>

      {draft.step === 'group' && (
        <View style={ui.section}>
          {groups.map((group) => (
            <Pressable
              key={group}
              accessibilityRole="radio"
              accessibilityState={{ checked: draft.group === group }}
              onPress={() => updateOnboarding({ type: 'group', value: group })}
              style={({ pressed }) => [
                styles.choice,
                draft.group === group && styles.selected,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.symbolBox}>
                <Copy style={styles.symbol}>
                  {areas.find((area) => area.group === group)?.symbol}
                </Copy>
              </View>
              <Copy style={styles.choiceTitle}>{t(`groups.${group}`)}</Copy>
              <Copy style={styles.check}>
                {draft.group === group ? '●' : '○'}
              </Copy>
            </Pressable>
          ))}
        </View>
      )}

      {draft.step === 'profession' && (
        <View style={ui.section}>
          <Copy style={ui.eyebrow}>
            {draft.group ? t(`groups.${draft.group}`) : ''}
          </Copy>
          <TextInput
            value={search}
            onChangeText={setSearch}
            accessibilityLabel={t('welcome.search')}
            placeholder={t('welcome.search')}
            placeholderTextColor={palette.muted}
            style={styles.search}
          />
          {professions.map((area) => (
            <Pressable
              key={area.slug}
              accessibilityRole="radio"
              accessibilityState={{ checked: draft.profession === area.slug }}
              onPress={() =>
                updateOnboarding({ type: 'profession', value: area.slug })
              }
              style={({ pressed }) => [
                styles.choice,
                draft.profession === area.slug && styles.selected,
                pressed && styles.pressed,
              ]}
            >
              <View style={{ flex: 1, gap: 5 }}>
                <Copy style={{ fontWeight: '600' }}>
                  {t(`area.${area.key}`)}
                </Copy>
                {area.layer === 'career' && (
                  <>
                    <Copy style={[styles.layer, { color: palette.orange }]}>
                      {t('flow.layers.career')}
                    </Copy>
                    <Copy style={styles.caption}>
                      {t('flow.layers.careerDetail')}
                    </Copy>
                  </>
                )}
                {area.layer === 'full' &&
                  t(`flow.scopes.${area.key}`, { defaultValue: '' }) !== '' && (
                    <Copy style={styles.caption}>
                      {t(`flow.scopes.${area.key}`)}
                    </Copy>
                  )}
              </View>
              <Copy style={styles.check}>
                {draft.profession === area.slug ? '●' : '○'}
              </Copy>
            </Pressable>
          ))}
          {professions.length === 0 && (
            <Copy style={ui.subtitle}>{t('welcome.noResults')}</Copy>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={() => setWaitlistNotice(!waitlistNotice)}
            style={styles.skip}
          >
            <Copy style={ui.link}>{t('onboarding.professionMissing')}</Copy>
          </Pressable>
          {waitlistNotice && (
            <Copy accessibilityRole="alert" style={ui.notice}>
              {t('flow.profession.waitlistPreview')}
            </Copy>
          )}
        </View>
      )}

      {draft.step === 'relationship' && (
        <View style={ui.section}>
          {selectedArea && (
            <Copy style={ui.eyebrow}>{t(`area.${selectedArea.key}`)}</Copy>
          )}
          {(['works', 'studies', 'curious'] as const).map((relationship) => (
            <Pressable
              key={relationship}
              accessibilityRole="radio"
              accessibilityState={{
                checked: draft.relationship === relationship,
              }}
              onPress={() =>
                updateOnboarding({ type: 'relationship', value: relationship })
              }
              style={({ pressed }) => [
                styles.choice,
                draft.relationship === relationship && styles.selected,
                pressed && styles.pressed,
              ]}
            >
              <View style={{ flex: 1, gap: 5 }}>
                <Copy style={{ fontWeight: '600' }}>
                  {t(`onboarding.relationship.${relationship}`)}
                </Copy>
                <Copy style={styles.caption}>
                  {t(`flow.relationship.${relationship}Detail`)}
                </Copy>
              </View>
              <Copy style={styles.check}>
                {draft.relationship === relationship ? '●' : '○'}
              </Copy>
            </Pressable>
          ))}
        </View>
      )}

      {draft.step === 'sample' && (
        <View style={ui.section}>
          {selectedArea && (
            <Copy style={ui.eyebrow}>{t(`area.${selectedArea.key}`)}</Copy>
          )}
          {draft.profession === 'software' ? (
            <KnowledgeCard card={previewCards[0]} sample />
          ) : (
            <View style={ui.empty}>
              <Copy style={ui.heading}>{t('preview.noSamplesTitle')}</Copy>
              <Copy style={ui.subtitle}>{t('flow.sample.noSample')}</Copy>
              <Button
                secondary
                label={t('preview.trySoftware')}
                onPress={() => {
                  updateOnboarding({ type: 'group', value: 'technology' });
                  updateOnboarding({ type: 'profession', value: 'software' });
                }}
              />
            </View>
          )}
        </View>
      )}
      {draft.step === 'account' && <AccountPreview />}
      {draft.step === 'notification' && (
        <ReminderPreview
          disabled={reminderBusy}
          onValidityChange={setReminderValid}
        />
      )}
      {draft.step === 'widget' && <WidgetPreview />}
      {draft.step === 'paywall' && (
        <PaywallPreview relationship={draft.relationship} />
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  counter: { color: palette.muted, fontSize: 12, lineHeight: 20 },
  track: {
    height: 4,
    backgroundColor: palette.line,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 6,
  },
  fill: { height: 4, backgroundColor: palette.green, borderRadius: 2 },
  choice: {
    padding: 18,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: palette.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 74,
  },
  selected: { backgroundColor: '#E9EFD9', borderColor: palette.green },
  pressed: { opacity: 0.7 },
  symbolBox: { width: 34, alignItems: 'center' },
  symbol: {
    fontSize: 23,
    lineHeight: 30,
    color: palette.green,
    fontWeight: '600',
  },
  choiceTitle: { flex: 1, fontSize: 15, fontWeight: '600' },
  check: { color: palette.green, fontSize: 18 },
  caption: { fontSize: 12, lineHeight: 19, color: palette.muted },
  layer: {
    fontSize: 12,
    lineHeight: 19,
    fontWeight: '600',
    color: palette.green,
  },
  search: {
    padding: 15,
    minHeight: 50,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: 14,
    color: palette.ink,
    fontSize: 15,
    marginBottom: 8,
  },
  skip: { paddingVertical: 10, alignItems: 'center' },
  footerNote: {
    fontSize: 11,
    lineHeight: 17,
    color: palette.muted,
    textAlign: 'center',
  },
});
