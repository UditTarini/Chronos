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

class ScrollVisibilityTest(unittest.TestCase):
    def setUp(self):
        self.viewport=ET.Element('node',{'class':'android.widget.ScrollView','scrollable':'true','bounds':'[0,315][1080,2074]'})

    def button(self,bounds):
        return ET.SubElement(self.viewport,'node',{'text':'Start tracking','bounds':bounds})

    def test_hidden_button_rejected_for_tap_and_scroll(self):
        hidden=self.button('[44,2100][1036,2280]')
        nodes=list(self.viewport.iter('node'))
        self.assertIsNone(smoke.matching_node(nodes,'Start tracking',exact=True,visible=True))
        self.assertFalse(smoke.visible_target(nodes,hidden))

    def test_visible_button_accepted(self):
        button=self.button('[44,1900][1036,2014]')
        nodes=list(self.viewport.iter('node'))
        self.assertIs(smoke.matching_node(nodes,'Start tracking',exact=True,visible=True),button)

    def test_nested_scroll_view_clips_targets(self):
        nested=ET.SubElement(self.viewport,'node',{'class':'android.widget.ScrollView','bounds':'[0,400][1080,900]'})
        button=ET.SubElement(nested,'node',{'text':'Start tracking','bounds':'[44,920][1036,1030]'})
        self.assertFalse(smoke.visible_target(list(self.viewport.iter('node')),button))

    def test_nav_button_outside_scroll_is_valid(self):
        nav=ET.Element('node',{'text':'Today','bounds':'[20,2100][200,2280]'})
        self.assertIs(smoke.matching_node([self.viewport,nav],'Today',exact=True,visible=True),nav)

class TimerOcrTest(unittest.TestCase):
    def test_live_timer_requires_running_activity_and_valid_time(self):
        lines=[('Cooking',(0,0,50,40)),('Recording activity',(0,60,200,100)),('00:01:18',(0,100,300,160))]
        self.assertEqual(smoke.live_timer_seconds(lines),78)
        self.assertIsNone(smoke.live_timer_seconds(lines[1:]))
        self.assertIsNone(smoke.live_timer_seconds(lines[:2]+[('00:60:18',(0,100,300,160))]))

    def test_ocr_word_groups_use_screen_coordinates(self):
        tsv='level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext\n'
        tsv+='5\t1\t1\t1\t1\t1\t480\t2000\t80\t40\t95\tStop\n'
        tsv+='5\t1\t1\t1\t1\t2\t570\t2000\t25\t40\t95\t&\n'
        tsv+='5\t1\t1\t1\t1\t3\t610\t2000\t60\t40\t95\tLog\n'
        self.assertEqual(smoke.ocr_phrase(smoke.ocr_lines(tsv),'Stop & Log'),(480,2000,670,2040))
        self.assertIsNone(smoke.ocr_phrase(smoke.ocr_lines(tsv),'Log time'))

if __name__=='__main__':
    unittest.main()
