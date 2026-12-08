export const areas = [
  ['software', 'software', 'technology', '</>'],
  ['ia-aplicada', 'applied_ai', 'technology', '✦'],
  ['infraestrutura-redes', 'infrastructure', 'technology', '⌘'],
  ['cloud-devops', 'cloud_devops', 'technology', '☁'],
  ['ciberseguranca', 'cybersecurity', 'technology', '◇'],
  ['marketing-digital', 'digital_marketing', 'business', '↗'],
  ['social-media', 'social_media', 'business', '#'],
  ['produto', 'product', 'business', '◈'],
  ['rh', 'hr', 'business', '◎'],
  ['corretor-imoveis', 'real_estate', 'business', '⌂'],
  ['design-ux-ui', 'ux_ui', 'design', '◇'],
  ['professores', 'teachers', 'education', 'Aa'],
  ['odontologia', 'dentistry', 'health', '+'],
  ['direito', 'law', 'law', '§'],
  ['arquitetura', 'architecture', 'architecture_engineering', '△'],
  ['engenharia-civil', 'civil_engineering', 'architecture_engineering', '⊞'],
  ['nutricao', 'nutrition', 'health', '◌'],
  ['fisioterapia', 'physiotherapy', 'health', '∿'],
  ['educacao-fisica', 'physical_education', 'health', '↟'],
].map(([slug, key, group, symbol]) => ({
  slug,
  key,
  group,
  symbol,
  layer: [
    'direito',
    'arquitetura',
    'engenharia-civil',
    'nutricao',
    'fisioterapia',
    'educacao-fisica',
  ].includes(slug)
    ? ('career' as const)
    : ('full' as const),
}));
export const groups = [...new Set(areas.map((area) => area.group))];

export const onboardingSteps = [
  'welcome',
  'group',
  'profession',
  'relationship',
  'sample',
  'account',
  'notification',
  'widget',
  'paywall',
] as const;
export type OnboardingStep = (typeof onboardingSteps)[number];
export type OnboardingDraft = {
  step: OnboardingStep;
  group: string | null;
  profession: string | null;
  relationship: Relationship | null;
  notificationTime: string | null;
};
export const emptyOnboarding: OnboardingDraft = {
  step: 'welcome',
  group: null,
  profession: null,
  relationship: null,
  notificationTime: null,
};
export const isTime = (value: unknown): value is string =>
  typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
const isRelationship = (value: unknown): value is Relationship =>
  value === 'works' || value === 'studies' || value === 'curious';

export function sanitizeOnboarding(raw: unknown): OnboardingDraft {
  if (!raw || typeof raw !== 'object') return emptyOnboarding;
  const value = raw as Record<string, unknown>;
  const group =
    typeof value.group === 'string' && groups.includes(value.group)
      ? value.group
      : null;
  const profession =
    areas.find((area) => area.slug === value.profession && area.group === group)
      ?.slug ?? null;
  const relationship = isRelationship(value.relationship)
    ? value.relationship
    : null;
  let step: OnboardingStep = onboardingSteps.includes(
    value.step as OnboardingStep,
  )
    ? (value.step as OnboardingStep)
    : 'group';
  if (step !== 'welcome') {
    if (!group) step = 'group';
    else if (
      !profession &&
      onboardingSteps.indexOf(step) > onboardingSteps.indexOf('profession')
    )
      step = 'profession';
    else if (
      !relationship &&
      onboardingSteps.indexOf(step) > onboardingSteps.indexOf('relationship')
    )
      step = 'relationship';
  }
  return {
    step,
    group,
    profession,
    relationship,
    notificationTime: isTime(value.notificationTime)
      ? value.notificationTime
      : null,
  };
}

export type OnboardingAction =
  | { type: 'group'; value: string }
  | { type: 'profession'; value: string }
  | { type: 'relationship'; value: Relationship }
  | { type: 'notification'; value: string | null }
  | { type: 'next' | 'back' };

export function canAdvance(draft: OnboardingDraft) {
  if (draft.step === 'group') return groups.includes(draft.group ?? '');
  if (draft.step === 'profession')
    return areas.some(
      (area) => area.slug === draft.profession && area.group === draft.group,
    );
  if (draft.step === 'relationship') return isRelationship(draft.relationship);
  return true;
}

export function onboardingReducer(
  draft: OnboardingDraft,
  action: OnboardingAction,
): OnboardingDraft {
  if (action.type === 'group')
    return groups.includes(action.value)
      ? {
          ...draft,
          group: action.value,
          profession: draft.group === action.value ? draft.profession : null,
        }
      : draft;
  if (action.type === 'profession')
    return areas.some(
      (area) => area.slug === action.value && area.group === draft.group,
    )
      ? { ...draft, profession: action.value }
      : draft;
  if (action.type === 'relationship')
    return isRelationship(action.value)
      ? { ...draft, relationship: action.value }
      : draft;
  if (action.type === 'notification')
    return action.value === null || isTime(action.value)
      ? { ...draft, notificationTime: action.value }
      : draft;
  const index = onboardingSteps.indexOf(draft.step);
  if (action.type === 'next')
    return canAdvance(draft)
      ? {
          ...draft,
          step: onboardingSteps[
            Math.min(index + 1, onboardingSteps.length - 1)
          ],
        }
      : draft;
  return { ...draft, step: onboardingSteps[Math.max(0, index - 1)] };
}

