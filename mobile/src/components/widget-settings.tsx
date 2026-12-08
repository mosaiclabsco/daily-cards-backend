import { useEffect, useState } from "react";
import { AppState, Platform, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Button, Copy, ui } from "./daily-ui";
import { widgetBridge } from "@/lib/widget-bridge";
import type { WidgetStatus } from "@/lib/widget-model";
export function WidgetSettings() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<WidgetStatus | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [requested, setRequested] = useState(false);
  useEffect(() => {
    if (Platform.OS !== "android" || !widgetBridge.available) return;
    let active = true;
    const inspect = () => {
      void widgetBridge
        .status()
        .then((value) => {
          if (active) {
            setStatus(value);
            setError(false);
          }
        })
        .catch(() => {
          if (active) setError(true);
        });
    };
    inspect();
    const unsubscribe = widgetBridge.subscribe(inspect);
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") inspect();
    });
    return () => {
      active = false;
      unsubscribe();
      listener.remove();
    };
  }, []);
  if (Platform.OS !== "android") return null;
  async function pin() {
    if (busy) return;
    setBusy(true);
    setError(false);
    setRequested(false);
    try {
      const accepted = await widgetBridge.pin();
      setRequested(accepted);
      setError(!accepted);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={ui.section}>
      <Copy style={ui.heading}>{t("widgetSettings.title")}</Copy>
      {!widgetBridge.available ? (
        <Copy style={ui.subtitle}>{t("widgetSettings.installedApp")}</Copy>
      ) : (
        <>
          {status && (
            <Copy style={ui.subtitle}>
              {t(`widgetSettings.states.${status.state}`)}
              {status.installed > 0 ? `\n${t("widgetSettings.active")}` : ""}
            </Copy>
          )}
          {status &&
            ["ready", "empty"].includes(status.state) &&
            (status.pinSupported ? (
              <Button
                secondary
                disabled={busy}
                label={t(busy ? "account.wait" : "widgetSettings.add")}
                onPress={() => void pin()}
              />
            ) : (
              <Copy>{t("widgetSettings.manual")}</Copy>
            ))}
          {requested && (
            <Copy accessibilityRole="status" style={ui.link}>
              {t("widgetSettings.confirm")}
            </Copy>
          )}
          {error && (
            <Copy accessibilityRole="alert" style={ui.notice}>
              {t("widgetSettings.error")}
            </Copy>
          )}
        </>
      )}
    </View>
  );
}
