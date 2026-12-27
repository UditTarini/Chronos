package expo.modules.chronoslive

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ChronosLiveNotificationModule : Module() {
  private val channelId = "chronos_live"
  private val notificationId = 4201
  override fun definition() = ModuleDefinition {
    Name("ChronosLiveNotification")
    AsyncFunction("show") { id: String, title: String, startedAt: Double ->
      val context = appContext.reactContext ?: return@AsyncFunction false
      if (Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return@AsyncFunction false
      val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      if (!manager.areNotificationsEnabled()) return@AsyncFunction false
      if (Build.VERSION.SDK_INT >= 26) {
        val channel = NotificationChannel(channelId, "Live Log", NotificationManager.IMPORTANCE_LOW)
        channel.description = "Ongoing activity timer"
        manager.createNotificationChannel(channel)
        if (manager.getNotificationChannel(channelId)?.importance == NotificationManager.IMPORTANCE_NONE) return@AsyncFunction false
      }
      fun action(stop: Boolean): PendingIntent {
        val uri = Uri.parse("chronos://live-log").buildUpon().apply { if (stop) appendQueryParameter("stop", id) }.build()
        val intent = Intent(Intent.ACTION_VIEW, uri).setPackage(context.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        return PendingIntent.getActivity(context, if (stop) 4202 else 4203, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
      }
      val builder = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(context, channelId) else Notification.Builder(context)
      builder.setSmallIcon(android.R.drawable.ic_menu_recent_history)
        .setContentTitle("Live Log · " + title)
        .setContentText("Tracking in progress")
        .setWhen(startedAt.toLong())
        .setShowWhen(true)
        .setUsesChronometer(true)
        .setOngoing(true)
        .setOnlyAlertOnce(true)
        .setVisibility(Notification.VISIBILITY_PRIVATE)
        .setContentIntent(action(false))
        .addAction(Notification.Action.Builder(android.R.drawable.ic_media_pause, "Stop & Log", action(true)).build())
      manager.notify(notificationId, builder.build())
      true
    }
    AsyncFunction("hide") {
      val context = appContext.reactContext
      val manager = context?.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
      manager?.cancel(notificationId)
    }
  }
}