export type Relationship = 'works' | 'studies' | 'curious';
export type CardType = 'term' | 'tip' | 'question' | 'trend';
export type PreviewCard = {
  id: string;
  type: CardType;
  offset: number;
  sourceLabel: string;
  sourceUrl: string;
  answer?: number;
  optionCount?: number;
};

// Preview fixtures are never written to Supabase or used for plan authorization.
export const previewCards: PreviewCard[] = [
  {
    id: 'idempotency',
    type: 'term',
    offset: 0,
    sourceLabel: 'MDN Web Docs',
    sourceUrl: 'https://developer.mozilla.org/en-US/docs/Glossary/Idempotent',
  },
  {
    id: 'http',
    type: 'question',
    offset: -1,
    sourceLabel: 'MDN Web Docs',
    sourceUrl: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/201',
    answer: 1,
    optionCount: 4,
  },
  {
    id: 'explain',
    type: 'tip',
    offset: -2,
    sourceLabel: 'PostgreSQL',
    sourceUrl: 'https://www.postgresql.org/docs/current/sql-explain.html',
  },
];

export type Preferences = {
  area: string | null;
  relationship: Relationship;
  favorites: string[];
  read: string[];
  answers: Record<string, number>;
  ratings: Record<string, number>;
  reportDrafts: Record<string, CorrectionDraft>;
  onboardingVersion: 2;
  onboarding: OnboardingDraft;
};
export const initial: Preferences = {
  area: null,
  relationship: 'works',
  favorites: [],
  read: [],
  answers: {},
  ratings: {},
  reportDrafts: {},
  onboardingVersion: 2,
  onboarding: emptyOnboarding,
};
export const cardIds = new Set(previewCards.map((card) => card.id));

export function parsePreferences(raw: string | null): Preferences {
  if (!raw) return initial;
  const value: unknown = JSON.parse(raw);
  if (!value || typeof value !== 'object')
    throw new Error('Invalid preview preferences');
  const saved = value as Record<string, unknown>;
  const validIds = (ids: unknown): string[] =>
    Array.isArray(ids)
      ? [
          ...new Set(
            ids.filter(
              (id): id is string => typeof id === 'string' && cardIds.has(id),
            ),
          ),
        ]
      : [];
  const answers: Record<string, number> = {};
  if (
    saved.answers &&
    typeof saved.answers === 'object' &&
    !Array.isArray(saved.answers)
  ) {
    for (const [id, index] of Object.entries(saved.answers)) {
      const card = previewCards.find((item) => item.id === id);
      if (card && validAnswer(card, index)) answers[id] = index;
    }
  }
  const ratings: Record<string, number> = {};
  if (
    saved.ratings &&
    typeof saved.ratings === 'object' &&
    !Array.isArray(saved.ratings)
  ) {
    for (const [id, score] of Object.entries(saved.ratings)) {
      if (cardIds.has(id) && isRating(score)) ratings[id] = score;
    }
  }
  const reportDrafts: Record<string, CorrectionDraft> = {};
  if (
    saved.reportDrafts &&
    typeof saved.reportDrafts === 'object' &&
    !Array.isArray(saved.reportDrafts)
  ) {
    for (const [id, value] of Object.entries(saved.reportDrafts)) {
      const draft = parseCorrectionDraft(value);
      if (cardIds.has(id) && draft) reportDrafts[id] = draft;
    }
  }
  const legacyArea = areas.find((area) => area.slug === saved.area);
  const onboarding =
    saved.onboardingVersion === 2
      ? sanitizeOnboarding(saved.onboarding)
      : sanitizeOnboarding({
          ...emptyOnboarding,
          group: legacyArea?.group,
          profession: legacyArea?.slug,
          relationship: saved.relationship,
        });
  return {
    area:
      saved.onboardingVersion === 2 &&
      typeof saved.area === 'string' &&
      areas.some((area) => area.slug === saved.area)
        ? saved.area
        : null,
    relationship:
      saved.relationship === 'studies' || saved.relationship === 'curious'
        ? saved.relationship
        : 'works',
    favorites: validIds(saved.favorites),
    read: validIds(saved.read),
    answers,
    ratings,
    reportDrafts,
    onboardingVersion: 2,
    onboarding,
  };
}

export function cardDate(offset: number, today = new Date()) {
  return new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() + offset,
    12,
  );
}

export function restartPreviewOnboarding(
  preferences: Preferences,
): Preferences {
  return { ...preferences, area: null, onboarding: { ...emptyOnboarding } };
}

