import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  initial,
  previewCards,
  answerPreviewQuestion,
  parsePreferences,
  questionOutcome,
  questionScore,
  restartPreviewOnboarding,
} from '../src/lib/preview-model.ts';
import { filterCards, sortCatalog } from '../src/lib/catalog.ts';

const question = previewCards.find((card) => card.type === 'question');

test('a wrong first attempt stays selected across reloads and cannot inflate the score', () => {
  const answered = answerPreviewQuestion(initial, question.id, 0);
  const reloaded = parsePreferences(JSON.stringify(answered));
  assert.equal(reloaded.answers[question.id], 0);
  assert.equal(questionOutcome(question, reloaded.answers), 'incorrect');
  assert.deepEqual(questionScore(previewCards, reloaded.answers), {
    total: 1,
    answered: 1,
    correct: 0,
    incorrect: 1,
  });
  assert.equal(
    answerPreviewQuestion(reloaded, question.id, question.answer),
    reloaded,
  );
  assert.deepEqual(questionScore(previewCards, initial.answers), {
    total: 1,
    answered: 0,
    correct: 0,
    incorrect: 0,
  });
});

test('a correct attempt is counted once and restarting onboarding preserves it', () => {
  const answered = answerPreviewQuestion(initial, question.id, question.answer);
  assert.deepEqual(questionScore(previewCards, answered.answers), {
    total: 1,
    answered: 1,
    correct: 1,
    incorrect: 0,
  });
  assert.equal(
    questionOutcome(question, restartPreviewOnboarding(answered).answers),
    'correct',
  );
  assert.deepEqual(initial.answers, {});
});

test('invalid choices and non-question cards never enter the answer history', () => {
  for (const index of [-1, 4, 1.2, NaN, Infinity])
    assert.equal(answerPreviewQuestion(initial, question.id, index), initial);
  assert.equal(answerPreviewQuestion(initial, 'missing', 0), initial);
  assert.equal(answerPreviewQuestion(initial, 'idempotency', 0), initial);
  for (const value of [-1, 4, 1.2, '1', null]) {
    const restored = parsePreferences(
      JSON.stringify({
        ...initial,
        answers: { http: value, missing: 1, idempotency: 0 },
      }),
    );
    assert.deepEqual(restored.answers, {});
  }
});

test('legacy preferences gain an empty answer history without losing favorites or progress', () => {
  const old = { ...initial, favorites: ['http'], read: ['idempotency'] };
  delete old.answers;
  const restored = parsePreferences(JSON.stringify(old));
  assert.deepEqual(restored.answers, {});
  assert.deepEqual(restored.favorites, ['http']);
  assert.deepEqual(restored.read, ['idempotency']);
});

test('glossary search ignores accents and casing while preserving the selected type', () => {
  const cards = [
    { ...previewCards[0], id: 'a', type: 'term' },
    { ...previewCards[0], id: 'b', type: 'tip' },
    { ...previewCards[0], id: 'c', type: 'term' },
  ];
  const title = (card) =>
    ({ a: 'Árvore de decisão', b: 'Árvore de decisão na prática', c: 'Cache' })[
      card.id
    ];
  assert.deepEqual(
    filterCards(cards, 'term', ' ARVORE ', title).map((card) => card.id),
    ['a'],
  );
  assert.deepEqual(
    filterCards(cards, 'all', 'arvore', title).map((card) => card.id),
    ['a', 'b'],
  );
  assert.deepEqual(filterCards(cards, 'trend', '', title), []);
});

test('glossary is alphabetical; dated sections are newest first; filtering preserves saved order', () => {
  const cards = [
    { ...previewCards[0], id: 'cache', offset: -1 },
    { ...previewCards[0], id: 'arvore', offset: -2 },
    { ...previewCards[0], id: 'backpressure', offset: 0 },
  ];
  const title = (card) =>
    ({ cache: 'Cache', arvore: 'Árvore', backpressure: 'Backpressure' })[
      card.id
    ];
  assert.deepEqual(
    sortCatalog(cards, 'term', title).map((card) => card.id),
    ['arvore', 'backpressure', 'cache'],
  );
  assert.deepEqual(
    sortCatalog(cards, 'tip', title).map((card) => card.id),
    ['backpressure', 'cache', 'arvore'],
  );
  assert.deepEqual(
    filterCards(cards, 'all', '', title).map((card) => card.id),
    ['cache', 'arvore', 'backpressure'],
  );
  assert.deepEqual(
    cards.map((card) => card.id),
    ['cache', 'arvore', 'backpressure'],
  );
});
