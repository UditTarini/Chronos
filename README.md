# Chronos

An Android-first, voice-oriented personal time tracker. React Native, TypeScript, Expo SDK 58, SQLite. Crimson dark theme, no account or application server.

## Collaborate on Chronos

New human or AI contributors should read [AGENTS.md](AGENTS.md), [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md), [FEATURES.md](FEATURES.md), [TASKS.md](TASKS.md) and [CHANGELOG.md](CHANGELOG.md). Use separate branches and pull requests; GitHub is the shared source of truth.

## Features

- Daily Home with swipeable date strip, calendar, Activities and 24-hour Timeline tabs; day/week/month in Reports.
- Direct Groq cloud extraction from English speech transcripts and text; Qwen3.8 27B with GPT-OSS 20B as fallback. No backend or on-device LLM.
- Without a configured Groq key, basic offline duration parsing and deterministic category hints are available. Unclear categories are confirmed with the user; explicit choices are remembered.
- Voice and free-text entry. Speech uses Android's installed **on-device speech recognizer** only; if unsupported or the English model is missing, manual input remains available.
- Editable activities and optional start/end time wheels. Manual entries default to the latest positioned activity’s end on the selected day. Duration-only logs infer a start from the previous activity or current local clock when reasonable, otherwise remain unassigned. New small overlaps (up to 15 minutes) may be adjusted; placed rows fit one day, and total durations cannot exceed 24 hours per day.
- Local SQLite storage, custom categories, category/subcategory percentages, day/week/month reports.
- Automatic daily habits with custom tracked activities; persistent focus/break Pomodoro and Live Log activity timer with optional Android notification.
- Rolling 90-day retention (including today); cleanup at application launch/resume and scheduled via Android's background task scheduler. The OS decides background execution times; this is not a guaranteed exact-midnight deletion.
- Android 4x2 home-screen widget with Record voice and Enter manually actions. These launch the relevant entry screen; voice mode stays idle until the user taps the central microphone button.
- Android backup is disabled in the manifest. The database is app-private, not SQLCipher encrypted. Activity records are stored locally. Groq receives activity descriptions, date, category labels/IDs and timing context when a key is configured; audio is not uploaded.

## Configure Groq (personal use)

1. Create or copy your own API key at https://console.groq.com/keys.
2. Open Chronos → Settings → Groq AI. Paste your key, tap Save API key, then Test connection.
3. Voice and text entries now use Groq directly over HTTPS. A specific category can be selected in Manual mode without a cloud call. No backend or server deployment is needed.

The key is encrypted using Expo SecureStore (Android Keystore), not embedded in the app or saved in SQLite. Replace or remove it in Settings. Cloud requests require internet. The connection test sends a synthetic coding example, not your activity history. Groq processing is subject to its terms; the app does not control provider-side retention. Production/public distribution should use a secured backend or another managed credential architecture.

## Run on Android

Install Node.js 24+, JDK, Android Studio/SDK and configure Android device USB debugging.

```sh
npm ci
npm test
npm run typecheck
npx expo prebuild --platform android
npx expo run:android --device
```

Expo Go is not sufficient for the custom speech module and native home-screen widget; build the actual application. Add the Chronos Quick Log widget from your Android launcher after installing the build.

## Standalone APK (no Metro server required after installation)

For the owner-approved personal-use release, the [GitHub Actions APK workflow](https://github.com/UditTarini/Chronos/actions/workflows/android-phone-apk.yml) on build/android-apk creates the signed ARM64 installation artifact. Download the artifact from a successful workflow run; test the APK before calling it a finished release.

The preview profile is configured to produce an APK through Expo EAS Build:

```sh
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview
```

This requires your own Expo account and build access, and is optional; the installed app has no runtime dependency on EAS. Alternatively set up Android signing locally and build a release APK from the prebuilt Android project.

## Structure

- `src/app` — Expo Router pages and modal entry/edit forms
- `src/components` — shared mobile UI, timeline and reporting
- `src/core` — database, duration parser, classifier, time calculations, retention
- `plugins/withChronosWidget.js` — Expo config plugin installing Kotlin widget provider and Android resources
- `modules/chronos-live-notification` — local Expo Android module for Live Log notifications
- `tests` — unit tests for core activity, habit, timer, inference, and navigation behavior

Native Android code is generated by Expo prebuild. Keep the widget source in `plugins/widget` and rerun prebuild when changing it. Fresh installs begin with empty activity history; sample prototype data is not inserted.

## Verification

Run `npm test` and `npm run typecheck` before building. Physical-device checks still needed: speech recognition permissions and English offline language support, persistence across app relaunch, launcher widget size and links, background-task behavior, and release APK installation. This project is an MVP, not a Play Store release.

### App Lock (Android)

From the sidebar choose App Lock → Habit Lock or Focus Schedule. Select apps, set times and save; explicitly enable Chronos App Lock in Android accessibility settings. Habit Lock starts the next day after any missed logged daily habit; Focus Schedule can repeat on selected weekdays and cross midnight. Rules are local and there is no in-app pause. Accessibility can be revoked, the device clock changed, and the app force-stopped; this is basic self-control, not a hard OS lockdown. Android native build and hardware verification are required.

### Activity Mapper

In the sidebar, add or edit a mapping for an activity name, category and subcategory. Existing logs and remembered classifications appear as suggestions. Explicit local mappings persist until deleted and take precedence for auto-categorization, including Manual and Live Log. Simple mapped voice/text entries require no LLM call; complex language can still require extraction. Mappings apply to future logs rather than rewriting history.
