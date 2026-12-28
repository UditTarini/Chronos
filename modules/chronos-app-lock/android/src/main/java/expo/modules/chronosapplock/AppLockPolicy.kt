package expo.modules.chronosapplock

import android.content.Context
import org.json.JSONObject
import org.json.JSONArray
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale

internal object AppLockPolicy {
  private fun prefs(c: Context) = c.getSharedPreferences("chronos_app_lock", Context.MODE_PRIVATE)
  private fun read(c: Context, key: String) = JSONObject(prefs(c).getString(key, "{}") ?: "{}")
  private fun date(cal: Calendar) = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply { timeZone = cal.timeZone }.format(cal.time)
  private fun minute(cal: Calendar) = cal.get(Calendar.HOUR_OF_DAY)*60+cal.get(Calendar.MINUTE)
  private fun weekday(cal: Calendar) = (cal.get(Calendar.DAY_OF_WEEK)+5)%7
  private fun yesterday(cal: Calendar) = (cal.clone() as Calendar).apply { add(Calendar.DATE,-1) }
  private fun JSONArray?.strings(): Set<String> = if (this == null) emptySet() else (0 until length()).map { optString(it) }.toSet()
  private fun JSONArray?.numbers(): Set<Int> = if (this == null) emptySet() else (0 until length()).map { optInt(it,-1) }.toSet()

  @Synchronized fun sync(c:Context, day:String, scheduled:Int, missed:Int) {
    require(day == date(Calendar.getInstance()) && scheduled>=0 && missed in 0..scheduled)
    val evidence = read(c,"evidence")
    val existing = evidence.optString("latest")
    if (existing.isNotEmpty() && day < existing) return
    val previous = evidence.optJSONObject(existing)
    val next = JSONObject().put("latest",day)
    if (existing != day && previous != null) next.put(existing,previous)
    else {
      val iter=evidence.keys()
      while(iter.hasNext()){ val k=iter.next(); if(k!="latest" && k!=day) next.put(k,evidence.get(k)) }
    }
    next.put(day,JSONObject().put("scheduled",scheduled).put("missed",missed))
    check(prefs(c).edit().putString("evidence",next.toString()).commit())
  }
  private fun missed(c:Context, prior:String):Boolean {
    val evidence=read(c,"evidence")
    evidence.optJSONObject(prior)?.let { return it.optInt("missed")>0 }
    val latest=evidence.keys().asSequence().filter { it!="latest" && it<prior }.maxOrNull() ?: ""
    // If the app was not opened all day, no new logs were saved.
    return latest.isNotEmpty() && latest < prior && (evidence.optJSONObject(latest)?.optInt("scheduled") ?: 0)>0
  }
  private fun active(c:Context, config:JSONObject, mode:String, now:Calendar):Boolean {
    val r=config.optJSONObject(mode) ?: return false
    val start=r.optInt("startMinute",-1)
    val current=minute(now)
    if(mode=="habit"){
      val prior=date(yesterday(now))
      return prior>=r.optString("enabledFrom","9999") && current>=start &&
        current<start+r.optInt("durationMinutes",0) && missed(c,prior)
    }
    val end=r.optInt("endMinute",-1)
    val days=r.optJSONArray("days").numbers()
    return if(start<end) weekday(now) in days && current>=start && current<end
      else start>end && ((weekday(now) in days && current>=start) ||
        (weekday(yesterday(now)) in days && current<end))
  }
  @Synchronized fun state(c:Context):JSONObject {
    val config=read(c,"config")
    val now=Calendar.getInstance()
    return JSONObject().put("config",config).put("habitActive",active(c,config,"habit",now))
      .put("scheduleActive",active(c,config,"schedule",now))
  }
  @Synchronized fun save(c:Context, mode:String, json:String) {
    require(mode=="habit" || mode=="schedule")
    val now=Calendar.getInstance()
    val config=read(c,"config")
    check(!active(c,config,mode,now)) {"An active lock cannot be changed until it ends."}
    val r=JSONObject(json)
    val apps=r.optJSONArray("apps").strings()
    require(apps.isNotEmpty() && apps.all { SafeApps.blockable(c,it) }) {"Choose at least one eligible app."}
    val start=r.optInt("startMinute",-1)
    require(start in 0..1439)
    if (mode=="habit") {
      val duration=r.optInt("durationMinutes",0)
      require(duration in 1..(1440-start)) {"The lock must end by midnight."}
      r.put("enabledFrom",config.optJSONObject("habit")?.optString("enabledFrom")?.takeIf { it.isNotEmpty() } ?: date(now))
    } else {
      val end=r.optInt("endMinute",-1)
      val days=r.optJSONArray("days").numbers()
      require(end in 0..1439 && start!=end && days.isNotEmpty() && days.all { it in 0..6 })
    }
    config.put(mode,r)
    check(prefs(c).edit().putString("config",config.toString()).commit())
  }
  @Synchronized fun blocked(c:Context,pkg:String):Boolean {
    val config=read(c,"config")
    val now=Calendar.getInstance()
    return listOf("habit","schedule").any { mode ->
      pkg in config.optJSONObject(mode)?.optJSONArray("apps").strings() && active(c,config,mode,now)
    }
  }
}
