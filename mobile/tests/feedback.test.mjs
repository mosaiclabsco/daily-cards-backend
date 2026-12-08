import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  initial,
  parsePreferences,
  ratePreviewCard,
  savePreviewCorrection,
  restartPreviewOnboarding,
  correctionError,
  validCorrectionSource,
  parseCorrectionDraft,
  MAX_CORRECTION_TEXT,
  MAX_CORRECTION_SOURCE,
} from '../src/lib/preview-model.ts';

const input = {
  category: 'incorrect',
  text: '  Um detalhe precisa de revisão.  ',
  source: '  RFC 9110, seção 15.3.2  ',
};

test('one rating per card is editable and survives reload without touching other progress', () => {
  const before = {
    ...initial,
    favorites: ['http'],
    read: ['idempotency'],
    answers: { http: 1 },
  };
  const rated = ratePreviewCard(
    ratePreviewCard(before, 'idempotency', 2),
    'idempotency',
    5,
  );
  const reloaded = parsePreferences(JSON.stringify(rated));
  assert.deepEqual(reloaded.ratings, { idempotency: 5 });
  assert.deepEqual(reloaded.favorites, before.favorites);
  assert.deepEqual(reloaded.read, before.read);
  assert.deepEqual(reloaded.answers, before.answers);
  assert.deepEqual(initial.ratings, {});
});

test('ratings reject fractions, strings, out-of-range numbers and unknown cards', () => {
  for (const score of [0, -1, 6, 2.5, '5', NaN, Infinity])
    assert.equal(ratePreviewCard(initial, 'http', score), initial);
  assert.equal(ratePreviewCard(initial, 'missing', 4), initial);
  const restored = parsePreferences(
    JSON.stringify({
      ...initial,
      ratings: { http: 4, idempotency: '5', explain: 8, missing: 1 },
    }),
  );
  assert.deepEqual(restored.ratings, { http: 4 });
});

test('correction needs a category; details and source are optional', () => {
  assert.equal(
    correctionError({ category: null, text: '', source: '' }),
    'categoryRequired',
  );
  assert.equal(
    correctionError({ category: 'other', text: '', source: '' }),
    'categoryRequired',
  );
  const saved = savePreviewCorrection(initial, 'http', {
    category: 'confusing',
    text: '',
    source: '',
  });
  assert.deepEqual(saved.reportDrafts.http, {
    category: 'confusing',
    text: '',
    source: '',
  });
  assert.equal(savePreviewCorrection(initial, 'missing', input), initial);
});

test('draft edits replace the same card draft and survive reload and onboarding restart', () => {
  const first = savePreviewCorrection(initial, 'http', input);
  assert.deepEqual(first.reportDrafts.http, {
    category: 'incorrect',
    text: 'Um detalhe precisa de revisão.',
    source: 'RFC 9110, seção 15.3.2',
  });
  const edited = savePreviewCorrection(first, 'http', {
    ...input,
    category: 'context',
    source: 'https://developer.mozilla.org/',
  });
  const reloaded = parsePreferences(JSON.stringify(edited));
  assert.equal(Object.keys(reloaded.reportDrafts).length, 1);
  assert.equal(reloaded.reportDrafts.http.category, 'context');
  assert.deepEqual(
    restartPreviewOnboarding(reloaded).reportDrafts,
    reloaded.reportDrafts,
  );
  assert.equal('sent' in reloaded.reportDrafts.http, false);
  assert.deepEqual(initial.reportDrafts, {});
});

test('references accept plain citations and HTTPS without embedded credentials', () => {
  for (const source of [
    '',
    'RFC 9110, seção 15.3.2',
    'Livro: Redes de computadores',
    'ISBN:123456',
    'https://example.com/documento',
    'HTTPS://example.com/',
  ]) {
    assert.equal(validCorrectionSource(source), true, source);
  }
  for (const source of [
    'http://example.com',
    'javascript:alert(1)',
    'data:text/html,test',
    'file:///tmp/test',
    'ftp://example.com',
    'custom://example.com',
    '//example.com',
    'www.example.com',
    'https://',
    'https://user:password@example.com',
    'https://example.com/\npath',
  ]) {
    assert.equal(validCorrectionSource(source), false, source);
  }
});

test('limits and malformed stored feedback do not erase valid preferences', () => {
  assert.equal(
    correctionError({ ...input, text: 'a'.repeat(MAX_CORRECTION_TEXT + 1) }),
    'textTooLong',
  );
  assert.equal(
    correctionError({
      ...input,
      source: 'a'.repeat(MAX_CORRECTION_SOURCE + 1),
    }),
    'sourceTooLong',
  );
  assert.equal(
    correctionError({ ...input, source: 'http://example.com' }),
    'sourceInvalid',
  );
  assert.equal(parseCorrectionDraft({ ...input, text: 15 }), null);
  const restored = parsePreferences(
    JSON.stringify({
      ...initial,
      favorites: ['http'],
      reportDrafts: {
        http: input,
        idempotency: { ...input, source: 'javascript:alert(1)' },
        explain: { ...input, category: 'unknown' },
        missing: input,
      },
    }),
  );
  assert.deepEqual(Object.keys(restored.reportDrafts), ['http']);
  assert.deepEqual(restored.favorites, ['http']);
});

test('older preferences gain empty feedback without losing the selected profession', () => {
  const old = {
    ...initial,
    area: 'software',
    favorites: ['http'],
    read: ['explain'],
    answers: { http: 1 },
  };
  delete old.ratings;
  delete old.reportDrafts;
  const restored = parsePreferences(JSON.stringify(old));
  assert.deepEqual(restored.ratings, {});
  assert.deepEqual(restored.reportDrafts, {});
  assert.equal(restored.area, 'software');
  assert.deepEqual(restored.answers, old.answers);
  assert.deepEqual(restored.favorites, old.favorites);
});
