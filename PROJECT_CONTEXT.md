# Chronos — project context

**Source of truth:** [UditTarini/Chronos](https://github.com/UditTarini/Chronos).  
**Baseline:** app v1.0.13, Android version code 14. Check `app.json`, current source, GitHub Actions and [CHANGELOG.md](CHANGELOG.md) for newer changes.

## Product and owner decisions

Chronos is an Android-first, personal time and habit tracker. The goal is to record the user's day naturally, visualize where time went, and make productive habits easier to follow.

- English only; do not require rigid voice/text input formats.
- React Native with Expo, dark near-black/crimson styling, lowercase `chronos.` wordmark and sculptural Atlas-holding-a-clock logo. Do not redesign branding without approval.
- Local-first, single-user app installed on a phone. No login, account database, required laptop/server or cloud activity synchronization for the current MVP.
- Store a rolling 90 days of activity history, including today; automatically delete expired activity data. Keep application preferences and habit definitions as designed.
- No large on-device LLM or bundled AI model. Keep APK size small; use the phone's existing English speech recognizer and a cloud LLM API for extraction.
- Log duration even if precise start/end times cannot be confidently placed. Infer times when reasonable, ask only when genuinely unclear. Save automatically when all required information is valid.
- Productive, Personal and Timepass are initial categories; the user can customize categories. Derive reusable subcategories such as Sleep, Cooking, Studying and Exercise.
- A later public/Play Store version may require accounts, a secured API proxy, optional sync and stronger production privacy controls. These are not implemented or approved as current MVP work.

## Main user flows

1. **Home:** today's activities by default, with the date strip swiping between weeks and calendar date selection. Daily category percentages, optional subcategory breakdown, habit overview, and separate swipeable Activities/Timeline tabs. Newest-created records first. Timeline is a 24-hour calendar-style view; tapping a gap opens a 30-minute manual entry preset.
2. **Log time:** open the voice entry UI, but start recording only when the central microphone is tapped. Stop, re-record without losing earlier transcript, or switch to natural-language text or exact time-wheel manual entry. Widget offers voice and manual routes.
3. **Extraction:** voice transcript or typed English → local time inference → Groq structured activity extraction (when configured) or basic local parser → category resolution and validation → SQLite. Unknown categories can be selected by the user; remembered preferences help later. Start-time guessing uses the selected date, last relevant positioned activity and device-local time. No AI is needed for manually selected category/time. The Log Time form uses native Keyboard Controller to keep the focused text/caret above Android edge-to-edge IME insets.
4. **Manual/edit:** consistent start/end wheels; default manual start from the latest placed activity end. New draft overlaps of at most 15 minutes may be adjusted without modifying existing rows; larger overlaps are rejected. Edit validation rejects overlaps. Do not invent activity time or silently lose an entry.
5. **Reports:** day/week/month views, category percentages and subcategory shares. Do not restore period tabs to Home unless requested.
6. **Habits:** define name, tracked activity, daily completion rule (any occurrence, minimum duration, or start-time window). Completion is derived from actual logs; it is not a fake checkbox entry. Add an unseen activity using the plus button; saving the habit makes its activity reusable in the selector. Habit goals can be edited or removed.
7. **Pomodoro:** sidebar tool with focus (20 min) and break (5 min) tabs, configurable durations, start/pause/resume/reset, persistent deadline and a crimson ring that depletes clockwise from twelve o'clock (right side first).
8. **Live Log:** enter an activity name, optionally choose category, start, leave app, return and Stop & Log. Timestamp-backed elapsed time survives app process restart. An ongoing Android notification, when allowed, displays elapsed time and opens the app to stop/log. AI may categorize the stopped session but must never change its measured time. Keep frozen sessions on save/overlap error; atomic finalization avoids duplicates. Database stores whole minutes; short sessions round to at least a minute, and overnight sessions split across days.
9. **Splash:** fixed large logo and lowercase wordmark; no zoom or bounce. Current implementation fades branding over 1,000 ms and reveals the app over 350 ms. Native Android splash handoff still needs physical-device verification.

10. **App Lock:** sidebar Habit Lock and Focus Schedule. On-device foreground-app package checking via user-enabled AccessibilityService, no content access or app usage uploads. Rules and recent aggregate habit evidence persist in native preferences. Missing any daily habit triggers next-day configurable same-day restriction; schedules can span midnight. No pause inside Chronos, no edits during active windows. Basic service is revocable and relies on local time. Essential system/call/messaging/home/keyboard packages are excluded.

11. **Activity Mapper:** local, persistent user-defined activity → category + subcategory mappings, editable and deletable from sidebar. Explicit maps take priority over cloud classification and are applied to voice/text, Manual and Live Log. Case/common verb inflections match; no broad substring match. If the local parser fully understands a mapped entry, no Groq request is needed; in a simple mixed entry, only unmapped titles are sent to Groq. Complex extraction may still use Groq. Suggestions come from retained logs and remembered category preferences; saving a mapping does not rewrite historical logs.

## Current architecture

| Layer | Implementation |
| --- | --- |
| Platform | Expo SDK 58, React Native 0.88.2, React 19.3, TypeScript, Expo Router |
| UI | `src/app/` screens, `src/components/` shared components; theme tokens in `src/components/ui.tsx`; Keyboard Controller for Log Time keyboard avoidance |
| Local state | `src/core/store.tsx` loads and refreshes persisted data; selected local calendar date |
| Persistence | `src/core/db.ts` (Expo SQLite), `chronos.db`, transactional writes and migrations |
| Speech recognition | `expo-speech-recognition`, Android installed English on-device recognizer; no audio sent to Groq |
| AI | `src/core/extraction.ts`: direct HTTPS to Groq; code-configured primary `qwen/qwen3.8-27b`, fallback `openai/gpt-oss-20b`; validate schema locally |
| Credentials | `src/core/groqKey.ts`: user-provided Groq key from Settings, Expo SecureStore/Android Keystore |
| Native features | `plugins/withChronosWidget.js` + `plugins/widget/`; local Expo module `modules/chronos-live-notification/` |
| Background work | `src/core/background.ts`: Android scheduled retention cleanup; timers use absolute timestamps rather than relying on background JS |
| Tests/build | Node test runner, TypeScript, Expo prebuild/export, GitHub Actions ARM64 phone APK and x86_64 emulator smoke |

The model identifiers above describe current code, not a guarantee that Groq will continue offering those models, prices, or rate limits. Verify current provider availability when changing AI integration.

### Data model

- `activities`: id, title, duration in integer minutes, categoryId, local date (YYYY-MM-DD), nullable startMinute (minutes since midnight), creation timestamp, subcategory.
- `categories`: id, name, color. Never delete in-use categories without migrating their activities to another category.
- `preferences`: normalized activity phrase, category ID, updated date.
- `habits`: id, name, activity, rule, target minutes, time-window bounds, creation date.
- `app_settings`: home subcategory toggle, persisted Pomodoro and Live Log session state.

Normal placed rows fit within a single local calendar day; all rows on a day total at most 1,440 minutes. Keep the local timezone explicit; don't treat a YYYY-MM-DD date string as UTC. On launch/resume and scheduled cleanup, remove old activities/preferences and checkpoint the WAL. Android decides when background cleanup actually runs; exact-time deletion is not guaranteed.

### Source map

| Task | Start here |
| --- | --- |
| Home, report, timeline, percentages | `src/components/Dashboard.tsx`, `src/core/domain.ts`, `src/core/dateStrip.ts`, `src/core/subcategories.ts` |
| Logging, time wheels, edit, overlap | `src/app/log.tsx`, `src/app/edit.tsx`, `src/core/manual.ts`, `src/core/entryUX.ts` |
| Voice, AI, times, categories | `src/components/VoiceRecorder.tsx`, `src/core/speech.ts`, `src/core/parser.ts`, `src/core/extraction.ts`, `src/core/timeInference.ts`, `src/core/classifier.ts` |
| Habit setup and automatic rules | `src/app/(main)/habits.tsx`, `src/core/habits.ts`, `src/components/HabitOverview.tsx` |
| Pomodoro, ring direction | `src/app/(main)/pomodoro.tsx`, `src/core/pomodoro.ts`, `src/components/ProgressRing.tsx`, `src/core/ring.ts` |
| Live Log | `src/app/(main)/live-log.tsx`, `src/core/liveLog.ts`, `src/core/liveNotification.ts`, native notification module |
| Navigation, splash, branding | `src/components/Shell.tsx`, `src/components/StartupSplash.tsx`, `app.json`, `assets/` |
| Settings and category management | `src/app/(main)/settings.tsx`, `src/components/GroqSettings.tsx`, `src/core/categoryStorage.ts` |
| Database, retention, migrations | `src/core/db.ts`, `src/core/store.tsx`, `src/core/background.ts` |
| Native APK and integration tests | `.github/workflows/`, `scripts/android-smoke.py`, `plugins/`, `modules/` |

## Privacy and release constraints

Do not commit API keys, private activity transcripts, database exports, personal identifiers, user files, or signing secrets. Keep secrets in SecureStore or approved secret managers, and use mock API keys in tests. Groq receives descriptions, the selected date, category labels/IDs, and time-inference context for configured requests; no promise is made about provider-side retention. Activity history stays in app-private SQLite (not SQLCipher); Android backup is disabled. Do not label it end-to-end encrypted.

Public distribution would require a separate approved architecture, protected shared credentials, abuse controls, privacy disclosures and production signing. The current release is a personal-use test APK, not an announced Play Store product.

## Continue development

Read [AGENTS.md](AGENTS.md), [FEATURES.md](FEATURES.md), [TASKS.md](TASKS.md), [CHANGELOG.md](CHANGELOG.md) and [README.md](README.md). Work from an up-to-date branch of main; use GitHub Issues and pull requests to coordinate. Use synthetic activities in all examples and tests. Product decisions in this file should change only when explicitly approved; update it when reality changes.
