import "@/lib/i18n";

import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Tabs } from "expo-router/js-tabs";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";

import { Copy, Loading, palette } from "@/components/daily-ui";
import { BackgroundSyncObserver } from "@/components/background-sync-observer";
import { ReminderObserver } from "@/components/reminder-observer";
import { LiveProvider, useLive } from "@/lib/live";
import { AccountProvider, useAccount } from "@/lib/account";
import { PreviewProvider, usePreview } from "@/lib/preview";

void SplashScreen.preventAutoHideAsync().catch(() => {});

function Navigation() {
  const { t } = useTranslation();
  const { ready: previewReady, area } = usePreview();
  const { ready: accountReady } = useAccount();
  const live = useLive();
  const ready = previewReady && accountReady;
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return <Loading />;
  return (
    <>
      <StatusBar style="dark" />
      <ReminderObserver />
      <BackgroundSyncObserver />
      <Tabs
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: palette.paper },
          tabBarActiveTintColor: palette.green,
          tabBarInactiveTintColor: palette.muted,
          tabBarStyle: {
            backgroundColor: palette.paper,
            borderTopColor: palette.line,
            display: area || live?.active ? "flex" : "none",
          },
          tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
        }}
      >
        <Tabs.Screen
          name="account"
          options={{ href: null, tabBarStyle: { display: "none" } }}
        />
        <Tabs.Screen
          name="index"
          options={{
            title: t("navigation.today"),
            tabBarIcon: ({ color }) => (
              <Copy style={{ color, fontSize: 24 }}>◉</Copy>
            ),
          }}
        />
        <Tabs.Screen
          name="explore"
          options={{
            title: t("navigation.history"),
            tabBarIcon: ({ color }) => (
              <Copy style={{ color, fontSize: 24 }}>▤</Copy>
            ),
          }}
        />
        <Tabs.Screen
          name="favorites"
          options={{
            title: t("navigation.favorites"),
            tabBarIcon: ({ color }) => (
              <Copy style={{ color, fontSize: 24 }}>☆</Copy>
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: t("navigation.profile"),
            tabBarIcon: ({ color }) => (
              <Copy style={{ color, fontSize: 24 }}>◎</Copy>
            ),
          }}
        />
      </Tabs>
    </>
  );
}

export default function RootLayout() {
  return (
    <PreviewProvider>
      <AccountProvider>
        <LiveProvider>
          <Navigation />
        </LiveProvider>
      </AccountProvider>
    </PreviewProvider>
  );
}
