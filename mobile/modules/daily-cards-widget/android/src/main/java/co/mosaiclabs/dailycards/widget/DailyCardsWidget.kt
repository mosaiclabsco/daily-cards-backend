package co.mosaiclabs.dailycards.widget

import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.LocalContext
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.appwidget.appWidgetBackground
import androidx.glance.currentState
import androidx.glance.appwidget.provideContent
import androidx.glance.background
import androidx.glance.layout.Column
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import java.time.Instant
import java.time.ZoneId

val RevisionKey = longPreferencesKey("dailycards_widget_revision")
class DailyCardsWidget : GlanceAppWidget() {
  override suspend fun provideGlance(context: Context, id: GlanceId) {
    provideContent {
      val preferences = currentState<Preferences>()
      key(preferences[RevisionKey]) {
        val state = WidgetPolicy.resolve(WidgetStore.read(context), Instant.now(), ZoneId.systemDefault())
        WidgetBody(state)
      }
    }
  }
}
@Composable private fun WidgetBody(state: WidgetState) {
  val context = LocalContext.current
  val card = state.card
  val text = card?.text ?: context.getString(when (state.mode) {
    "signed_out" -> R.string.dailycards_widget_signed_out
    "locked" -> R.string.dailycards_widget_locked
    "empty" -> R.string.dailycards_widget_empty
    else -> R.string.dailycards_widget_expired
  })
  val type = context.getString(when (card?.type) {
    "term" -> R.string.dailycards_widget_type_term
    "tip" -> R.string.dailycards_widget_type_tip
    "question" -> R.string.dailycards_widget_type_question
    "trend" -> R.string.dailycards_widget_type_trend
    else -> R.string.dailycards_widget_name
  })
  val uri = if (card == null) Uri.parse("dailycards://") else Uri.Builder().scheme("dailycards").authority("explore").appendPath(card.id).build()
  val launchActivity = context.packageManager.getLaunchIntentForPackage(context.packageName)?.component
  val frame = GlanceModifier.fillMaxSize().appWidgetBackground().background(Color(0xFF1C3933)).padding(18.dp)
  val modifier = if (launchActivity == null) frame else {
    val intent = Intent(Intent.ACTION_VIEW, uri).setComponent(launchActivity)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    frame.clickable(actionStartActivity(intent))
  }
  Column(modifier) {
    Text(type, style = TextStyle(color = ColorProvider(Color(0xFFD8ED9B)), fontSize = 12.sp, fontWeight = FontWeight.Bold), maxLines = 1)
    Spacer(GlanceModifier.height(10.dp))
    Text(text, style = TextStyle(color = ColorProvider(Color(0xFFF7F6F0)), fontSize = 18.sp), maxLines = 4)
    Spacer(GlanceModifier.height(10.dp))
    Text(context.getString(R.string.dailycards_widget_open), style = TextStyle(color = ColorProvider(Color(0xFFD8ED9B)), fontSize = 11.sp), maxLines = 1)
  }
}
class DailyCardsWidgetReceiver : GlanceAppWidgetReceiver() {
  override val glanceAppWidget: GlanceAppWidget = DailyCardsWidget()
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    super.onUpdate(context, manager, ids)
    WidgetScheduler.schedule(context)
  }
  override fun onEnabled(context: Context) { super.onEnabled(context); WidgetScheduler.schedule(context) }
  override fun onDisabled(context: Context) { super.onDisabled(context); WidgetScheduler.cancel(context) }
}
