package co.mosaiclabs.dailycards.widget

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import java.time.Instant
import java.time.ZoneId

class WidgetPolicyTest {
  private val zone = ZoneId.of("America/Sao_Paulo")
  private val now = Instant.parse("2026-12-04T12:00:00Z")
  private fun data(): JSONObject = JSONObject().put("version",1).put("generatedAt",now.toString())
    .put("validUntil","2026-12-18T03:00:00Z").put("premiumUntil","2026-12-06T03:00:00Z")
    .put("firstDay","2026-12-02").put("lastDay","2026-12-17")
    .put("cards",JSONArray().put(card("2026-12-04","Hoje")).put(card("2026-12-05","Amanhã")))
  private fun card(day:String,text:String) = JSONObject().put("id","00000000-0000-4000-8000-000000000020")
    .put("day",day).put("type","term").put("text",text)
  private fun state(json:JSONObject=data(), time:Instant=now, timezone:ZoneId=zone) = WidgetPolicy.resolve(json.toString(),time,timezone)
  @Test fun choosesLocalDayAndNextMidnight() {
    val result=state();assertEquals("ready",result.mode);assertEquals("Hoje",result.card?.text)
    assertEquals(Instant.parse("2026-12-05T03:00:00Z"),result.nextUpdate)
    assertEquals("Amanhã",state(time=Instant.parse("2026-12-05T03:00:00Z")).card?.text)
  }
  @Test fun expiredOrMissingPremiumNeverShowsCard() {
    assertEquals("locked",state(data().put("premiumUntil",JSONObject.NULL)).mode)
    val expired=state(time=Instant.parse("2026-12-06T03:00:00Z"));assertEquals("locked",expired.mode);assertNull(expired.card)
  }
  @Test fun sessionAndCacheExpireWithoutNetwork() {
    assertEquals("signed_out",WidgetPolicy.resolve(null,now,zone).mode)
    assertEquals("expired",state(time=Instant.parse("2026-12-18T03:00:00Z")).mode)
    assertEquals("expired",state(time=now.minusSeconds(601)).mode)
  }
  @Test fun timezoneChangeSelectsLocalDate() {
    val result=state(time=Instant.parse("2026-12-04T16:00:00Z"),timezone=ZoneId.of("Asia/Tokyo"))
    assertEquals("Amanhã",result.card?.text)
  }
  @Test fun invalidPayloadAndDuplicateDaysAreRejected() {
    assertEquals("expired",WidgetPolicy.resolve("{",now,zone).mode)
    assertEquals("expired",state(data().put("version",2)).mode)
    assertEquals("expired",state(data().put("cards",JSONArray().put(card("2026-12-04","A")).put(card("2026-12-04","B")))).mode)
    assertEquals("expired",state(data().put("cards",JSONArray().put(card("2027-01-01","A")))).mode)
    assertEquals("expired",state(data().put("premiumUntil","2027-01-01T00:00:00Z")).mode)
  }
  @Test fun emptyDayDoesNotRepeatYesterdayOrRevealTomorrow() {
    val result=state(data().put("cards",JSONArray().put(card("2026-12-05","Amanhã"))))
    assertEquals("empty",result.mode);assertNull(result.card)
  }
  @Test fun dstSchedulesTheActualNextLocalMidnight() {
    val json=data().put("generatedAt","2026-03-08T05:00:00Z").put("validUntil","2026-03-22T04:00:00Z")
      .put("premiumUntil","2026-03-22T04:00:00Z").put("firstDay","2026-03-06").put("lastDay","2026-03-21").put("cards",JSONArray())
    val result=state(json,Instant.parse("2026-03-08T05:00:00Z"),ZoneId.of("America/New_York"))
    assertEquals(Instant.parse("2026-03-09T04:00:00Z"),result.nextUpdate)
  }
  @Test fun sourceLengthUsesUnicodeCharacters() {
    assertEquals("ready",state(data().put("cards",JSONArray().put(card("2026-12-04","🦷".repeat(100))))).mode)
    assertEquals("expired",state(data().put("cards",JSONArray().put(card("2026-12-04","x".repeat(101))))).mode)
  }
}
