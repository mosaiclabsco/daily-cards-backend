import { requireOptionalNativeModule } from "expo-modules-core";
import { createWidgetController, type WidgetNative } from "./widget-model";
export const widgetBridge = createWidgetController(
  requireOptionalNativeModule<WidgetNative>("DailyCardsWidget"),
);
