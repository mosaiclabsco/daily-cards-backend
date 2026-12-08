import { useState } from "react";
import { useTranslation } from "react-i18next";
import { router, useLocalSearchParams } from "expo-router";
import { getCalendars } from "expo-localization";
import {
  Linking,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { AccountSummary } from "./account-summary";
import { WidgetSettings } from "./widget-settings";
import { ReminderSettings } from "./reminder-settings";
import { Button, Copy, Loading, Page, palette, ui } from "./daily-ui";
import { CardTypeFilters } from "./card-type-filters";
import { CorrectionForm } from "./correction-form";
import { useLive } from "@/lib/live";
import {
  cardKey,
  safeSource,
  shiftDay,
  type LiveCard,
  type Snapshot,
} from "@/lib/live-data";
import { normalizeSearch, type CardFilter } from "@/lib/catalog";
import { usePreview } from "@/lib/preview";
import type { Relationship } from "@/lib/preview-model";

type Screen = "today" | "explore" | "favorites" | "profile";
export function LiveScreen({
  screen,
  detail = false,
}: {
  screen: Screen;
  detail?: boolean;
}) {
  const { t } = useTranslation();
  const live = useLive()!;
  const { id } = useLocalSearchParams<{ id?: string }>();
  if (live.loading && !live.data) return <Loading />;
  if (live.error || !live.data)
    return (
      <Page>
        <Copy style={ui.heading}>
          {t(live.offline ? "offline.unavailable" : "live.loadError")}
        </Copy>
        <Button label={t("live.retry")} onPress={() => void live.refresh()} />
        <AccountSummary />
      </Page>
    );
  const data = live.data;
  if (!data.profile || !data.follows.length)
    return (
      <Page>
        <Enrollment data={data} />
        <AccountSummary />
      </Page>
    );
  const card = [...data.favorites, ...data.cards].find((c) => c.card_id === id);
  const today = data.cards.find((c) => c.day === data.today);
  return (
    <Page>
      {detail ? (
        <Button
          secondary
          label={t(screen === "favorites" ? "favorites.back" : "catalog.back")}
          onPress={() =>
            router.navigate(screen === "favorites" ? "/favorites" : "/explore")
          }
        />
      ) : (
        <Copy accessibilityRole="header" style={ui.title}>
          {t(`navigation.${screen === "explore" ? "history" : screen}`)}
        </Copy>
      )}
      {live.offline && (
        <Copy accessibilityRole="status" style={ui.notice}>
          {t("offline.reading")}
        </Copy>
      )}
      {live.cacheError && (
        <Copy accessibilityRole="alert" style={ui.notice}>
          {t("offline.saveError")}
        </Copy>
      )}
      {live.actionError && (
        <Copy accessibilityRole="alert" style={ui.notice}>
          {t("live.actionError")}
        </Copy>
      )}
      {live.storageError && (
        <Copy accessibilityRole="alert" style={ui.notice}>
          {t("live.answerStorageError")}
        </Copy>
      )}
      {detail ? (
        card ? (
          <ServerCard key={cardKey(card)} card={card} />
        ) : (
          <Copy style={ui.heading}>{t("favorites.notFound")}</Copy>
        )
      ) : screen === "profile" ? (
        <LiveProfile data={data} />
      ) : screen === "today" ? (
        <>
          {today ? (
            <ServerCard key={cardKey(today)} card={today} />
          ) : (
            <View style={ui.empty}>
              <Copy style={ui.heading}>{t("live.noToday")}</Copy>
            </View>
          )}
          <Button
            secondary
            label={t("navigation.history")}
            onPress={() => router.navigate("/explore")}
          />
        </>
      ) : (
        <LiveList screen={screen} data={data} />
      )}
      {!detail && (
        <Button
          secondary
          label={t("live.refresh")}
          disabled={live.busy || live.loading}
          onPress={() => void live.refresh()}
        />
      )}
    </Page>
  );
}
function Relationships({
  value,
  onChange,
}: {
  value: Relationship | null;
  onChange: (value: Relationship) => void;
}) {
  const { t } = useTranslation();
  const live = useLive()!;
  return (
    <View style={ui.section}>
      {(["works", "studies", "curious"] as const).map((r) => (
        <Pressable
          key={r}
          accessibilityRole="radio"
          accessibilityState={{
            checked: r === value,
            disabled: live.busy || live.offline || live.loading,
          }}
          disabled={live.busy || live.offline || live.loading}
          onPress={() => onChange(r)}
          style={[styles.choice, r === value && styles.selected]}
        >
          <Copy>{t(`onboarding.relationship.${r}`)}</Copy>
        </Pressable>
      ))}
    </View>
  );
}
function Enrollment({ data }: { data: Snapshot }) {
  const { t } = useTranslation();
  const live = useLive()!;
  const preview = usePreview();
  const [area, setArea] = useState(
    () =>
      data.professions.find(
        (a) => a.slug === (preview.onboarding.profession ?? preview.area),
      )?.id ?? "",
  );
  const [relationship, setRelationship] = useState<Relationship | null>(
    data.profile?.relationship ??
      preview.onboarding.relationship ??
      preview.relationship,
  );
  const [step, setStep] = useState<"profession" | "relationship" | "confirm">(
    () => (area && relationship ? "confirm" : "profession"),
  );
  const [query, setQuery] = useState("");
  const profession = data.professions.find((p) => p.id === area);
  const professions = data.professions.filter((p) =>
    normalizeSearch(t(p.name_key)).includes(normalizeSearch(query)),
  );
  return (
    <>
      <Copy style={ui.title}>
        {t(
          step === "profession"
            ? "flow.profession.title"
            : step === "relationship"
              ? "onboarding.relationship.title"
              : "live.finishProfile",
        )}
      </Copy>
      {step === "profession" ? (
        <>
          <TextInput
            style={styles.input}
            value={query}
            onChangeText={setQuery}
            placeholder={t("welcome.search")}
            accessibilityLabel={t("welcome.search")}
          />
          <View style={ui.section}>
            {professions.map((p) => (
              <Pressable
                key={p.id}
                accessibilityRole="radio"
                accessibilityState={{
                  checked: area === p.id,
                  disabled: live.busy || live.offline || live.loading,
                }}
                disabled={live.busy || live.offline || live.loading}
                onPress={() => setArea(p.id)}
                style={[styles.choice, area === p.id && styles.selected]}
              >
                <Copy>{t(p.name_key)}</Copy>
                {p.layer === "career" && (
                  <Copy style={ui.subtitle}>{t("flow.layers.career")}</Copy>
                )}
              </Pressable>
            ))}
          </View>
          {!professions.length && <Copy>{t("welcome.noResults")}</Copy>}
          <Button
            label={t("flow.continue")}
            disabled={!area}
            onPress={() => setStep("relationship")}
          />
        </>
      ) : step === "relationship" ? (
        <>
          <Relationships value={relationship} onChange={setRelationship} />
          <Button
            label={t("flow.continue")}
            disabled={!relationship}
            onPress={() => setStep("confirm")}
          />
          <Button
            secondary
            label={t("flow.back")}
            onPress={() => setStep("profession")}
          />
        </>
      ) : (
        <>
          <View style={ui.empty}>
            <Copy style={ui.eyebrow}>{t("profile.profession")}</Copy>
            <Copy style={ui.heading}>
              {profession ? t(profession.name_key) : ""}
            </Copy>
            {profession?.layer === "career" && (
              <Copy>{t("flow.layers.career")}</Copy>
            )}
            <Copy>{t(`onboarding.relationship.${relationship}`)}</Copy>
          </View>
          {live.actionError && (
            <Copy accessibilityRole="alert" style={ui.notice}>
              {t("live.actionError")}
            </Copy>
          )}
          <Button
            label={t(live.busy ? "account.wait" : "live.saveProfile")}
            disabled={
              live.busy ||
              live.offline ||
              live.loading ||
              !profession ||
              !relationship
            }
            onPress={() =>
              void live.perform((repo) =>
                repo.enroll(
                  area,
                  relationship!,
                  getCalendars()[0]?.timeZone ?? "America/Sao_Paulo",
                ),
              )
            }
          />
          <Button
            secondary
            label={t("live.editChoices")}
            disabled={live.busy || live.offline || live.loading}
            onPress={() => setStep("profession")}
          />
        </>
      )}
    </>
  );
}

function LiveProfile({ data }: { data: Snapshot }) {
  const { t } = useTranslation();
  const live = useLive()!;
  const preview = usePreview();
  const [relationship, setRelationship] = useState(data.profile!.relationship);
  return (
    <>
      <View style={ui.empty}>
        <Copy style={ui.eyebrow}>{t("profile.profession")}</Copy>
        {data.follows.map((f) => {
          const p = data.professions.find((p) => p.id === f.area_id);
          return p ? (
            <View key={p.id}>
              <Copy style={ui.heading}>{t(p.name_key)}</Copy>
              {p.layer === "career" && <Copy>{t("flow.layers.career")}</Copy>}
            </View>
          ) : null;
        })}
      </View>
      <Copy style={ui.heading}>{t("onboarding.relationship.title")}</Copy>
      <Relationships value={relationship} onChange={setRelationship} />
      <Button
        label={t("live.saveProfile")}
        disabled={
          live.busy ||
          live.offline ||
          live.loading ||
          !relationship ||
          relationship === data.profile!.relationship
        }
        onPress={() =>
          void live.perform((repo) =>
            repo.saveProfile(relationship!, data.profile!),
          )
        }
      />
      <AccountSummary />
      <ReminderSettings />
      <WidgetSettings />
      <Button
        secondary
        label={t("profile.restart")}
        onPress={() => {
          preview.restartOnboarding();
          live.setReplay(true);
          router.replace("/");
        }}
      />
    </>
  );
}
function LiveList({
  screen,
  data,
}: {
  screen: "explore" | "favorites";
  data: Snapshot;
}) {
  const { t, i18n } = useTranslation();
  const live = useLive()!;
  const [filter, setFilter] = useState<CardFilter>(
    screen === "favorites" ? "all" : "term",
  );
  const [query, setQuery] = useState("");
  const questions = data.cards.filter((c) => c.type === "question");
  const answered = questions.filter(
    (c) => live.answers[cardKey(c)] !== undefined,
  );
  const correct = answered.filter(
    (c) => live.answers[cardKey(c)] === c.question?.answer,
  ).length;
  const cards = (screen === "favorites" ? data.favorites : data.cards).filter(
    (c) =>
      (filter === "all" || c.type === filter) &&
      (filter !== "term" ||
        normalizeSearch(c.widget_text).includes(normalizeSearch(query))),
  );
  if (screen === "explore")
    cards.sort(
      filter === "term"
        ? (a, b) => a.widget_text.localeCompare(b.widget_text, i18n.language)
        : (a, b) => (b.day ?? "").localeCompare(a.day ?? ""),
    );
  return (
    <>
      <CardTypeFilters
        value={filter}
        onChange={setFilter}
        includeAll={screen === "favorites"}
      />
      {filter === "term" && (
        <TextInput
          style={styles.input}
          value={query}
          onChangeText={setQuery}
          placeholder={t("catalog.searchTerms")}
          accessibilityLabel={t("catalog.searchTerms")}
        />
      )}
      {filter === "question" && (
        <Copy style={ui.subtitle}>
          {t("live.questionScore", {
            answered: answered.length,
            total: questions.length,
            correct,
            incorrect: answered.length - correct,
          })}
          {"\n"}
          {t("live.localAnswers")}
        </Copy>
      )}
      <View>
        {cards.map((card) => {
          const answer = live.answers[cardKey(card)];
          return (
            <Pressable
              key={`${card.card_id}:${card.day}`}
              accessibilityRole="button"
              accessibilityLabel={t("favorites.openCard", {
                title: card.widget_text,
              })}
              style={styles.listRow}
              onPress={() =>
                router.push({
                  pathname:
                    screen === "favorites"
                      ? "/favorites/[id]"
                      : "/explore/[id]",
                  params: { id: card.card_id },
                })
              }
            >
              <View style={{ flex: 1, gap: 5 }}>
                <Copy style={ui.eyebrow}>{t(`card.types.${card.type}`)}</Copy>
                <Copy style={{ fontWeight: "600" }}>{card.widget_text}</Copy>
                <Copy style={ui.subtitle}>{card.source_label}</Copy>
                {card.type === "trend" &&
                  card.fact_date &&
                  live.data!.today > shiftDay(card.fact_date, 28) && (
                    <Copy style={ui.notice}>{t("live.oldTrend")}</Copy>
                  )}
                {card.question && (
                  <Copy style={ui.link}>
                    {t(
                      `catalog.outcomes.${answer === undefined ? "unanswered" : answer === card.question.answer ? "correct" : "incorrect"}`,
                    )}
                  </Copy>
                )}
              </View>
              <Copy style={{ color: palette.green }}>↗</Copy>
            </Pressable>
          );
        })}
      </View>
      {!cards.length && (
        <View style={ui.empty}>
          <Copy style={ui.heading}>
            {t(
              screen === "favorites"
                ? "favorites.emptyTitle"
                : "catalog.noCards",
            )}
          </Copy>
        </View>
      )}
      {screen === "explore" && live.hasOlder && (
        <Button
          secondary
          label={t("live.older")}
          disabled={live.busy || live.offline || live.loading}
          onPress={() => void live.older()}
        />
      )}
    </>
  );
}
function ServerCard({ card }: { card: LiveCard }) {
  const { t } = useTranslation();
  const live = useLive()!;
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [linkError, setLinkError] = useState(false);
  const [shareError, setShareError] = useState(false);
  const [copied, setCopied] = useState(false);
  const answer = live.answers[cardKey(card)];
  async function source() {
    setLinkError(false);
    try {
      if (!safeSource(card.source_url)) throw new Error("invalid_source");
      await Linking.openURL(card.source_url);
    } catch {
      setLinkError(true);
    }
  }
  async function share() {
    setShareError(false);
    try {
      const message = `${card.widget_text}\n\n${t("card.source")}: ${card.source_label}\n${card.source_url}`;
      if (Platform.OS === "web") {
        if (typeof navigator === "undefined" || !navigator.clipboard)
          throw new Error("clipboard_unavailable");
        await navigator.clipboard.writeText(message);
        setCopied(true);
      } else await Share.share({ message });
    } catch {
      setShareError(true);
    }
  }
  return (
    <View style={styles.card}>
      <Copy style={ui.eyebrow}>{t(`card.types.${card.type}`)}</Copy>
      <Copy accessibilityRole="header" style={ui.heading}>
        {card.widget_text}
      </Copy>
      {card.type === "trend" && card.fact_date && (
        <Copy style={ui.subtitle}>
          {t("live.factDate", { date: card.fact_date })}
        </Copy>
      )}
      {card.question && (
        <View style={ui.section}>
          {card.question.options.map((option, index) => (
            <Pressable
              key={index}
              accessibilityRole="radio"
              accessibilityState={{
                checked: answer === index,
                disabled: answer !== undefined || !live.answersReady,
              }}
              disabled={answer !== undefined || !live.answersReady}
              onPress={() => live.answer(card, index)}
              style={[
                styles.choice,
                answer === index && styles.selected,
                answer !== undefined &&
                  card.question!.answer === index &&
                  styles.correct,
              ]}
            >
              <Copy>{option}</Copy>
              {answer !== undefined && card.question!.answer === index && (
                <Copy>✓</Copy>
              )}
            </Pressable>
          ))}
        </View>
      )}
      {card.question && answer !== undefined && (
        <Copy style={ui.link}>
          {t(
            answer === card.question.answer
              ? "reading.correct"
              : "reading.incorrect",
          )}
        </Copy>
      )}
      {(!card.question || answer !== undefined) &&
        (card.locked ? (
          <Copy style={ui.subtitle}>{t("live.lockedExplanation")}</Copy>
        ) : (
          card.body && <Copy>{card.body}</Copy>
        ))}
      {card.community_updated && (
        <Copy style={ui.link}>{t("live.communityUpdated")}</Copy>
      )}
      <View style={styles.source}>
        <Copy style={ui.subtitle}>
          {t("card.source")}: {card.source_label}
        </Copy>
        <Button
          secondary
          label={t("reading.sourceLink")}
          onPress={() => void source()}
        />
      </View>
      {linkError && (
        <Copy accessibilityRole="alert" style={ui.notice}>
          {t("reading.sourceError")}
        </Copy>
      )}
      <Button
        secondary
        label={t(card.favorited ? "reading.unsave" : "reading.save")}
        disabled={live.busy || live.offline || live.loading}
        onPress={() => void live.perform((repo) => repo.favorite(card.card_id))}
      />
      <Button
        secondary
        label={t(
          copied
            ? "reading.copied"
            : Platform.OS === "web"
              ? "reading.copy"
              : "reading.share",
        )}
        onPress={() => void share()}
      />
      {shareError && (
        <Copy accessibilityRole="alert" style={ui.notice}>
          {t("reading.shareError")}
        </Copy>
      )}
      <Copy>
        {t("feedback.yourRating")}
        {card.my_rating ? ` · ${card.my_rating}/5` : ""}
      </Copy>
      <View style={ui.row}>
        {[1, 2, 3, 4, 5].map((score) => (
          <Pressable
            key={score}
            style={styles.star}
            accessibilityRole="radio"
            accessibilityLabel={t("feedback.rate", { count: score })}
            accessibilityState={{
              checked: card.my_rating === score,
              disabled: live.busy || live.offline || live.loading,
            }}
            disabled={live.busy || live.offline || live.loading}
            onPress={() =>
              void live.perform((repo) => repo.rate(card.card_id, score))
            }
          >
            <Copy style={{ fontSize: 30, color: palette.green }}>
              {score <= (card.my_rating ?? 0) ? "★" : "☆"}
            </Copy>
          </Pressable>
        ))}
      </View>
      <Button
        secondary
        label={t("card.suggestFix")}
        disabled={live.busy || live.offline || live.loading}
        onPress={() => {
          setSent(false);
          setOpen(true);
        }}
      />
      {sent && (
        <Copy accessibilityRole="alert" style={ui.link}>
          {t("live.reportSent")}
        </Copy>
      )}
      {open && (
        <CorrectionForm
          cardId={card.card_id}
          title={card.widget_text}
          submit={(input) =>
            live.perform((repo) => repo.report(card.card_id, input), false)
          }
          onClose={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            setSent(true);
          }}
        />
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  card: {
    backgroundColor: palette.white,
    borderRadius: 24,
    padding: 24,
    gap: 20,
    borderWidth: 1,
    borderColor: palette.line,
  },
  choice: {
    padding: 15,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.line,
    gap: 6,
  },
  selected: { backgroundColor: "#E9EFD9", borderColor: palette.green },
  correct: { borderColor: palette.green, borderWidth: 2 },
  input: {
    padding: 15,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.line,
    color: palette.ink,
    fontSize: 15,
    minHeight: 50,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderColor: palette.line,
    minHeight: 108,
  },
  source: {
    gap: 10,
    paddingTop: 16,
    borderTopWidth: 1,
    borderColor: palette.line,
  },
  star: {
    minHeight: 48,
    minWidth: 40,
    alignItems: "center",
    justifyContent: "center",
  },
});
