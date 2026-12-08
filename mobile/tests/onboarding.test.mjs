import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  areas,
  emptyOnboarding,
  initial,
  onboardingReducer,
  onboardingSteps,
  parsePreferences,
  restartPreviewOnboarding,
  completePreviewOnboarding,
  isTime,
} from '../src/lib/preview-model.ts';

function selectedDraft() {
  let draft = onboardingReducer(
    onboardingReducer(emptyOnboarding, { type: 'next' }),
    {
      type: 'group',
      value: 'technology',
    },
  );
  draft = onboardingReducer(draft, { type: 'next' });
  draft = onboardingReducer(draft, { type: 'profession', value: 'software' });
  draft = onboardingReducer(draft, { type: 'next' });
  return onboardingReducer(draft, { type: 'relationship', value: 'studies' });
}

test('onboarding shows the sample before account, widget before paywall', () => {
  assert.deepEqual(onboardingSteps, [
    'welcome',
    'group',
    'profession',
    'relationship',
    'sample',
    'account',
    'notification',
    'widget',
    'paywall',
  ]);
  let draft = selectedDraft();
  const visited = [];
  for (let i = 0; i < 5; i++) {
    draft = onboardingReducer(draft, { type: 'next' });
    visited.push(draft.step);
  }
  assert.deepEqual(visited, [
    'sample',
    'account',
    'notification',
    'widget',
    'paywall',
  ]);
  assert.equal(onboardingReducer(draft, { type: 'next' }).step, 'paywall');
});

test('required questions block advancing without a deliberate selection', () => {
  assert.equal(
    onboardingReducer(emptyOnboarding, { type: 'next' }).step,
    'group',
  );
  let draft = onboardingReducer(
    onboardingReducer(emptyOnboarding, { type: 'next' }),
    {
      type: 'group',
      value: 'health',
    },
  );
  draft = onboardingReducer(draft, { type: 'next' });
  assert.equal(onboardingReducer(draft, { type: 'next' }).step, 'profession');
  assert.equal(
    onboardingReducer(draft, { type: 'profession', value: 'software' })
      .profession,
    null,
  );
  draft = onboardingReducer(draft, {
    type: 'profession',
    value: 'odontologia',
  });
  draft = onboardingReducer(draft, { type: 'next' });
  assert.equal(onboardingReducer(draft, { type: 'next' }).step, 'relationship');
});

test('going back preserves answers; changing group invalidates its profession', () => {
  let draft = selectedDraft();
  draft = onboardingReducer(draft, { type: 'back' });
  assert.equal(draft.profession, 'software');
  assert.equal(draft.relationship, 'studies');
  draft = onboardingReducer(draft, { type: 'back' });
  draft = onboardingReducer(draft, { type: 'group', value: 'health' });
  assert.equal(draft.profession, null);
  assert.equal(onboardingReducer(draft, { type: 'back' }).step, 'welcome');
});

test('partially completed onboarding resumes with its time preference after reload', () => {
  let draft = selectedDraft();
  for (let i = 0; i < 3; i++)
    draft = onboardingReducer(draft, { type: 'next' });
  draft = onboardingReducer(draft, { type: 'notification', value: '23:45' });
  const restored = parsePreferences(
    JSON.stringify({ ...initial, onboarding: draft }),
  );
  assert.equal(restored.area, null);
  assert.deepEqual(restored.onboarding, draft);
});

test('optional reminder can be skipped; impossible times cannot be persisted', () => {
  assert.ok(isTime('00:00'));
  assert.ok(isTime('23:59'));
  for (const value of ['24:00', '12:60', '7:00', 'ab:cd'])
    assert.equal(isTime(value), false);
  let draft = {
    ...selectedDraft(),
    step: 'notification',
    notificationTime: '08:00',
  };
  assert.equal(
    onboardingReducer(draft, { type: 'notification', value: '25:10' })
      .notificationTime,
    '08:00',
  );
  draft = onboardingReducer(draft, { type: 'notification', value: null });
  draft = onboardingReducer(draft, { type: 'next' });
  assert.equal(draft.step, 'widget');
  assert.equal(draft.notificationTime, null);
});

test('corrupted draft cannot resume at a later step without prerequisite answers', () => {
  const restored = parsePreferences(
    JSON.stringify({
      ...initial,
      onboarding: {
        step: 'paywall',
        group: 'health',
        profession: 'software',
        relationship: 'admin',
      },
    }),
  );
  assert.equal(restored.onboarding.step, 'profession');
  assert.equal(restored.onboarding.profession, null);
  assert.equal(restored.onboarding.relationship, null);
});

test('legacy preview reopens the new wizard while preserving saved activity', () => {
  const restored = parsePreferences(
    JSON.stringify({
      area: 'software',
      relationship: 'works',
      favorites: ['http'],
      read: ['http'],
    }),
  );
  assert.equal(restored.area, null);
  assert.equal(restored.onboarding.step, 'welcome');
  assert.equal(restored.onboarding.profession, 'software');
  assert.deepEqual(restored.favorites, ['http']);
  assert.deepEqual(restored.read, ['http']);
});

test('free continuation finishes preview; restart resets only onboarding', () => {
  const preferences = {
    ...initial,
    favorites: ['http'],
    read: ['idempotency'],
    onboarding: selectedDraft(),
  };
  assert.equal(completePreviewOnboarding(preferences), preferences);
  const finished = completePreviewOnboarding({
    ...preferences,
    onboarding: { ...preferences.onboarding, step: 'paywall' },
  });
  assert.equal(finished.area, 'software');
  assert.equal(finished.relationship, 'studies');
  assert.equal('premium' in finished, false);
  assert.equal('subscription' in finished, false);
  const reloaded = parsePreferences(JSON.stringify(finished));
  assert.equal(reloaded.area, 'software');
  const restarted = restartPreviewOnboarding(reloaded);
  assert.equal(restarted.area, null);
  assert.deepEqual(restarted.onboarding, emptyOnboarding);
  assert.deepEqual(restarted.favorites, ['http']);
  assert.deepEqual(restarted.read, ['idempotency']);
});

test('catalog has 13 full and 6 career professions without changing existing AI slug', () => {
  assert.equal(areas.filter((area) => area.layer === 'full').length, 13);
  assert.equal(areas.filter((area) => area.layer === 'career').length, 6);
  assert.ok(areas.some((area) => area.slug === 'ia-aplicada'));
});

test('introduction is shown once, survives reload and returns on restart', () => {
  assert.equal(initial.onboarding.step, 'welcome');
  const group = onboardingReducer(emptyOnboarding, { type: 'next' });
  assert.equal(group.step, 'group');
  assert.equal(onboardingReducer(group, { type: 'next' }).step, 'group');
  const restored = parsePreferences(
    JSON.stringify({ ...initial, onboarding: group }),
  );
  assert.equal(restored.onboarding.step, 'group');
  assert.equal(
    onboardingReducer(restored.onboarding, { type: 'back' }).step,
    'welcome',
  );
  assert.equal(restartPreviewOnboarding(restored).onboarding.step, 'welcome');
});
