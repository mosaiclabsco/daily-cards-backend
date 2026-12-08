import { LiveScreen } from "./live-screen";
import { useLive } from "@/lib/live";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { NoSamples } from "@/components/area-header";
import { Button, Copy, Page, ui } from "@/components/daily-ui";
import { KnowledgeCard } from "@/components/knowledge-card";
import { previewCards, usePreview } from "@/lib/preview";

function PreviewCardDetail({ origin }: { origin: "favorites" | "explore" }) {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { area } = usePreview();
  const card = previewCards.find((item) => item.id === id);
  if (!area) return <Redirect href="/" />;
  return (
    <Page>
      <Pressable
        accessibilityRole="button"
        hitSlop={10}
        onPress={() =>
          router.navigate(origin === "favorites" ? "/favorites" : "/explore")
        }
      >
        <Copy style={ui.link}>
          {t(origin === "favorites" ? "favorites.back" : "catalog.back")}
        </Copy>
      </Pressable>
      {area !== "software" ? (
        <NoSamples />
      ) : card ? (
        <KnowledgeCard key={card.id} card={card} />
      ) : (
        <View style={ui.empty}>
          <Copy style={ui.heading}>{t("favorites.notFound")}</Copy>
          <Button
            secondary
            label={t(
              origin === "favorites"
                ? "navigation.favorites"
                : "navigation.history",
            )}
            onPress={() =>
              router.navigate(
                origin === "favorites" ? "/favorites" : "/explore",
              )
            }
          />
        </View>
      )}
    </Page>
  );
}

export function CardDetail({ origin }: { origin: "favorites" | "explore" }) {
  const live = useLive();
  return live?.active ? (
    <LiveScreen screen={origin} detail />
  ) : (
    <PreviewCardDetail origin={origin} />
  );
}
