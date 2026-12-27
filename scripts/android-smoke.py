#!/usr/bin/env python3
"""Smoke test a clean Chronos install using an actual running Android emulator."""
import os, re, subprocess, time, xml.etree.ElementTree as ET
from pathlib import Path
PKG='com.chronos.timetracker'
ART=Path('android-smoke-artifacts')
ART.mkdir(exist_ok=True)
def adb(*args, check=True):
    return subprocess.run(['adb', *args], check=check, stdout=subprocess.PIPE, stderr=subprocess.STDOUT).stdout.decode('utf-8','replace')
def snapshot():
    adb('shell','uiautomator','dump','/sdcard/chronos-ui.xml')
    raw=adb('shell','cat','/sdcard/chronos-ui.xml')
    (ART/'latest.xml').write_text(raw)
    return list(ET.fromstring(raw).iter('node'))
def wait_node(label=None, klass=None, timeout=60, exact=False):
    end=time.monotonic()+timeout
    while time.monotonic()<end:
        try:
            for n in snapshot():
                texts=[n.get('text',''),n.get('content-desc','')]
                if (label is None or any(t == label or (not exact and label in t) for t in texts)) and (klass is None or n.get('class')==klass):
                    return n
        except (subprocess.CalledProcessError, ET.ParseError):
            pass
        time.sleep(1)
    raise AssertionError(f'UI element not found: {label or klass}')
def tap(label=None, klass=None, exact=False):
    n=wait_node(label,klass,exact=exact)
    x1,y1,x2,y2=map(int,re.findall(r'\d+',n.get('bounds','')))
    adb('shell','input','tap',str((x1+x2)//2),str((y1+y2)//2))
    time.sleep(.5)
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
def main():
    adb('logcat','-c')
    adb('shell','wm','size','1080x2340')
    adb('shell','wm','density','440')
    start()
    check('Total time logged')
    check('No activities logged')
    shot('01-empty-dashboard')
    link('log?mode=text&widget=1')
    check('Describe your activities')
    tap(klass='android.widget.EditText')
    adb('shell','input','text','1%shour%scoding%sand%s30%sminutes%scooking')
    adb('shell','input','keyevent','4')
    tap('Add activities')
    check('Coding')
    check('Cooking')
    check('1h 30m')
    shot('02-logged-dashboard')
    tap('Timeline')
    check('Without start time')
    check('24-hour timeline')
    shot('03-timeline')
    tap('Activities')
    tap('Coding')
    check('Edit activity')
    shot('04-edit')
    # Unassigned activity stays duration-only until explicitly placed.
    tap('Place on timeline',klass='android.widget.Switch',exact=True)
    check('Start time')
    check('End time')
    check('Start time hour 09')
    check('End time hour 10')
    shot('04b-edit-wheels')
    tap('Save changes')
    check('Coding')
    # Verify SQLite data after stopping the process and relaunching.
    adb('shell','am','force-stop',PKG)
    start()
    check('Coding')
    check('Cooking')
    check('1h 30m')
    shot('05-persisted-dashboard')
    tap('Coding')
    check('Start time hour 09')
    check('End time hour 10')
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
    check('Coding')
    check('1h 30m')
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
    check('Start time minute 00')
    shot('10-manual-time-wheels')
    print('PASS: Manual time-wheel screen, SQLite restart persistence, 24-hour timeline, reports, calendar, widget text deep link',flush=True)
if __name__=='__main__':
    try:
        main()
    except Exception:
        try: shot('failure')
        except Exception: pass
        raise
    finally:
        (ART/'logcat.txt').write_text(adb('logcat','-d','-t','2500',check=False))
