import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { Button, Copy, palette, ui } from "@/components/daily-ui";
import { usePreview } from "@/lib/preview";
import {
  correctionError,
  MAX_CORRECTION_SOURCE,
  MAX_CORRECTION_TEXT,
  reportCategories,
  type CorrectionError,
  type CorrectionInput,
} from "@/lib/preview-model";

export function CorrectionForm({
  cardId,
  title,
  submit,
  onClose,
  onSaved,
}: {
  cardId: string;
  title?: string;
  submit?: (input: CorrectionInput) => Promise<boolean>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const { reportDrafts, saveCorrection } = usePreview();
  const pending = useRef(false);
  const [draft, setDraft] = useState<CorrectionInput>(
    () =>
      (!submit && reportDrafts[cardId]) || {
        category: null,
        text: "",
        source: "",
      },
  );
  const [error, setError] = useState<CorrectionError | "storage" | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    if (pending.current) return;
    const validation = correctionError(draft);
    setError(validation);
    if (validation) return;
    pending.current = true;
    setSaving(true);
    let saved = false;
    try {
      saved = await (submit ? submit(draft) : saveCorrection(cardId, draft));
    } catch {}
    pending.current = false;
    setSaving(false);
    if (saved) onSaved();
    else setError("storage");
  }

  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => {
        if (!saving) onClose();
      }}
    >
      <SafeAreaProvider>
        <SafeAreaView style={styles.safe}>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={
              Platform.OS === "ios"
                ? "padding"
                : Platform.OS === "android"
                  ? "height"
                  : undefined
            }
          >
            <View style={styles.body} accessibilityViewIsModal>
              <View style={styles.header}>
                <Copy accessibilityRole="header" style={ui.heading}>
                  {t("card.suggestFix")}
                </Copy>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("feedback.close")}
                  disabled={saving}
                  hitSlop={8}
                  onPress={onClose}
                  style={styles.close}
                >
                  <Copy style={styles.closeText}>×</Copy>
                </Pressable>
              </View>
              <ScrollView
                contentContainerStyle={styles.form}
                keyboardShouldPersistTaps="handled"
              >
                <Copy style={styles.cardTitle}>
                  {title ?? t(`samples.${cardId}.title`)}
                </Copy>
                <View style={ui.section}>
                  <Copy style={styles.label}>{t("feedback.category")}</Copy>
                  {reportCategories.map((category) => (
                    <Pressable
                      key={category}
                      accessibilityRole="radio"
                      accessibilityState={{
                        checked: draft.category === category,
                        disabled: saving,
                      }}
                      disabled={saving}
                      onPress={() => {
                        setDraft((previous) => ({ ...previous, category }));
                        setError(null);
                      }}
                      style={[
                        styles.category,
                        draft.category === category && styles.selected,
                      ]}
                    >
                      <Copy style={{ flex: 1, fontSize: 14 }}>
                        {t(`report.categories.${category}`)}
                      </Copy>
                      <Copy style={{ color: palette.green }}>
                        {draft.category === category ? "●" : "○"}
                      </Copy>
                    </Pressable>
                  ))}
                </View>
                <View style={ui.section}>
                  <Copy style={styles.label}>{t("feedback.details")}</Copy>
                  <TextInput
                    multiline
                    value={draft.text}
                    editable={!saving}
                    maxLength={MAX_CORRECTION_TEXT}
                    accessibilityLabel={t("feedback.details")}
                    placeholder={t("feedback.detailsPlaceholder")}
                    placeholderTextColor={palette.muted}
                    style={[styles.input, styles.textArea]}
                    onChangeText={(text) => {
                      setDraft((previous) => ({ ...previous, text }));
                      setError(null);
                    }}
                  />
                  <Copy style={styles.counter}>
                    {draft.text.length}/{MAX_CORRECTION_TEXT}
                  </Copy>
                </View>
                <View style={ui.section}>
                  <Copy style={styles.label}>{t("feedback.source")}</Copy>
                  <TextInput
                    value={draft.source}
                    editable={!saving}
                    maxLength={MAX_CORRECTION_SOURCE}
                    accessibilityLabel={t("feedback.source")}
                    placeholder={t("feedback.sourcePlaceholder")}
                    autoCorrect={false}
                    autoCapitalize="none"
                    placeholderTextColor={palette.muted}
                    style={styles.input}
                    onChangeText={(source) => {
                      setDraft((previous) => ({ ...previous, source }));
                      setError(null);
                    }}
                  />
                </View>
              </ScrollView>
              <View style={styles.footer}>
                {error && (
                  <Copy accessibilityRole="alert" style={ui.notice}>
                    {t(
                      submit && error === "storage"
                        ? "live.reportError"
                        : `feedback.errors.${error}`,
                    )}
                  </Copy>
                )}
                <Button
                  label={t(
                    saving
                      ? "feedback.saving"
                      : submit
                        ? "live.sendReport"
                        : "feedback.saveDraft",
                  )}
                  disabled={saving}
                  onPress={() => {
                    void save();
                  }}
                />
              </View>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.paper },
  flex: { flex: 1 },
  body: {
    flex: 1,
    width: "100%",
    maxWidth: 620,
    alignSelf: "center",
    paddingHorizontal: 24,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingTop: 12,
    paddingBottom: 8,
  },
  close: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  closeText: { fontSize: 30, lineHeight: 36, color: palette.muted },
  form: { gap: 24, paddingBottom: 28 },
  cardTitle: {
    fontSize: 14,
    lineHeight: 22,
    color: palette.muted,
    marginBottom: 4,
  },
  label: { fontSize: 14, lineHeight: 22, fontWeight: "600" },
  category: {
    minHeight: 48,
    padding: 14,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  selected: { borderColor: palette.green, backgroundColor: "#E9EFD9" },
  input: {
    minHeight: 50,
    padding: 14,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: 14,
    color: palette.ink,
    fontSize: 15,
    lineHeight: 23,
  },
  textArea: { minHeight: 126, textAlignVertical: "top" },
  counter: {
    color: palette.muted,
    fontSize: 11,
    lineHeight: 17,
    textAlign: "right",
  },
  footer: {
    gap: 10,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: palette.line,
  },
});
