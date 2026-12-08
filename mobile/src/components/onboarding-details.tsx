import { WidgetSettings } from "./widget-settings";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, StyleSheet, TextInput, View } from "react-native";

import { router } from "expo-router";
import { useAccount } from "@/lib/account";
import { Button, Copy, palette, ui } from "@/components/daily-ui";
import { usePreview } from "@/lib/preview";
import { isTime } from "@/lib/preview-model";

export function AccountPreview() {
  const { t } = useTranslation();
  const { session, ready } = useAccount();
  return (
    <View style={ui.section}>
      {session ? (
        <Copy>{session.user.email}</Copy>
      ) : (
        <Copy style={ui.subtitle}>{t("flow.account.valueBody")}</Copy>
      )}
      <Button
        secondary
        label={t(session ? "account.manage" : "account.open")}
        disabled={!ready}
        onPress={() => router.push("/account")}
      />
    </View>
  );
}

export function ReminderOptions({
  value,
  onChange,
  disabled = false,
  onValidityChange,
}: {
  value: string | null;
  onChange: (value: string | null) => void;
  disabled?: boolean;
  onValidityChange: (valid: boolean) => void;
}) {
  const { t } = useTranslation();
  const [timeText, setTimeText] = useState(value ?? "08:00");
  const enabled = value !== null;
  return (
    <View style={ui.section}>
      {([true, false] as const).map((choice) => (
        <Pressable
          disabled={disabled}
          key={String(choice)}
          accessibilityRole="radio"
          accessibilityState={{ checked: enabled === choice }}
          onPress={() => {
            onValidityChange(true);
            if (choice && !isTime(timeText)) setTimeText("08:00");
            onChange(choice ? (isTime(timeText) ? timeText : "08:00") : null);
          }}
          style={[styles.option, enabled === choice && styles.selected]}
        >
          <Copy style={{ flex: 1, fontWeight: "600" }}>
            {t(choice ? "flow.notification.yes" : "flow.notification.no")}
          </Copy>
          <Copy>{enabled === choice ? "●" : "○"}</Copy>
        </Pressable>
      ))}
      {enabled && (
        <View style={styles.clock}>
          <Copy style={ui.eyebrow}>{t("flow.notification.timeLabel")}</Copy>
          <TextInput
            editable={!disabled}
            value={timeText}
            placeholder="08:00"
            accessibilityLabel={t("flow.notification.timeLabel")}
            maxLength={5}
            autoCorrect={false}
            autoCapitalize="none"
            selectTextOnFocus
            onChangeText={(value) => {
              setTimeText(value);
              onValidityChange(isTime(value));
              if (isTime(value)) onChange(value);
            }}
            style={styles.time}
          />
          {!isTime(timeText) && (
            <Copy accessibilityRole="alert" style={ui.notice}>
              {t("flow.notification.invalidTime")}
            </Copy>
          )}
          <View style={styles.times}>
            {["08:00", "12:00", "18:00"].map((time) => (
              <Pressable
                disabled={disabled}
                key={time}
                accessibilityRole="button"
                accessibilityState={{
                  selected: value === time,
                }}
                onPress={() => {
                  onValidityChange(true);
                  setTimeText(time);
                  onChange(time);
                }}
                style={[styles.timeChip, value === time && styles.selected]}
              >
                <Copy style={{ fontSize: 14 }}>{time}</Copy>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

export function ReminderPreview({
  onValidityChange,
  disabled,
}: {
  onValidityChange: (valid: boolean) => void;
  disabled?: boolean;
}) {
  const { onboarding, updateOnboarding } = usePreview();
  return (
    <ReminderOptions
      value={onboarding.notificationTime}
      disabled={disabled}
      onValidityChange={onValidityChange}
      onChange={(value) => updateOnboarding({ type: "notification", value })}
    />
  );
}

export function WidgetPreview() {
  const { t } = useTranslation();
  const platform =
    Platform.OS === "ios"
      ? "ios"
      : Platform.OS === "android"
        ? "android"
        : "web";
  return (
    <View style={ui.section}>
      <View style={styles.phone}>
        <Copy style={styles.phoneTime}>{t("flow.widget.previewTime")}</Copy>
        <View style={styles.widget}>
          <Copy style={styles.widgetType}>{t("flow.widget.exampleLabel")}</Copy>
          <Copy style={styles.widgetTitle}>{t("flow.widget.exampleText")}</Copy>
          <Copy style={styles.widgetFooter}>{t("app.name")}</Copy>
        </View>
        <View style={styles.homeIndicator} />
      </View>
      <Copy style={ui.heading}>{t(`flow.widget.${platform}Title`)}</Copy>
      {[1, 2, 3].map((number) => (
        <View key={number} style={styles.instruction}>
          <View style={styles.stepNumber}>
            <Copy style={{ color: palette.green, fontWeight: "600" }}>
              {number}
            </Copy>
          </View>
          <Copy style={{ flex: 1, fontSize: 15 }}>
            {t(`flow.widget.${platform}Step${number}`)}
          </Copy>
        </View>
      ))}
      <WidgetSettings />
    </View>
  );
}

const styles = StyleSheet.create({
  method: {
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: 16,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  methodSymbol: {
    fontSize: 22,
    fontWeight: "600",
    width: 24,
    textAlign: "center",
  },
  caption: { color: palette.muted, fontSize: 12, lineHeight: 18 },
  option: {
    padding: 20,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  selected: { borderColor: palette.green, backgroundColor: "#E9EFD9" },
  clock: { paddingVertical: 24, alignItems: "center", gap: 14 },
  time: {
    fontSize: 54,
    fontWeight: "500",
    color: palette.ink,
    padding: 8,
    textAlign: "center",
    borderBottomWidth: 1,
    borderBottomColor: palette.green,
    minWidth: 200,
  },
  times: { flexDirection: "row", gap: 8 },
  timeChip: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: palette.line,
  },
  phone: {
    alignSelf: "center",
    width: "100%",
    maxWidth: 285,
    borderRadius: 32,
    padding: 18,
    paddingTop: 30,
    backgroundColor: "#E4E8DC",
    borderWidth: 5,
    borderColor: palette.ink,
    gap: 24,
  },
  phoneTime: {
    fontSize: 44,
    lineHeight: 52,
    color: palette.ink,
    fontWeight: "300",
    textAlign: "center",
  },
  widget: {
    backgroundColor: palette.ink,
    borderRadius: 20,
    padding: 18,
    gap: 12,
  },
  widgetType: {
    fontSize: 10,
    fontWeight: "600",
    color: palette.lime,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  widgetTitle: { fontSize: 17, lineHeight: 24, color: palette.paper },
  widgetFooter: { fontSize: 10, lineHeight: 16, color: "#B1C4B6" },
  homeIndicator: {
    height: 4,
    width: 70,
    borderRadius: 2,
    backgroundColor: palette.ink,
    alignSelf: "center",
    marginTop: 8,
  },
  instruction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 6,
  },
  stepNumber: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#E9EFD9",
    justifyContent: "center",
    alignItems: "center",
  },
});
