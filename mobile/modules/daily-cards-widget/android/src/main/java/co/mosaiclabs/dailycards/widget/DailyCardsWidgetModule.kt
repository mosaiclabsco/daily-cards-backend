package co.mosaiclabs.dailycards.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Intent
import android.os.Build
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.time.Instant
import java.time.ZoneId

class DailyCardsWidgetModule : Module() {
  private fun context() = requireNotNull(appContext.reactContext) { "widget_context_unavailable" }
  override fun definition() = ModuleDefinition {
    Name("DailyCardsWidget")
    AsyncFunction("activate") Coroutine { binding: String ->
      val context = context()
      val success = WidgetStore.activate(context, binding)
      WidgetUpdater.refresh(context)
      check(success) { "widget_storage_failed" }
    }
    AsyncFunction("write") Coroutine { binding: String, json: String ->
      val context = context()
      val success = WidgetStore.write(context, binding, json)
      if (success) WidgetUpdater.refresh(context)
      success
    }
    AsyncFunction("clear") Coroutine { binding: String ->
      val context = context()
      WidgetStore.clear(context, binding)
      WidgetUpdater.refresh(context)
    }
    AsyncFunction("getStatus") {
      val context = context()
      val manager = AppWidgetManager.getInstance(context)
      val state = WidgetPolicy.resolve(WidgetStore.read(context), Instant.now(), ZoneId.systemDefault())
      mapOf("installed" to manager.getAppWidgetIds(ComponentName(context, DailyCardsWidgetReceiver::class.java)).size, "pinSupported" to (Build.VERSION.SDK_INT >= 26 && manager.isRequestPinAppWidgetSupported), "state" to state.mode)
    }
    AsyncFunction("requestPin") {
      val context = context()
      val manager = AppWidgetManager.getInstance(context)
      val state = WidgetPolicy.resolve(WidgetStore.read(context), Instant.now(), ZoneId.systemDefault())
      if (Build.VERSION.SDK_INT < 26 || !manager.isRequestPinAppWidgetSupported || state.mode !in setOf("ready", "empty")) false
      else {
        val callback = PendingIntent.getBroadcast(context, 8148, Intent(context, DailyCardsClockReceiver::class.java).setAction("co.mosaiclabs.dailycards.WIDGET_PINNED"), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        manager.requestPinAppWidget(ComponentName(context, DailyCardsWidgetReceiver::class.java), null, callback)
      }
    }
  }
}
