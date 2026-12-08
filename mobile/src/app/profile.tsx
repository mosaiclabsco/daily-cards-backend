import { LiveScreen } from "@/components/live-screen";
import { useLive } from "@/lib/live";
import { useTranslation } from "react-i18next";
import { Redirect, router } from "expo-router";
import { View } from "react-native";

import { Button, Copy, Page, palette, ui } from "@/components/daily-ui";
import { ReminderSettings } from "@/components/reminder-settings";
import { AccountSummary } from "@/components/account-summary";
import { areas, usePreview } from "@/lib/preview";

function PreviewProfileScreen() {
  const { t } = useTranslation();
  const { area, relationship, restartOnboarding } = usePreview();
  const profession = areas.find((item) => item.slug === area);
  if (!profession) return <Redirect href="/" />;
  return (
    <Page>
      <View style={ui.section}>
        <Copy style={ui.eyebrow}>{t("profile.eyebrow")}</Copy>
        <Copy accessibilityRole="header" style={ui.title}>
          {t("profile.title")}
        </Copy>
        <Copy style={ui.subtitle}>{t("profile.subtitle")}</Copy>
      </View>
      <View style={ui.empty}>
        <Copy style={ui.eyebrow}>{t("profile.profession")}</Copy>
        <Copy style={ui.heading}>{t(`area.${profession.key}`)}</Copy>
        {profession.layer === "career" && (
          <Copy style={{ color: palette.green }}>
            {t("flow.layers.career")}
          </Copy>
        )}
        <Copy style={ui.eyebrow}>{t("onboarding.relationship.title")}</Copy>
        <Copy>{t(`onboarding.relationship.${relationship}`)}</Copy>
      </View>
      <AccountSummary />
      <ReminderSettings />
      <View style={ui.section}>
        <Copy style={ui.heading}>{t("profile.testing")}</Copy>
        <Copy style={ui.subtitle}>{t("profile.restartBody")}</Copy>
        <Button
          secondary
          label={t("profile.restart")}
          onPress={() => {
            router.replace("/");
            restartOnboarding();
          }}
        />
      </View>
    </Page>
  );
}

export default function ProfileScreen() {
  const live = useLive();
  return live?.active ? (
    <LiveScreen screen="profile" />
  ) : (
    <PreviewProfileScreen />
  );
}
