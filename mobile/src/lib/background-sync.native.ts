import { Platform } from "react-native";
import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";
import { supabase } from "./supabase";
import { createLiveRepository } from "./live-data";
import { offlineStore } from "./offline-runtime";
import { createBackgroundRegistration } from "./background-controller";
import { synchronize } from "./offline-sync";
import { getCalendars } from "expo-localization";

const TASK = "dailycards-offline-sync-v1";
if (!TaskManager.isTaskDefined(TASK))
  TaskManager.defineTask(TASK, async () => {
    if (!supabase) return BackgroundTask.BackgroundTaskResult.Success;
    let active = true;
    const expiration =
      Platform.OS === "ios"
        ? BackgroundTask.addExpirationListener(() => {
            active = false;
          })
        : null;
    try {
      const { data, error } = await supabase.auth.getSession();
      const session = data.session;
      if (error || !session) return BackgroundTask.BackgroundTaskResult.Failed;
      if ((await offlineStore.lastOwner()) !== session.user.id)
        return BackgroundTask.BackgroundTaskResult.Success;
      const repo = createLiveRepository(
        supabase,
        session.user.id,
        session.access_token,
      );
      const result = await synchronize(
        repo,
        session.user.id,
        offlineStore,
        getCalendars()[0]?.timeZone ?? undefined,
        () => active,
      );
      return result.cached && !result.offline
        ? BackgroundTask.BackgroundTaskResult.Success
        : BackgroundTask.BackgroundTaskResult.Failed;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    } finally {
      expiration?.remove();
    }
  });
export const configureBackgroundSync = createBackgroundRegistration({
  supported: () => TaskManager.isAvailableAsync(),
  registered: () => TaskManager.isTaskRegisteredAsync(TASK),
  allowed: async () =>
    (await BackgroundTask.getStatusAsync()) ===
    BackgroundTask.BackgroundTaskStatus.Available,
  register: () =>
    BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 1440 }),
  unregister: () => BackgroundTask.unregisterTaskAsync(TASK),
});
