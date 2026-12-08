import { LiveScreen } from "@/components/live-screen";
import { useLive } from "@/lib/live";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Redirect, router } from "expo-router";
import { StyleSheet, TextInput, View } from "react-native";

import { AreaHeader, NoSamples } from "@/components/area-header";
import { CardList } from "@/components/card-list";
import { CardTypeFilters } from "@/components/card-type-filters";
import { Copy, Page, palette, ui } from "@/components/daily-ui";
import { filterCards, sortCatalog } from "@/lib/catalog";
import { previewCards, usePreview } from "@/lib/preview";
import { questionScore, type CardType } from "@/lib/preview-model";

function PreviewExploreScreen() {
  const { t, i18n } = useTranslation();
  const { area, answers } = usePreview();
  const [type, setType] = useState<CardType>("term");
  const [query, setQuery] = useState("");
  const title = (card: (typeof previewCards)[number]) =>
    t(`samples.${card.id}.title`);
  const cards = sortCatalog(
    filterCards(previewCards, type, type === "term" ? query : "", title),
    type,
    title,
    i18n.language,
  );
  const score = questionScore(previewCards, answers);
  if (!area) return <Redirect href="/" />;

  return (
    <Page>
      <AreaHeader />
      <Copy accessibilityRole="header" style={ui.title}>
        {t("navigation.history")}
      </Copy>
      {area !== "software" ? (
        <NoSamples />
      ) : (
        <>
          <CardTypeFilters
            value={type}
            onChange={(value) => {
              if (value !== "all") setType(value);
            }}
          />
          {type === "term" && (
            <TextInput
              value={query}
              onChangeText={setQuery}
              autoCorrect={false}
              placeholder={t("catalog.searchTerms")}
              accessibilityLabel={t("catalog.searchTerms")}
              placeholderTextColor={palette.muted}
              style={styles.search}
            />
          )}
          {type === "question" && (
            <View style={styles.score}>
              <View style={styles.scoreItem}>
                <Copy style={styles.number}>
                  {score.answered}/{score.total}
                </Copy>
                <Copy style={styles.label}>{t("catalog.answered")}</Copy>
              </View>
              <View style={styles.scoreItem}>
                <Copy style={styles.number}>{score.correct}</Copy>
                <Copy style={styles.label}>{t("catalog.correct")}</Copy>
              </View>
              <View style={styles.scoreItem}>
                <Copy style={[styles.number, { color: palette.orange }]}>
                  {score.incorrect}
                </Copy>
                <Copy style={styles.label}>{t("catalog.incorrect")}</Copy>
              </View>
            </View>
          )}
          {cards.length ? (
            <CardList
              cards={cards}
              onOpen={(id) =>
                router.push({ pathname: "/explore/[id]", params: { id } })
              }
            />
          ) : (
            <View style={ui.empty}>
              <Copy style={ui.heading}>
                {t(
                  type === "term" && query.trim()
                    ? "catalog.noSearchResults"
                    : "catalog.noCards",
                )}
              </Copy>
            </View>
          )}
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  search: {
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: 14,
    padding: 15,
    minHeight: 50,
    color: palette.ink,
    fontSize: 15,
  },
  score: {
    backgroundColor: "#E9EFD9",
    borderRadius: 20,
    padding: 18,
    flexDirection: "row",
    gap: 12,
  },
  scoreItem: { flex: 1, alignItems: "center", gap: 4 },
  number: {
    fontSize: 25,
    lineHeight: 32,
    fontWeight: "600",
    color: palette.green,
  },
  label: { fontSize: 11, lineHeight: 18, color: palette.muted },
});

export default function ExploreScreen() {
  const live = useLive();
  return live?.active ? (
    <LiveScreen screen="explore" />
  ) : (
    <PreviewExploreScreen />
  );
}
