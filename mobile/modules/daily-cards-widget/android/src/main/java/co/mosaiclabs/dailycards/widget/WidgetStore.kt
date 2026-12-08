package co.mosaiclabs.dailycards.widget

import android.content.Context

object WidgetStore {
  private var initialized = false
  private var binding: String? = null
  private var payload: String? = null
  private fun preferences(context: Context) = context.getSharedPreferences("dailycards_widget_v1", Context.MODE_PRIVATE)
  private fun load(context: Context) {
    if (initialized) return
    val preferences = preferences(context)
    binding = preferences.getString("binding", null)
    payload = preferences.getString("payload", null)
    initialized = true
  }
  @Synchronized fun read(context: Context): String? { load(context); return payload }
  @Synchronized fun activate(context: Context, next: String): Boolean {
    require(next.length in 1..100)
    initialized = true
    binding = next
    payload = null
    return preferences(context).edit().putString("binding", next).remove("payload").commit()
  }
  @Synchronized fun write(context: Context, expected: String, raw: String): Boolean {
    load(context)
    if (binding != expected) return false
    require(raw.length <= 16000)
    payload = raw
    return preferences(context).edit().putString("payload", raw).commit()
  }
  @Synchronized fun clear(context: Context, expected: String): Boolean {
    load(context)
    if (binding != expected) return false
    payload = null
    return preferences(context).edit().remove("payload").commit()
  }
}
