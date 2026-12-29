# Changelog

This records notable Chronos application changes from repository history. Code is the source of truth; a listed feature does not imply verified hardware behavior. No application version bump is required for documentation-only changes.

## v1.0.14 — Play internal testing preparation (unreleased)

- Added a separate, affirmative App Lock accessibility disclosure before opening Android Settings. Declining leaves accessibility access disabled; no screen contents are collected. Chronos is not designated as a disability accessibility tool.
- Play App Signing, upload key and internal track still require the developer account and review.

## v1.0.13

- Added Activity Mapper in the sidebar: create, edit, delete local activity mappings with category and custom subcategory. Suggestions from existing logs and remembered categories. Mapping takes priority on all auto-categorization paths; mapped simple statements work offline, mixed statements send unmatched items to Groq, complex language still uses Groq for extraction. Existing activities are not retroactively changed.

- Added sidebar App Lock with Habit Lock (miss any daily habit, restrict selected apps the next day) and Focus Schedule (weekday and overnight windows). Independent rules, configurable start/duration, eligible installed-app picker and explicit Android accessibility opt-in.
- Native local rules and daily habit evidence persist across app closure; active rule editing is disabled. No pause or early unlock in Chronos; system access remains revocable and essential packages stay available. Device-clock changes, force-stop and permission revocation are outside this basic lock’s control.
- Added regression tests for daily habit evidence, next-day and overnight windows. Native build and device checks pending.

## v1.0.12

- Replaced the Log Time page's iOS-only keyboard avoidance and delayed scroll workaround with Expo-compatible native Keyboard Controller keyboard-aware scrolling.
- Voice transcript is editable even while empty; scrolling tracks the focused caret in Voice, Text and Manual modes. Transcript text remains intact when switching tabs; horizontal swipe handling is disabled while an input is focused.
- Added Android emulator regression checks for the actual soft keyboard and editable transcript visibility. Physical-device confirmation remains pending.

## v1.0.11 — cbbec84

- Home now stays on the selected day; Day/Week/Month tabs remain in Reports.
- The date strip can swipe between weeks while respecting the 90-day history.
- Pomodoro ring consumes the right side first.
- Splash branding fades over 1 second, followed by a 350 ms app reveal, with no scaling animation.
- Habit editor includes a plus button to add an unlogged custom activity; new activities can be reused from saved habits.
- Added unit regression coverage for date boundaries, ring direction and custom habit activities; expanded emulator tests.
- Local: 52 unit tests passed, TypeScript and Android JS export passed. See [TASKS.md](TASKS.md) for device/build verification.

## v1.0.10 — a0c807e

- Live Log added to sidebar and Log Time entry; persistent elapsed time, Stop & Log, category resolution, cross-midnight splitting and duplicate-safe save.
- Optional native Android ongoing notification with chronometer and stop deep link.
- Splash uses consistent larger icon sizing and fade-only animation.
- 48 unit tests passed; ARM64 APK build succeeded. Emulator smoke failed at Live Log; see [TASKS.md](TASKS.md).

## v1.0.9 — 134c239

- Automated daily habits with activity-based completion rules and Home overview.
- Sidebar navigation and configurable focus/break Pomodoro timer with persisted deadline.

## v1.0.8 — 4c9854a / 0974b83

- Lowercase chronos. splash wordmark, keyboard-safe entry and animated swipe tabs.
- AM/PM and missing start-time inference; activity subcategory percentages in reports and optional Home view.

## Earlier MVP development

- Initial Expo/React Native time tracker with local SQLite, category totals, history, voice and manual entry, 24-hour timeline and Android widget.
- Safe category deletion/reassignment and on-device English speech model guidance.
- Direct Groq API with user-supplied, securely stored personal key; natural-language voice/text and exact time-wheel input.
- Edit wheels, tap-to-record, Atlas/clock branding, chronological logging; preserve prior transcript during clarification, swipe content tabs and tap empty timeline slots.
- Small-overlap resolution for new activities and native Android release/emulator workflows.

Refer to [Git history](https://github.com/UditTarini/Chronos/commits/main/) for precise implementation commits and [Actions](https://github.com/UditTarini/Chronos/actions) for build status.
