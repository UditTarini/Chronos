package expo.modules.chronosapplock

import android.accessibilityservice.AccessibilityServiceInfo
import android.content.Context
import android.content.Intent
import android.provider.Settings
import android.view.accessibility.AccessibilityManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ChronosAppLockModule:Module() {
  private fun context() = requireNotNull(appContext.reactContext)
  override fun definition() = ModuleDefinition {
    Name("ChronosAppLock")
    AsyncFunction("state"){
      val c=context()
      val am=c.getSystemService(Context.ACCESSIBILITY_SERVICE) as AccessibilityManager
      val enabled=am.getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_ALL_MASK).any {
        it.resolveInfo.serviceInfo.packageName==c.packageName && it.resolveInfo.serviceInfo.name==AppLockService::class.java.name
      }
      AppLockPolicy.state(c).put("permissionEnabled",enabled).toString()
    }
    AsyncFunction("apps"){ SafeApps.apps(context()) }
    AsyncFunction("saveRule"){ mode:String,json:String -> AppLockPolicy.save(context(),mode,json) }
    AsyncFunction("syncEvidence"){ day:String,scheduled:Int,missed:Int -> AppLockPolicy.sync(context(),day,scheduled,missed) }
    AsyncFunction("openSettings"){ context().startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
  }
}
