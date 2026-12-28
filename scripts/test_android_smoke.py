"""Regression tests for the emulator-only launcher ANR recovery classifier."""
import importlib.util
from pathlib import Path
import unittest
import xml.etree.ElementTree as ET

spec=importlib.util.spec_from_file_location('android_smoke',Path(__file__).with_name('android-smoke.py'))
smoke=importlib.util.module_from_spec(spec)
spec.loader.exec_module(smoke)

def dialog(title, package='android', button_package='android', close_id='android:id/aerr_close'):
    return [
        ET.Element('node',{'package':package,'resource-id':'android:id/alertTitle','text':title}),
        ET.Element('node',{'package':button_package,'resource-id':close_id,'class':'android.widget.Button','text':'Close app','enabled':'true','clickable':'true','bounds':'[71,1141][1009,1273]'}),
    ]

class LauncherAnrTest(unittest.TestCase):
    def test_exact_launcher_dialog(self):
        nodes=dialog("Pixel Launcher isn't responding")
        self.assertIs(smoke.launcher_anr_close(nodes),nodes[1])

    def test_chronos_anr_never_dismissed(self):
        self.assertIsNone(smoke.launcher_anr_close(dialog("Chronos isn't responding")))

    def test_other_apps_or_crashes_never_dismissed(self):
        for title in ["Settings isn't responding","Pixel Launcher keeps stopping","Chronos keeps stopping"]:
            self.assertIsNone(smoke.launcher_anr_close(dialog(title)))

    def test_spoofed_or_unrelated_button_never_dismissed(self):
        self.assertIsNone(smoke.launcher_anr_close(dialog("Pixel Launcher isn't responding",package='com.chronos.timetracker')))
        self.assertIsNone(smoke.launcher_anr_close(dialog("Pixel Launcher isn't responding",button_package='com.chronos.timetracker')))
        self.assertIsNone(smoke.launcher_anr_close(dialog("Pixel Launcher isn't responding",close_id='android:id/button1')))

class ActivityTargetTest(unittest.TestCase):
    def setUp(self):
        self.viewport=ET.Element('node',{'class':'android.widget.ScrollView','scrollable':'true','bounds':'[0,315][1080,2074]'})

    def test_ignores_activity_behind_bottom_nav(self):
        hidden=ET.Element('node',{'text':'Coding','bounds':'[140,2130][480,2170]'})
        self.assertIsNone(smoke.visible_activity([self.viewport,hidden],'Coding'))

    def test_exact_visible_title(self):
        subcategory=ET.Element('node',{'text':'Productive · Coding','bounds':'[140,1500][480,1550]'})
        title=ET.Element('node',{'text':'Coding','bounds':'[140,1600][480,1660]'})
        self.assertIs(smoke.visible_activity([self.viewport,subcategory,title],'Coding'),title)

    def test_visible_activity_near_bottom_after_restart(self):
        # Bounds captured from the failing emulator screenshot and XML.
        title=ET.Element('node',{'text':'Coding','bounds':'[217,1873][928,1926]'})
        self.assertIs(smoke.visible_activity([self.viewport,title],'Coding'),title)

    def test_rejects_inverted_offscreen_bounds(self):
        title=ET.Element('node',{'text':'Coding','bounds':'[217,2130][928,2074]'})
        self.assertIsNone(smoke.visible_activity([self.viewport,title],'Coding'))

if __name__=='__main__':
    unittest.main()
