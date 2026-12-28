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

if __name__=='__main__':
    unittest.main()
