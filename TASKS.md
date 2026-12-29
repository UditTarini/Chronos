# Chronos — active tasks and verification

Baseline: v1.0.13. This is a living handoff, not a promise that all work below is approved.

## In progress / check current CI

- [ ] **Activity Mapper (agent/activity-mapper, stacked on App Lock):** verify device creation/edit/delete, persistence and exact report subcategory. Verify local-only mapped extraction, mixed known/unknown entries, category deletion and manual override. Existing logs unchanged; maps persist until removed. Unit and SQLite tests cover these rules.


- [ ] **Emulator run 52372574465:** native x86_64 APK compiled and installed; screenshot shows Chronos Home behind a system Pixel Launcher ANR dialog. Added bounded recovery for that exact launcher dialog only, with captured evidence; all Chronos errors still fail CI. Re-run pending.

- [ ] **App Lock (agent/app-lock):** verify new Android APK on emulator and physical phone. Opt in to accessibility, choose a synthetic target app, test Home redirection and active-window edit rejection, missed-habit next-day and overnight schedules, service restart and permission revocation. Confirm Settings, launcher, phone, keyboard and Chronos remain accessible. No hard OS lock.

- [ ] **Keyboard regression (v1.0.12):** verify the Android phone APK and emulator with a real soft keyboard. In Voice, type in the empty transcript, edit existing text and answer a clarification without the caret hiding behind the IME. Test Text and Manual tabs too. Native Keyboard Controller now replaces the prior workaround.

- [ ] **Release QA:** inspect the [v1.0.11 ARM64 APK build](https://github.com/UditTarini/Chronos/actions/runs/52162666010) and [emulator smoke test](https://github.com/UditTarini/Chronos/actions/runs/52162665955). The ARM64 build and source checks succeeded. The emulator run failed finding the Start time hour 09 wheel after reopening an activity; that unrelated device regression is not resolved.
- [ ] **Prior regression:** the v1.0.10 Android smoke run ([logs/run](https://github.com/UditTarini/Chronos/actions/runs/52159095982)) failed finding Live Log's "Recording activity" label after Start tracking. v1.0.11 scrolls to the label in the test; the actual device behavior still requires verification. If it fails again, inspect screenshot, UI hierarchy and logcat before changing app logic. Verify no active session is lost or duplicated.
- [ ] **Physical-device smoke:** install the latest APK on the owner's Android phone; verify startup size and slow fade, Home date swipes and report-only period tabs, Pomodoro ring direction, custom habit creation and reuse.
- [ ] **Voice/device checks:** permission prompts, English model download/availability, longer free-form recording, transcript append on clarification, keyboard visibility, manual fallback when on-device recognition is unavailable.
- [ ] **Live Log lifecycle:** start, background, lock screen, resume, process restart; verify elapsed time, notification permission denied/granted, Stop & Log deep link, save exactly once, conflict handling and midnight splitting. Android may remove notifications after force-stop; timestamps must still survive.
- [ ] **Data safety:** test an APK upgrade on an existing database, category reassignment, rolling retention and OS-scheduled cleanup. Use synthetic test data, never real user history in CI.

## Completed baseline

- [x] v1.0.11: Home daily-only, weekly date strip swipes, reversed Pomodoro ring, slow splash fade, custom habit activity plus button.
- [x] v1.0.10: timestamp-backed Live Log, atomic finalization, Android notification module and fixed-size splash.
- [x] v1.0.9: automated habits, sidebar and persistent Pomodoro.
- [x] v1.0.11 local verification: 52/52 unit tests, TypeScript, Android JS export; changed-file ESLint also passed using available development tooling. Native emulator execution was unavailable locally (Android SDK/JDK not installed).

## Future discussion — not scheduled

- [ ] Public release: review secured cloud AI architecture, login, consent, storage/retention, optional sync, quotas and cost per user.
- [ ] Play Store release readiness, production signing, accessibility and device compatibility.
- [ ] Additional productivity features only after owner approval.

## Collaboration protocol

1. Create or claim a GitHub Issue for the work; record acceptance criteria and proposed files. No open issues existed at the initial handoff.
2. Update this list to show task ID, assignee/agent, branch and state when starting work. Do not claim success before verification.
3. Branch from current `main`; keep work small, avoid unrelated refactors, and coordinate before touching shared core files.
4. Open a pull request, include tests, screenshots/logs as applicable and known limitations. Do not overwrite another agent's branch.
5. After an approved merge, update [FEATURES.md](FEATURES.md), [CHANGELOG.md](CHANGELOG.md), [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) as applicable. Build the installable APK only when a release is requested.

Suggested task status: **Proposed → Ready → In progress → Review → Verified / Blocked**. In case of disagreement, ask the product owner instead of changing requirements.
