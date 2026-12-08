package co.mosaiclabs.dailycards.widget

import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.temporal.ChronoUnit
import java.util.UUID

data class WidgetCard(val id: String, val day: LocalDate, val type: String, val text: String)
data class WidgetState(val mode: String, val card: WidgetCard? = null, val nextUpdate: Instant? = null)

object WidgetPolicy {
  fun resolve(raw: String?, now: Instant, zone: ZoneId): WidgetState {
    if (raw == null) return WidgetState("signed_out")
    return runCatching {
      require(raw.length <= 16000)
      val json = JSONObject(raw)
      require(json.getInt("version") == 1)
      val generated = Instant.parse(json.getString("generatedAt"))
      val valid = Instant.parse(json.getString("validUntil"))
      val first = LocalDate.parse(json.getString("firstDay"))
      val last = LocalDate.parse(json.getString("lastDay"))
      require(ChronoUnit.DAYS.between(first, last) == 15L)
      require(valid > generated && valid <= generated.plus(15, ChronoUnit.DAYS))
      val premium = if (json.isNull("premiumUntil")) null else Instant.parse(json.getString("premiumUntil"))
      require(premium == null || premium <= valid)
      val list = json.getJSONArray("cards")
      require(list.length() <= 16)
      val cards = (0 until list.length()).map { index ->
        val value = list.getJSONObject(index)
        val id = value.getString("id")
        require(UUID.fromString(id).toString() == id.lowercase())
        val day = LocalDate.parse(value.getString("day"))
        val type = value.getString("type")
        val text = value.getString("text")
        require(day >= first && day <= last)
        require(type in setOf("term", "tip", "question", "trend"))
        require(text.codePointCount(0, text.length) in 1..100)
        WidgetCard(id, day, type, text)
      }
      require(cards.map { it.day }.toSet().size == cards.size)
      val today = now.atZone(zone).toLocalDate()
      if (now.plusSeconds(300) < generated || now >= valid || today < first || today > last) return@runCatching WidgetState("expired")
      val nextMidnight = today.plusDays(1).atStartOfDay(zone).toInstant()
      val next = listOfNotNull(nextMidnight, valid, premium).filter { it > now }.minOrNull()
      if (premium == null || now >= premium) return@runCatching WidgetState("locked", nextUpdate = next)
      val card = cards.firstOrNull { it.day == today }
      WidgetState(if (card == null) "empty" else "ready", card, next)
    }.getOrElse { WidgetState("expired") }
  }
}
