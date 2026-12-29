#!/usr/bin/env python3
"""Smoke test a clean Chronos install using an actual running Android emulator."""
import os, re, subprocess, time, xml.etree.ElementTree as ET
from datetime import date, timedelta
from pathlib import Path
PKG='com.chronos.timetracker'
ART=Path('android-smoke-artifacts')
ART.mkdir(exist_ok=True)
LAUNCHER_ANR_LIMIT=2
launcher_anr_recoveries=0
def adb(*args, check=True):
    return subprocess.run(['adb', *args], check=check, stdout=subprocess.PIPE, stderr=subprocess.STDOUT).stdout.decode('utf-8','replace')
def launcher_anr_close(nodes):
    # Only recover a known Android system dialog for the emulator's launcher.
    # Never dismiss Chronos ANRs, crash dialogs, permission prompts or other apps.
    title=any(n.get('package')=='android' and n.get('resource-id')=='android:id/alertTitle'
              and n.get('text')=="Pixel Launcher isn't responding" for n in nodes)
    if not title:
        return None
    return next((n for n in nodes if n.get('package')=='android'
                 and n.get('resource-id')=='android:id/aerr_close'
                 and n.get('class')=='android.widget.Button' and n.get('text')=='Close app'
                 and n.get('enabled')=='true' and n.get('clickable')=='true'),None)

