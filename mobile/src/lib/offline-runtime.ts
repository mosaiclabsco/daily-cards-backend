import AsyncStorage from "@react-native-async-storage/async-storage";
import { widgetBridge } from "./widget-bridge";
import { createOfflineStore } from "./offline-cache";
const project = process.env.EXPO_PUBLIC_SUPABASE_URL;
export const offlineStore = createOfflineStore(
  AsyncStorage,
  `dailycards:${project ? new URL(project).host : "unconfigured"}`,
  (event) => widgetBridge.update(event),
);
