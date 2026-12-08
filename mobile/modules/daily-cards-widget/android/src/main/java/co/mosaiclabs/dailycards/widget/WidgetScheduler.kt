package co.mosaiclabs.dailycards.widget

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import androidx.glance.appwidget.GlanceAppWidgetManager
import androidx.glance.appwidget.updateAll
import androidx.glance.appwidget.state.updateAppWidgetState
import java.time.Instant
import java.time.ZoneId
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

object WidgetScheduler {
  private fun alarm(context: Context) = PendingIntent.getBroadcast(context, 8147, Intent(context, DailyCardsClockReceiver::class.java).setAction("co.mosaiclabs.dailycards.WIDGET_CLOCK"), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  fun cancel(context: Context) { (context.getSystemService(Context.ALARM_SERVICE) as AlarmManager).cancel(alarm(context)) }
  fun schedule(context: Context) {
    val manager = AppWidgetManager.getInstance(context)
    val ids = manager.getAppWidgetIds(ComponentName(context, DailyCardsWidgetReceiver::class.java))
    val state = WidgetPolicy.resolve(WidgetStore.read(context), Instant.now(), ZoneId.systemDefault())
    val next = state.nextUpdate
    if (ids.isEmpty() || next == null) { cancel(context); return }
    val alarms = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.toEpochMilli(), alarm(context))
  }
}
object WidgetUpdater {
  suspend fun refresh(context: Context) {
    try {
      val manager = GlanceAppWidgetManager(context)
      for (id in manager.getGlanceIds(DailyCardsWidget::class.java)) updateAppWidgetState(context, id) { it[RevisionKey] = System.nanoTime() }
      DailyCardsWidget().updateAll(context)
    } finally { WidgetScheduler.schedule(context) }
  }
}
class DailyCardsClockReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val pending = goAsync()
    CoroutineScope(SupervisorJob() + Dispatchers.IO).launch {
      try { runCatching { WidgetUpdater.refresh(context.applicationContext) } }
      finally { pending.finish() }
    }
  }
}