def snapshot():
    global launcher_anr_recoveries
    adb('shell','uiautomator','dump','/sdcard/chronos-ui.xml')
    raw=adb('shell','cat','/sdcard/chronos-ui.xml')
    (ART/'latest.xml').write_text(raw)
    nodes=list(ET.fromstring(raw).iter('node'))
    close=launcher_anr_close(nodes)
    if close is not None:
        if launcher_anr_recoveries>=LAUNCHER_ANR_LIMIT:
            raise AssertionError('Pixel Launcher repeatedly blocked the emulator test')
        launcher_anr_recoveries+=1
        name=f'launcher-anr-{launcher_anr_recoveries}'
        (ART/(name+'.xml')).write_text(raw)
        shot(name)
        print(f'RECOVERY: Pixel Launcher ANR ({launcher_anr_recoveries}/{LAUNCHER_ANR_LIMIT}); closing only the launcher dialog',flush=True)
        x1,y1,x2,y2=map(int,re.findall(r'\d+',close.get('bounds','')))
        adb('shell','input','tap',str((x1+x2)//2),str((y1+y2)//2))
        time.sleep(2)
        return snapshot()
    return nodes
def node_bounds(node):
    values=list(map(int,re.findall(r'-?\d+',node.get('bounds',''))))
    if len(values)==4 and values[0]<values[2] and values[1]<values[3]:
        return values
    return None

def visible_target(nodes, node):
    # UIAutomator sometimes exposes off-screen descendants with bounds
    # beneath the navigation bar. A tap must hit inside every scroll ancestor.
    bounds=node_bounds(node)
    if bounds is None:
        return False
    x1,y1,x2,y2=bounds
    x,y=(x1+x2)//2,(y1+y2)//2
    parents={child:parent for parent in nodes for child in parent if child.tag=='node'}
    parent=parents.get(node)
    while parent is not None:
        if parent.get('class')=='android.widget.ScrollView' or parent.get('scrollable')=='true':
            viewport=node_bounds(parent)
            if viewport is None:
                return False
            left,top,right,bottom=viewport
            if not (left<=x<right and top<=y<bottom):
                return False
        parent=parents.get(parent)
    return True

def matching_node(nodes, label=None, klass=None, exact=False, visible=False):
    for n in nodes:
        texts=[n.get('text',''),n.get('content-desc','')]
        if (label is None or any(t == label or (not exact and label in t) for t in texts)) and (klass is None or n.get('class')==klass):
            if not visible or visible_target(nodes,n):
                return n
    return None

def wait_node(label=None, klass=None, timeout=60, exact=False, visible=False):
    end=time.monotonic()+timeout
    while time.monotonic()<end:
        try:
            n=matching_node(snapshot(),label,klass,exact,visible)
            if n is not None:
                return n
        except (subprocess.CalledProcessError, ET.ParseError):
            pass
        time.sleep(1)
    raise AssertionError(f'UI element not found: {label or klass}')
def tap(label=None, klass=None, exact=False):
    n=wait_node(label,klass,exact=exact,visible=True)
    x1,y1,x2,y2=node_bounds(n)
    adb('shell','input','tap',str((x1+x2)//2),str((y1+y2)//2))
    time.sleep(.5)
def scroll_to(label, max_swipes=5, klass=None, exact=False):
    def visible():
        return matching_node(snapshot(),label,klass,exact,visible=True) is not None
    if visible(): return
    for start_y,end_y in [('1750','700'),('700','1750')]:
        for _ in range(max_swipes):
            adb('shell','input','swipe','500',start_y,'500',end_y,'370')
            time.sleep(.4)
            if visible(): return
    raise AssertionError(f'Could not scroll to {label}')

def visible_activity(nodes, title):
    # Accessibility can report off-screen children behind the bottom nav.
    # Use the actual dashboard ScrollView bounds instead of fixed coordinates.
    viewports=[node_bounds(n) for n in nodes if n.get('class')=='android.widget.ScrollView'
               and n.get('scrollable')=='true']
    viewports=[b for b in viewports if b]
    if not viewports:
        return None
    left,top,right,bottom=max(viewports,key=lambda b:(b[2]-b[0])*(b[3]-b[1]))
    for node in nodes:
        if node.get('text') != title:
            continue
        bounds=node_bounds(node)
        if bounds:
            x1,y1,x2,y2=bounds
            if left<=x1 and x2<=right and top+8<=y1 and y2<=bottom-8:
                return node
    return None

def open_activity(title):
    for _ in range(6):
        node=visible_activity(snapshot(),title)
        if node is not None:
            x1,y1,x2,y2=map(int,re.findall(r'\d+',node.get('bounds','')))
            adb('shell','input','tap',str((x1+x2)//2),str((y1+y2)//2))
            check('Edit activity')
            return
        adb('shell','input','swipe','500','1750','500','650','450')
        time.sleep(.5)
    raise AssertionError(f'Activity not visible in dashboard content: {title}')

def check_coding_times():
    for label in ('Start time hour 09','Start time minute 00','Start time period AM',
                  'End time hour 10','End time minute 00','End time period AM'):
        assert wait_node(label,exact=True).get('selected')=='true',f'Incorrect selected wheel value: {label}'
        print('PASS: Selected',label,flush=True)

def shot(name):
    with open(ART/(name+'.png'),'wb') as f:
        subprocess.run(['adb','exec-out','screencap','-p'],stdout=f,check=True)
def check(label):
    wait_node(label)
    print('PASS:',label,flush=True)
def start():
    adb('shell','am','start','-W','-n',PKG+'/.MainActivity')
def link(path):
    adb('shell','am','start','-W','-a','android.intent.action.VIEW','-d',f"'chronos://{path}'",'-p',PKG)
def visible_ime_top():
    # Android API 35 exposes the visible IME source rectangle in window insets.
    # Confirm a real keyboard is open; a hardware-keyboard-only test is not valid.
    end=time.monotonic()+15
    while time.monotonic()<end:
        state=adb('shell','dumpsys','window','insets',check=False)
        state+='\n'+adb('shell','dumpsys','window',check=False)
        tops=[]
        for line in state.splitlines():
            if not re.search(r'(?:mType|type)=ime\b',line,re.I) or not re.search(r'(?:mVisible|visible)=true',line,re.I):
                continue
            m=re.search(r'(?:mFrame|frame)=\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]',line,re.I)
            if m:
                left,top,right,bottom=map(int,m.groups())
                if right>left and bottom-top>100 and top>0: tops.append(top)
        if tops: return min(tops)
        time.sleep(.5)
    # Some IMEs expose a keyboard accessibility root but not a window insets dump.
    tops=[]
    for node in snapshot():
        if 'inputmethod' in node.get('package','').lower():
            coords=list(map(int,re.findall(r'\d+',node.get('bounds',''))))
            if len(coords)==4 and coords[1]>0 and coords[3]-coords[1]>100:
                tops.append(coords[1])
    if tops:return min(tops)
    raise AssertionError('Soft keyboard did not expose a visible frame')
def verify_transcript_above_keyboard(expected,label='Activity transcript'):
    top=visible_ime_top()
    field=wait_node(label,klass='android.widget.EditText',exact=True)
    bounds=list(map(int,re.findall(r'\d+',field.get('bounds',''))))
    assert len(bounds)==4 and bounds[1]+44<top, f'{label} is hidden behind keyboard: field={bounds}, IME top={top}'
    assert expected in field.get('text',''),f'Text not preserved in {label}: {field.get("text")}'
def main():
    adb('logcat','-c')
    adb('shell','wm','size','1080x2340')
    adb('shell','wm','density','440')
    start()
    check('Total time logged')
    # Mapper uses real SQLite and no cloud or permission grants.
    link('activity-mapper')
    check('Activity Mapper')
    tap('Add mapping',exact=True)
    tap('Mapping activity',klass='android.widget.EditText',exact=True)
    adb('shell','input','text','Wood%scarving')
    adb('shell','input','keyevent','4')
    tap('Category Personal',exact=True)
    tap('Mapping subcategory',klass='android.widget.EditText',exact=True)
    adb('shell','input','text','Crafts')
    adb('shell','input','keyevent','4')
    scroll_to('Save mapping')
    tap('Save mapping',exact=True)
    check('Edit mapping Wood carving')
    shot('00-activity-mapper')
    tap('Today',exact=True)
    check('Total time logged')
    # App Lock smoke: verify both native-backed modes without granting access.
    link('app-lock')
    check('App Lock')
    check('Habit Lock')
    check('Focus Schedule')
    check('Enable Android access')
    check('Next-day restriction')
    shot('00-app-lock-habit')
    tap('Focus Schedule')
    check('Restriction schedule')
    shot('00-app-lock-schedule')
    tap('Today',exact=True)
    check('Total time logged')
    adb('shell','settings','put','secure','show_ime_with_hard_keyboard','1')
    link('log?mode=voice&widget=1')
    check('Ready to record')
    scroll_to('Activity transcript',klass='android.widget.EditText')
    tap('Activity transcript',klass='android.widget.EditText',exact=True)
    adb('shell','input','text','Keyboard%stest')
    verify_transcript_above_keyboard('Keyboard test')
    shot('00a-voice-transcript-keyboard')
    adb('shell','input','keyevent','4')
    scroll_to('Close')
    tap('Close',exact=True)
    check('Total time logged')
    print('PASS: Voice transcript stays visible while typing with the software keyboard',flush=True)
    assert not any(n.get('text') in ('Day','Week','Month') for n in snapshot()),'Period tabs should appear only in Reports'
    today=date.fromisoformat(adb('shell','date','+%F').strip())
    today_label=today.strftime('%a %b %d %Y')
    previous_label=(today-timedelta(days=7)).strftime('%a %b %d %Y')
    day_cell=wait_node(today_label,exact=True)
    _,top,_,bottom=map(int,re.findall(r'\d+',day_cell.get('bounds','')))
    y=str((top+bottom)//2)
    adb('shell','input','swipe','150',y,'930',y,'400')
    wait_node(previous_label,exact=True)
    assert wait_node(previous_label,exact=True).get('selected')=='true','Previous week date not selected'
    adb('shell','input','swipe','930',y,'150',y,'400')
    assert wait_node(today_label,exact=True).get('selected')=='true','Current date not restored'
    print('PASS: Home has daily view and weekly date-row swipes',flush=True)
    scroll_to('No activities logged')
    check('No activities logged')
    shot('01-empty-dashboard')
    link('log?mode=text&widget=1')
    check('Describe your activities')
    tap(klass='android.widget.EditText')
    adb('shell','input','text','9am%sto%s10am%scoding%sthen%s10am%sto%s10:30am%scooking')
    verify_transcript_above_keyboard('9am to 10am coding','Describe your activities')
    shot('01b-text-entry-keyboard')
    adb('shell','input','keyevent','4')
    scroll_to('Voice')
    tap('Voice',exact=True)
    scroll_to('Activity transcript',klass='android.widget.EditText')
    tap('Activity transcript',klass='android.widget.EditText',exact=True)
    verify_transcript_above_keyboard('9am to 10am coding')
    shot('01c-existing-transcript-keyboard')
    adb('shell','input','keyevent','4')
    scroll_to('Add activities')
    tap('Add activities')
    scroll_to('1h 30m')
    check('1h 30m')
    scroll_to('Coding')
    check('Coding')
    check('Cooking')
    shot('02-logged-dashboard')
    scroll_to('Timeline')
    tap('Timeline')
    scroll_to('24-hour timeline')
    check('24-hour timeline')
    scroll_to('Coding')
    check('Coding')
    shot('03-timeline')
    scroll_to('Activities')
    tap('Activities')
    open_activity('Coding')
    shot('04-edit')
    # Explicit activity times are already assigned to the timeline.
    check('Start time')
    check('End time')
    check_coding_times()
    shot('04b-edit-wheels')
    scroll_to('Save changes')
    tap('Save changes')
    scroll_to('Coding')
    check('Coding')
    # Verify SQLite data after stopping the process and relaunching.
    adb('shell','am','force-stop',PKG)
    start()
    scroll_to('1h 30m')
    check('1h 30m')
    scroll_to('Coding')
    check('Coding')
    check('Cooking')
    shot('05-persisted-dashboard')
    open_activity('Coding')
    check_coding_times()
    shot('05b-persisted-start-time')
    adb('shell','input','keyevent','4')
    link('reports')
    check('Time reports')
    shot('06-weekly-report')
    tap('Month')
    check('Weekly activity')
    shot('07-monthly-report')
    link('calendar')
    check('Your history')
    shot('08-calendar')
    # Ensure Android registered the native launcher widget provider.
    widgets=adb('shell','dumpsys','appwidget')
    assert 'ChronosWidgetProvider' in widgets,'Chronos widget provider is not listed'
    print('PASS: Android launcher widget provider registered',flush=True)
    # Delete a default category with existing activities, move them to Personal,
    # and verify both the activities and the deletion persist after a restart.
    link('settings')
    check('Categories')
    tap('Delete Productive', exact=True)
    check('1 logged activity uses this category')
    tap('Move activities to Personal', exact=True)
    tap('Delete category', exact=True)
    tap('DELETE', klass='android.widget.Button', exact=True)
    wait_node('Add category', exact=True)
    adb('shell','am','force-stop',PKG)
    start()
    scroll_to('1h 30m')
    check('1h 30m')
    scroll_to('Coding')
    check('Coding')
    link('settings')
    check('Categories')
    assert not any(n.get('text')=='Productive' or n.get('content-desc')=='Delete Productive' for n in snapshot()),'Deleted category returned'
    shot('09-category-deletion')
    print('PASS: Category deletion and activity preservation after restart',flush=True)

    # Enter a synthetic key (never a real credential) and verify native
    # secure storage persistence; do not make a live Groq call in CI.
    def scroll_to_groq(label='Save API key'):
        for _ in range(5):
            if any(label in (n.get('text'),n.get('content-desc')) for n in snapshot()):
                return
            adb('shell','input','swipe','500','1900','500','620','370')
            time.sleep(.5)
        raise AssertionError('Groq AI settings not visible')
    scroll_to_groq()
    check('Not configured')
    tap('Groq API key',klass='android.widget.EditText',exact=True)
    adb('shell','input','text','gsk_smoke_test_not_real')
    adb('shell','input','keyevent','4')
    tap('Save API key',exact=True)
    check('Key saved')
    adb('shell','am','force-stop',PKG)
    start()
    link('settings')
    scroll_to_groq()
    check('Key saved')
    shot('09b-groq-key-configured')
    scroll_to_groq('Remove API key')
    tap('Remove API key',exact=True)
    tap('REMOVE',klass='android.widget.Button',exact=True)
    check('Not configured')
    print('PASS: secure Groq key save, persistence, and removal',flush=True)

    link('log?mode=voice&widget=1')
    check('Ready to record')
    check('Start recording')
    time.sleep(2)
    check('Ready to record')
    shot('09c-voice-idle')
    adb('shell','input','keyevent','4')
    link('log?mode=manual&widget=1')
    check('Start time')
    check('End time')
    check('Duration')
    check('Activity')
    check('Auto categorize')
    check('Start time hour 10')
    check('Start time minute 30')
    shot('10-manual-time-wheels')
    print('PASS: Manual time-wheel screen, SQLite restart persistence, 24-hour timeline, reports, calendar, widget text deep link',flush=True)
    adb('shell','input','keyevent','4')
    link('habits')
    check('Daily completion')
    tap('New habit',exact=True)
    check('Create habit')
    tap('Habit name',klass='android.widget.EditText',exact=True)
    adb('shell','input','text','Code%sdaily')
    adb('shell','input','keyevent','4')
    scroll_to('Coding')
    tap('Coding',exact=True)
    scroll_to('Create habit',klass='android.widget.Button')
    # The title and button share a label; choose the button with accessibility role.
    tap('Create habit',klass='android.widget.Button',exact=True)
    check('Code daily')
    check('1 / 1')
    shot('11-habits-completed')
    print('PASS: Habit auto-completion from existing activity',flush=True)
    tap('New habit',exact=True)
    tap('Habit name',klass='android.widget.EditText',exact=True)
    adb('shell','input','text','Practice%sguitar')
    adb('shell','input','keyevent','4')
    tap('Add new activity',exact=True)
    tap('New activity name',klass='android.widget.EditText',exact=True)
    adb('shell','input','text','Guitar%spractice')
    adb('shell','input','keyevent','4')
    tap('Add activity',exact=True)
    assert wait_node('Guitar practice',exact=True).get('selected')=='true','New activity is not selected'
    scroll_to('Create habit',klass='android.widget.Button')
    tap('Create habit',klass='android.widget.Button',exact=True)
    scroll_to('Practice guitar')
    check('Practice guitar')
    print('PASS: New custom habit activity without a previous log',flush=True)
    tap('Open sidebar menu',exact=True)
    tap('Pomodoro',exact=True)
    check('20:00')
    tap('Start',exact=True)
    check('Pause')
    tap('Pause',exact=True)
    check('Resume')
    tap('Break',exact=True)
    check('05:00')
    shot('12-pomodoro-break')
    print('PASS: Pomodoro focus, pause and break tabs',flush=True)
    # Fresh emulator-only data avoids an overlap with the earlier fixed-time fixtures.
    adb('shell','pm','clear',PKG)
    adb('shell','pm','grant',PKG,'android.permission.POST_NOTIFICATIONS')
    start()
    check('Total time logged')
    link('live-log')
    check('Track an activity as it happens.')
    tap('Activity name',klass='android.widget.EditText',exact=True)
    adb('shell','input','text','Cooking')
    adb('shell','input','keyevent','4')
    tap('Personal',exact=True)
    scroll_to('Start tracking',exact=True)
    shot('12b-live-log-ready')
    (ART/'12b-live-log-ready.xml').write_text((ART/'latest.xml').read_text())
    tap('Start tracking',exact=True)
    scroll_to('Recording activity')
    check('Recording activity')
    def elapsed_seconds():
        for n in snapshot():
            m=re.fullmatch(r'(\d+):(\d{2}):(\d{2})',n.get('text',''))
            if m:
                h,minute,sec=map(int,m.groups())
                return h*3600+minute*60+sec
        raise AssertionError('Live Log elapsed time not visible')
    before=elapsed_seconds()
    adb('shell','input','keyevent','3')
    time.sleep(3)
    adb('shell','am','force-stop',PKG)
    link('live-log')
    check('Recording activity')
    assert elapsed_seconds()>=before+3,'Live Log forgot elapsed time in background'
    shot('13-live-log-restored')
    scroll_to('Stop & Log')
    tap('Stop & Log',exact=True)
    scroll_to('Activity logged')
    check('Activity logged')
    check('Cooking')
    shot('14-live-log-saved')
    print('PASS: Live Log persists background elapsed time and saves the activity after restart',flush=True)
if __name__=='__main__':
    try:
        main()
    except Exception:
        try: shot('failure')
        except Exception: pass
        raise
    finally:
        (ART/'logcat.txt').write_text(adb('logcat','-d','-b','all',check=False))
