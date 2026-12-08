import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type TextProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useLive } from "@/lib/live";
import { usePreview } from "@/lib/preview";

export const palette = {
  paper: "#F7F6F0",
  ink: "#1C3933",
  muted: "#727D74",
  green: "#2D5C4B",
  line: "#DEE2D7",
  lime: "#D8ED9B",
  white: "#FFFFFF",
  orange: "#C56D43",
};

export function Copy({ style, ...props }: TextProps) {
  return <Text {...props} style={[ui.copy, style]} />;
}

export function Brand({ prominent = false }: { prominent?: boolean }) {
  const { t } = useTranslation();
  return (
    <View style={[ui.brand, prominent && { gap: 16 }]}>
      <View style={[ui.logo, prominent && { width: 52, height: 56 }]}>
        <View
          style={[
            ui.logoBack,
            prominent && {
              width: 36,
              height: 46,
              borderRadius: 10,
              left: 2,
              top: 2,
            },
          ]}
        />
        <View
          style={[
            ui.logoFront,
            prominent && {
              width: 36,
              height: 46,
              borderRadius: 10,
              left: 14,
              top: 8,
            },
          ]}
        />
      </View>
      <Copy
        style={[ui.brandText, prominent && { fontSize: 28, lineHeight: 36 }]}
      >
        {t("app.name")}
      </Copy>
    </View>
  );
}

export function Button({
  label,
  secondary,
  style,
  ...props
}: PressableProps & { label: string; secondary?: boolean }) {
  return (
    <Pressable
      {...props}
      accessibilityRole="button"
      style={(state) => [
        ui.button,
        secondary && ui.secondary,
        props.disabled && { opacity: 0.4 },
        state.pressed && { opacity: 0.75 },
        typeof style === "function" ? style(state) : style,
      ]}
    >
      <Copy style={[ui.buttonText, secondary && { color: palette.ink }]}>
        {label}
      </Copy>
    </Pressable>
  );
}

export function Page({
  children,
  footer,
  scrollKey,
  fill = false,
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
  scrollKey?: string;
  fill?: boolean;
}) {
  const { t } = useTranslation();
  const { storageError } = usePreview();
  const live = useLive();
  return (
    <SafeAreaView
      edges={
        footer ? ["top", "left", "right", "bottom"] : ["top", "left", "right"]
      }
      style={ui.safe}
    >
      <ScrollView
        key={scrollKey}
        contentContainerStyle={[ui.page, fill && { flexGrow: 1 }]}
        keyboardShouldPersistTaps="handled"
      >
        {live?.replay && (
          <Button
            secondary
            label={t("live.exitReplay")}
            onPress={() => live.setReplay(false)}
          />
        )}
        {storageError && (
          <Copy accessibilityRole="alert" style={ui.notice}>
            {t("preview.storageError")}
          </Copy>
        )}
        {children}
      </ScrollView>
      {footer && (
        <View style={{ borderTopWidth: 1, borderTopColor: palette.line }}>
          <View
            style={{
              width: "100%",
              maxWidth: 620,
              alignSelf: "center",
              paddingHorizontal: 24,
              paddingVertical: 14,
              gap: 10,
            }}
          >
            {footer}
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

export function Loading() {
  const { t } = useTranslation();
  return (
    <View style={ui.loading}>
      <ActivityIndicator color={palette.green} />
      <Copy>{t("preview.loading")}</Copy>
    </View>
  );
}

export const ui = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.paper },
  page: {
    width: "100%",
    maxWidth: 620,
    alignSelf: "center",
    padding: 24,
    paddingBottom: 36,
    gap: 24,
  },
  copy: { color: palette.ink, fontSize: 16, lineHeight: 24 },
  brand: { flexDirection: "row", gap: 10, alignItems: "center" },
  brandText: { fontWeight: "700", fontSize: 19, letterSpacing: -0.6 },
  logo: { width: 26, height: 28 },
  logoBack: {
    width: 18,
    height: 23,
    borderRadius: 5,
    backgroundColor: palette.green,
    position: "absolute",
    left: 1,
    top: 1,
    transform: [{ rotate: "-13deg" }],
  },
  logoFront: {
    width: 18,
    height: 23,
    borderRadius: 5,
    backgroundColor: palette.lime,
    position: "absolute",
    left: 7,
    top: 4,
    borderWidth: 1,
    borderColor: palette.paper,
    transform: [{ rotate: "9deg" }],
  },
  eyebrow: {
    fontSize: 11,
    lineHeight: 18,
    fontWeight: "700",
    letterSpacing: 2,
    color: palette.green,
    textTransform: "uppercase",
  },
  title: {
    fontSize: 40,
    lineHeight: 45,
    fontWeight: "600",
    letterSpacing: -1.7,
  },
  subtitle: { fontSize: 16, lineHeight: 25, color: palette.muted },
  heading: {
    fontSize: 23,
    lineHeight: 30,
    fontWeight: "600",
    letterSpacing: -0.6,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  section: { gap: 10 },
  button: {
    backgroundColor: palette.green,
    minHeight: 54,
    paddingHorizontal: 22,
    paddingVertical: 15,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    color: palette.white,
    fontSize: 15,
    fontWeight: "600",
    textAlign: "center",
  },
  secondary: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: palette.line,
  },
  link: { fontSize: 14, color: palette.green, fontWeight: "600" },
  footer: {
    fontSize: 12,
    lineHeight: 18,
    color: palette.muted,
    textAlign: "center",
    marginTop: 10,
  },
  notice: { fontSize: 13, lineHeight: 20, color: palette.orange },
  loading: {
    flex: 1,
    backgroundColor: palette.paper,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  empty: { padding: 26, gap: 14, backgroundColor: "#EBEEE4", borderRadius: 24 },
});
