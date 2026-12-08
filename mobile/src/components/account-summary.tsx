import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { router } from "expo-router";
import { View } from "react-native";
import { Button, Copy, ui } from "./daily-ui";
import { useAccount, accountActions, backendUrl } from "@/lib/account";
import { supabase } from "@/lib/supabase";
import { accountIssue, type AccountIssue } from "@/lib/account-model";
import { useLive } from "@/lib/live";
import { deleteAccount } from "@/lib/account-deletion";

export function AccountSummary() {
  const { t } = useTranslation();
  const { session, ready, offlineUserId } = useAccount();
  const connected = !!session || !!offlineUserId;
  const live = useLive();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [error, setError] = useState<AccountIssue | null>(null);
  const pending = useRef(false);
  async function run(operation: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(null);
    try {
      await operation();
      setConfirm(false);
    } catch (error) {
      setError(accountIssue(error));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <View style={ui.section}>
      <Copy style={ui.heading}>{t("account.title")}</Copy>
      {deleted ? (
        <Copy accessibilityRole="alert">{t("account.deleted")}</Copy>
      ) : connected ? (
        <Copy>{session?.user.email ?? t("offline.account")}</Copy>
      ) : null}
      {!connected || deleted ? (
        <Button
          secondary
          label={t("account.open")}
          disabled={!ready || busy}
          onPress={() => router.push("/account")}
        />
      ) : (
        <>
          <Button
            secondary
            label={t("account.manage")}
            disabled={busy}
            onPress={() => router.push("/account")}
          />
          <Button
            secondary
            label={t("account.signOut")}
            disabled={busy}
            onPress={() => run(() => accountActions.signOut())}
          />
          {backendUrl && session && !live?.offline && (
            <Button
              secondary
              label={t("account.delete")}
              disabled={busy}
              onPress={() => setConfirm(true)}
            />
          )}
          {confirm && (
            <View style={ui.empty}>
              <Copy>{t("account.deleteBody")}</Copy>
              <Button
                label={t(busy ? "account.wait" : "account.deleteConfirm")}
                disabled={busy}
                onPress={() =>
                  run(async () => {
                    const result = await deleteAccount(supabase, backendUrl);
                    await live?.clearAnswers();
                    setDeleted(true);
                    if (result.needsLocalSignOut) setError("session");
                  })
                }
              />
              <Button
                secondary
                label={t("account.cancel")}
                disabled={busy}
                onPress={() => setConfirm(false)}
              />
            </View>
          )}
        </>
      )}
      {error && (
        <Copy accessibilityRole="alert" style={ui.notice}>
          {t(`account.errors.${error}`)}
        </Copy>
      )}
    </View>
  );
}
