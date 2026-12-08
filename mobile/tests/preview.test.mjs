import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import {
  areas,
  cardDate,
  initial,
  parsePreferences,
  previewCards,
} from '../src/lib/preview-model.ts';

test('a first launch starts at onboarding without saved activity', () => {
  assert.deepEqual(parsePreferences(null), initial);
});

test('persisted choices survive a reload without accepting unknown content', () => {
  const saved = parsePreferences(
    JSON.stringify({
      ...initial,
      area: 'software',
      relationship: 'studies',
      favorites: ['idempotency', 'idempotency', 'unknown', null],
      read: ['http', 12],
    }),
  );
  assert.deepEqual(saved, {
    ...initial,
    area: 'software',
    relationship: 'studies',
    favorites: ['idempotency'],
    read: ['http'],
  });
  assert.deepEqual(parsePreferences(JSON.stringify(saved)), saved);
});

test('stale or malformed preferences cannot invent a profession or a plan', () => {
  assert.deepEqual(
    parsePreferences(
      JSON.stringify({
        area: 'deleted',
        relationship: 'admin',
        favorites: {},
        read: false,
        premium: true,
      }),
    ),
    initial,
  );
  assert.throws(() => parsePreferences('{broken'));
  assert.throws(() => parsePreferences('null'));
});

test('preview dates cross month and year boundaries in the local calendar', () => {
  const previous = cardDate(-1, new Date(2027, 0, 1, 23));
  assert.deepEqual(
    [previous.getFullYear(), previous.getMonth(), previous.getDate()],
    [2026, 11, 31],
  );
  const leapDay = cardDate(-1, new Date(2028, 2, 1));
  assert.deepEqual([leapDay.getMonth(), leapDay.getDate()], [1, 29]);
});

test('every visible profession and sample has translated content and a source', () => {
  const locale = JSON.parse(
    readFileSync(new URL('../src/locales/pt-BR.json', import.meta.url), 'utf8'),
  );
  assert.equal(new Set(areas.map((area) => area.slug)).size, 19);
  for (const area of areas) {
    assert.ok(locale.area[area.key]);
    assert.ok(locale.groups[area.group]);
  }
  for (const card of previewCards) {
    assert.ok(locale.samples[card.id].title);
    assert.ok(locale.samples[card.id].body);
    assert.equal(new URL(card.sourceUrl).protocol, 'https:');
    if (card.type === 'question')
      assert.ok(locale.samples[card.id].options[card.answer]);
  }
});
