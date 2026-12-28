package expo.modules.chronosapplock

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import android.view.accessibility.AccessibilityManager
import android.accessibilityservice.AccessibilityServiceInfo

internal object SafeApps {
  private fun launchables(c:Context) = c.packageManager.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER),0)
  private fun protectedPackages(c:Context):Set<String> {
    val result=mutableSetOf(c.packageName,"android","com.android.settings","com.android.systemui","com.android.phone",
      "com.android.server.telecom","com.android.emergency","com.google.android.dialer","com.google.android.apps.messaging",
      "com.android.contacts","com.android.mms","com.android.permissioncontroller","com.google.android.permissioncontroller",
      "com.android.packageinstaller","com.google.android.packageinstaller")
    val pm=c.packageManager
    for(intent in listOf(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME),Intent(Intent.ACTION_DIAL,Uri.parse("tel:")),
      Intent(Intent.ACTION_SENDTO,Uri.parse("smsto:")),Intent(Settings.ACTION_SETTINGS))){
      pm.queryIntentActivities(intent,PackageManager.MATCH_DEFAULT_ONLY).forEach { result.add(it.activityInfo.packageName) }
    }
    val am=c.getSystemService(Context.ACCESSIBILITY_SERVICE) as AccessibilityManager
    am.getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_ALL_MASK).forEach { result.add(it.resolveInfo.serviceInfo.packageName) }
    Settings.Secure.getString(c.contentResolver,Settings.Secure.DEFAULT_INPUT_METHOD)?.substringBefore('/')?.let { result.add(it) }
    return result
  }
  fun blockable(c:Context,pkg:String):Boolean = pkg !in protectedPackages(c) && launchables(c).any { it.activityInfo.packageName==pkg }
  fun apps(c:Context):List<Map<String,String>> {
    val excluded=protectedPackages(c)
    return launchables(c).distinctBy { it.activityInfo.packageName }.filter { it.activityInfo.packageName !in excluded }
      .map { mapOf("packageName" to it.activityInfo.packageName,"label" to it.loadLabel(c.packageManager).toString()) }
      .sortedBy { it["label"]?.lowercase() }
  }
}
