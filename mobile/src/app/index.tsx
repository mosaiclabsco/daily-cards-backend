import { LiveScreen } from "@/components/live-screen";
import { useLive } from "@/lib/live";
import { useTranslation } from "react-i18next";
import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { AreaHeader, NoSamples } from "@/components/area-header";
import { Copy, Page, palette, ui } from "@/components/daily-ui";
import { KnowledgeCard } from "@/components/knowledge-card";
import { Onboarding } from "@/components/onboarding";
import { cardDate, previewCards, usePreview } from "@/lib/preview";

function PreviewTodayScreen() {
  const { t, i18n } = useTranslation();
  const { area, read } = usePreview();
  if (!area) return <Onboarding />;

  return (
    <Page>
      <AreaHeader />
      <View style={ui.section}>
        <Copy style={ui.eyebrow}>
          {cardDate(0).toLocaleDateString(i18n.language, {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </Copy>
        <Copy accessibilityRole="header" style={ui.title}>
          {t("today.title")}
        </Copy>
        <Copy style={ui.subtitle}>{t("today.subtitle")}</Copy>
      </View>
      {area === "software" ? (
        <>
          <View style={ui.row}>
            <Copy style={ui.eyebrow}>{t("today.cardLabel")}</Copy>
            <Copy style={styles.edition}>{t("today.sample")}</Copy>
          </View>
          <KnowledgeCard card={previewCards[0]} />
          <View style={styles.progress}>
            <View style={ui.row}>
              <Copy style={{ fontWeight: "600" }}>{t("today.progress")}</Copy>
              <Copy style={ui.link}>
                {t("today.count", {
                  count: read.length,
                  total: previewCards.length,
                })}
              </Copy>
            </View>
            <View style={styles.track}>
              <View
                style={[
                  styles.fill,
                  { width: `${(read.length / previewCards.length) * 100}%` },
                ]}
              />
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.navigate("/explore")}
            style={styles.history}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <Copy style={{ fontWeight: "600" }}>
                {t("today.historyTitle")}
              </Copy>
              <Copy style={{ color: palette.muted, fontSize: 13 }}>
                {t("today.historyBody")}
              </Copy>
            </View>
            <Copy style={{ color: palette.green, fontSize: 26 }}>↗</Copy>
          </Pressable>
        </>
      ) : (
        <NoSamples />
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  edition: { fontSize: 12, color: palette.muted },
  progress: { paddingTop: 10, gap: 12 },
  track: {
    height: 5,
    borderRadius: 3,
    backgroundColor: palette.line,
    overflow: "hidden",
  },
  fill: { height: 5, backgroundColor: palette.green, borderRadius: 3 },
  progressHint: { fontSize: 12, lineHeight: 18, color: palette.muted },
  history: {
    borderWidth: 1,
    borderColor: palette.line,
    padding: 20,
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
});

export default function TodayScreen() {
  const live = useLive();
  return live?.active ? <LiveScreen screen="today" /> : <PreviewTodayScreen />;
}
