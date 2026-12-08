import type { CardType, PreviewCard } from './preview-model';

export type CardFilter = CardType | 'all';
export const cardTypes: CardType[] = ['term', 'tip', 'question', 'trend'];

export function normalizeSearch(value: string) {
  return value
    .trim()
    .toLocaleLowerCase('pt-BR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function filterCards(
  cards: PreviewCard[],
  filter: CardFilter,
  query: string,
  title: (card: PreviewCard) => string,
) {
  const search = normalizeSearch(query);
  return cards.filter(
    (card) =>
      (filter === 'all' || card.type === filter) &&
      (!search || normalizeSearch(title(card)).includes(search)),
  );
}

export function sortCatalog(
  cards: PreviewCard[],
  type: CardType,
  title: (card: PreviewCard) => string,
  locale = 'pt-BR',
) {
  return cards
    .slice()
    .sort(
      type === 'term'
        ? (a, b) =>
            title(a).localeCompare(title(b), locale, { sensitivity: 'base' })
        : (a, b) => b.offset - a.offset,
    );
}