export function completePreviewOnboarding(
  preferences: Preferences,
): Preferences {
  const draft = preferences.onboarding;
  if (
    draft.step !== 'paywall' ||
    !draft.relationship ||
    !areas.some(
      (area) => area.slug === draft.profession && area.group === draft.group,
    )
  )
    return preferences;
  return {
    ...preferences,
    area: draft.profession,
    relationship: draft.relationship,
  };
}

export type QuestionOutcome = 'correct' | 'incorrect' | 'unanswered';

export function validAnswer(
  card: PreviewCard,
  index: unknown,
): index is number {
  return (
    card.type === 'question' &&
    typeof index === 'number' &&
    Number.isInteger(index) &&
    index >= 0 &&
    index < (card.optionCount ?? 0)
  );
}

export function questionOutcome(
  card: PreviewCard,
  answers: Record<string, number>,
): QuestionOutcome {
  const index = answers[card.id];
  if (!validAnswer(card, index)) return 'unanswered';
  return index === card.answer ? 'correct' : 'incorrect';
}

export function answerPreviewQuestion(
  preferences: Preferences,
  id: string,
  index: number,
): Preferences {
  const card = previewCards.find((item) => item.id === id);
  if (
    !card ||
    !validAnswer(card, index) ||
    questionOutcome(card, preferences.answers) !== 'unanswered'
  )
    return preferences;
  return { ...preferences, answers: { ...preferences.answers, [id]: index } };
}

export function questionScore(
  cards: PreviewCard[],
  answers: Record<string, number>,
) {
  const questions = cards.filter((card) => card.type === 'question');
  const correct = questions.filter(
    (card) => questionOutcome(card, answers) === 'correct',
  ).length;
  const incorrect = questions.filter(
    (card) => questionOutcome(card, answers) === 'incorrect',
  ).length;
  return {
    total: questions.length,
    answered: correct + incorrect,
    correct,
    incorrect,
  };
}

export const reportCategories = [
  'incorrect',
  'outdated',
  'incomplete',
  'confusing',
  'context',
] as const;
export type ReportCategory = (typeof reportCategories)[number];
export type CorrectionInput = {
  category: ReportCategory | null;
  text: string;
  source: string;
};
export type CorrectionDraft = CorrectionInput & { category: ReportCategory };
export const MAX_CORRECTION_TEXT = 2000;
export const MAX_CORRECTION_SOURCE = 1000;
export type CorrectionError =
  'categoryRequired' | 'textTooLong' | 'sourceTooLong' | 'sourceInvalid';

export function isRating(score: unknown): score is number {
  return (
    typeof score === 'number' &&
    Number.isInteger(score) &&
    score >= 1 &&
    score <= 5
  );
}

export function validCorrectionSource(source: string): boolean {
  const value = source.trim();
  if (!value) return true;
  if (
    Array.from(value).some(
      (character) =>
        character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127,
    )
  )
    return false;
  if (
    /^(?:javascript|vbscript|data|file|ftp|blob|mailto|tel|intent|about)\s*:/i.test(
      value,
    )
  )
    return false;
  if (
    /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ||
    /^https?:/i.test(value) ||
    /^(?:\/\/|www\.)/i.test(value)
  ) {
    try {
      const url = new URL(value);
      return (
        url.protocol === 'https:' &&
        Boolean(url.hostname) &&
        !url.username &&
        !url.password
      );
    } catch {
      return false;
    }
  }
  return true;
}

export function correctionError(
  draft: CorrectionInput,
): CorrectionError | null {
  if (!reportCategories.includes(draft.category as ReportCategory))
    return 'categoryRequired';
  if (draft.text.length > MAX_CORRECTION_TEXT) return 'textTooLong';
  if (draft.source.length > MAX_CORRECTION_SOURCE) return 'sourceTooLong';
  if (!validCorrectionSource(draft.source)) return 'sourceInvalid';
  return null;
}

export function parseCorrectionDraft(raw: unknown): CorrectionDraft | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  if (typeof value.text !== 'string' || typeof value.source !== 'string')
    return null;
  const draft: CorrectionInput = {
    category: value.category as ReportCategory | null,
    text: value.text,
    source: value.source,
  };
  if (correctionError(draft)) return null;
  return {
    category: draft.category as ReportCategory,
    text: draft.text.trim(),
    source: draft.source.trim(),
  };
}

export function ratePreviewCard(
  preferences: Preferences,
  id: string,
  score: number,
): Preferences {
  if (!cardIds.has(id) || !isRating(score)) return preferences;
  return { ...preferences, ratings: { ...preferences.ratings, [id]: score } };
}

export function savePreviewCorrection(
  preferences: Preferences,
  id: string,
  input: CorrectionInput,
): Preferences {
  const draft = parseCorrectionDraft(input);
  if (!cardIds.has(id) || !draft) return preferences;
  return {
    ...preferences,
    reportDrafts: { ...preferences.reportDrafts, [id]: draft },
  };
}
