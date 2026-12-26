package __PACKAGE__

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.RemoteViews

class ChronosWidgetProvider : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        for (id in ids) {
            val views = RemoteViews(context.packageName, R.layout.chronos_widget)
            views.setOnClickPendingIntent(R.id.chronos_record, logIntent(context, id, "voice"))
            views.setOnClickPendingIntent(R.id.chronos_manual, logIntent(context, id, "text"))
            manager.updateAppWidget(id, views)
        }
    }

    private fun logIntent(context: Context, id: Int, mode: String): PendingIntent {
        val uri = Uri.parse("chronos://log?mode=$mode&widget=1")
        val intent = Intent(Intent.ACTION_VIEW, uri, context, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        return PendingIntent.getActivity(
            context, id * 2 + if (mode == "voice") 0 else 1, intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }
}
