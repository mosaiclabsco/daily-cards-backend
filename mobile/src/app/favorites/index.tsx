import { LiveScreen } from "@/components/live-screen";
import { useLive } from "@/lib/live";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Redirect, router } from "expo-router";
import { View } from "react-native";

import { AreaHeader, NoSamples } from "@/components/area-header";
import { CardList } from "@/components/card-list";
import { CardTypeFilters } from "@/components/card-type-filters";
import { filterCards, type CardFilter } from "@/lib/catalog";
import { Button, Copy, Page, ui } from "@/components/daily-ui";
import { previewCards, usePreview } from "@/lib/preview";

function PreviewFavoritesScreen() {
  const { t } = useTranslation();
  const { area, favorites } = usePreview();
  const [filter, setFilter] = useState<CardFilter>("all");
  const saved = favorites
    .slice()
    .reverse()
    .flatMap((id) => {
      const card = previewCards.find((item) => item.id === id);
      return card ? [card] : [];
    });
  const filtered = filterCards(saved, filter, "", (card) =>
    t(`samples.${card.id}.title`),
  );
  if (!area) return <Redirect href="/" />;

  return (
    <Page>
      <AreaHeader />
      <View style={ui.section}>
        <Copy accessibilityRole="header" style={ui.title}>
          {t("navigation.favorites")}
        </Copy>
        {saved.length > 0 && area === "software" && (
          <Copy style={ui.subtitle}>
            {t("favorites.count", { count: saved.length })}
          </Copy>
        )}
      </View>
      {area !== "software" ? (
        <NoSamples />
      ) : saved.length ? (
        <View style={ui.section}>
          <CardTypeFilters value={filter} onChange={setFilter} includeAll />
          {filtered.length ? (
            <CardList
              cards={filtered}
              saved
              onOpen={(id) =>
                router.push({ pathname: "/favorites/[id]", params: { id } })
              }
            />
          ) : (
            <View style={ui.empty}>
              <Copy style={ui.heading}>{t("favorites.noFilterResults")}</Copy>
            </View>
          )}
        </View>
      ) : (
        <View style={ui.empty}>
          <Copy style={{ fontSize: 34, lineHeight: 40 }}>☆</Copy>
          <Copy style={ui.heading}>{t("favorites.emptyTitle")}</Copy>
          <Copy style={ui.subtitle}>{t("favorites.emptyBody")}</Copy>
          <Button
            label={t("favorites.explore")}
            secondary
            onPress={() => router.navigate("/explore")}
          />
        </View>
      )}
    </Page>
  );
}

export default function FavoritesScreen() {
  const live = useLive();
  return live?.active ? (
    <LiveScreen screen="favorites" />
  ) : (
    <PreviewFavoritesScreen />
  );
}
