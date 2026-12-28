package expo.modules.chronosapplock

import android.accessibilityservice.AccessibilityService
import android.os.Handler
import android.os.Looper
import android.view.accessibility.AccessibilityEvent
import android.widget.Toast

class AppLockService:AccessibilityService() {
  private val handler=Handler(Looper.getMainLooper())
  private var foreground:String?=null
  private val tick=object:Runnable {
    override fun run(){ enforce(); handler.postDelayed(this,2000) }
  }
  override fun onServiceConnected(){ super.onServiceConnected(); handler.removeCallbacks(tick); handler.post(tick) }
  override fun onAccessibilityEvent(event:AccessibilityEvent?) {
    if(event?.eventType!=AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED)return
    foreground=event.packageName?.toString()
    enforce()
  }
  private fun enforce(){
    val pkg=foreground ?: return
    if(runCatching { AppLockPolicy.blocked(this,pkg) && SafeApps.blockable(this,pkg) }.getOrDefault(false)){
      if(performGlobalAction(GLOBAL_ACTION_HOME)){
        foreground=null
        Toast.makeText(this,"App locked by Chronos",Toast.LENGTH_SHORT).show()
      }
    }
  }
  override fun onInterrupt(){foreground=null}
  override fun onDestroy(){handler.removeCallbacks(tick);foreground=null;super.onDestroy()}
}
