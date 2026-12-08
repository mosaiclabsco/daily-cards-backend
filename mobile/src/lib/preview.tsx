import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { createWriteQueue } from './local-write-queue';
import {
  areas,
  cardIds,
  initial,
  emptyOnboarding,
  parsePreferences,
  onboardingReducer,
  restartPreviewOnboarding,
  completePreviewOnboarding,
  answerPreviewQuestion,
  isRating,
  parseCorrectionDraft,
  ratePreviewCard,
  savePreviewCorrection,
  type OnboardingAction,
  type Preferences,
  type Relationship,
  type CorrectionInput,
} from './preview-model';

export { areas, previewCards, cardDate } from './preview-model';
export type { PreviewCard, Relationship } from './preview-model';

const STORAGE_KEY = 'dailycards:preview:v1';

type PreviewContextValue = Preferences & {
  ready: boolean;
  storageError: boolean;
  updateOnboarding: (action: OnboardingAction) => void;
  completeOnboarding: () => void;
  restartOnboarding: () => void;
  chooseArea: (slug: string, relationship: Relationship) => void;
  changeArea: () => void;
  toggleFavorite: (id: string) => void;
  markRead: (id: string) => void;
  answerQuestion: (id: string, index: number) => void;
  rateCard: (id: string, score: number) => Promise<boolean>;
  saveCorrection: (id: string, draft: CorrectionInput) => Promise<boolean>;
};
const PreviewContext = createContext<PreviewContextValue | null>(null);

export function PreviewProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState(initial);
  const current = useRef(initial);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [persist] = useState(() =>
    createWriteQueue((value: string) =>
      AsyncStorage.setItem(STORAGE_KEY, value),
    ),
  );

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!active) return;
        const restored = parsePreferences(raw);
        current.current = restored;
        setPreferences(restored);
      })
      .catch(() => {
        if (active) setStorageError(true);
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const change = useCallback(
    async (update: (previous: Preferences) => Preferences) => {
      if (!ready) return false;
      const next = update(current.current);
      current.current = next;
      setPreferences(next);
      const saved = await persist(JSON.stringify(next));
      setStorageError(!saved);
      return saved;
    },
    [persist, ready],
  );

  return (
    <PreviewContext.Provider
      value={{
        ...preferences,
        ready,
        storageError,
        updateOnboarding: (action) => {
          void change((previous) => ({
            ...previous,
            onboarding: onboardingReducer(previous.onboarding, action),
          }));
        },
        restartOnboarding: () => {
          void change(restartPreviewOnboarding);
        },
        completeOnboarding: () => {
          void change(completePreviewOnboarding);
        },
        chooseArea: (slug, relationship) => {
          if (areas.some((area) => area.slug === slug))
            void change((previous) => ({
              ...previous,
              area: slug,
              relationship,
            }));
        },
        changeArea: () => {
          void change((previous) => ({
            ...previous,
            area: null,
            onboarding: {
              ...emptyOnboarding,
              group:
                areas.find((area) => area.slug === previous.area)?.group ??
                previous.onboarding.group,
              profession: previous.area,
              relationship: previous.relationship,
              notificationTime: previous.onboarding.notificationTime,
            },
          }));
        },
        toggleFavorite: (id) => {
          if (!cardIds.has(id)) return;
          void change((previous) => ({
            ...previous,
            favorites: previous.favorites.includes(id)
              ? previous.favorites.filter((favorite) => favorite !== id)
              : [...previous.favorites, id],
          }));
        },
        answerQuestion: (id, index) => {
          void change((previous) => answerPreviewQuestion(previous, id, index));
        },
        markRead: (id) => {
          if (!cardIds.has(id)) return;
          void change((previous) =>
            previous.read.includes(id)
              ? previous
              : { ...previous, read: [...previous.read, id] },
          );
        },
        rateCard: (id, score) => {
          if (!cardIds.has(id) || !isRating(score))
            return Promise.resolve(false);
          return change((previous) => ratePreviewCard(previous, id, score));
        },
        saveCorrection: (id, draft) => {
          if (!cardIds.has(id) || !parseCorrectionDraft(draft))
            return Promise.resolve(false);
          return change((previous) =>
            savePreviewCorrection(previous, id, draft),
          );
        },
      }}
    >
      {children}
    </PreviewContext.Provider>
  );
}

export function usePreview() {
  const value = useContext(PreviewContext);
  if (!value) throw new Error('PreviewProvider missing');
  return value;
}
