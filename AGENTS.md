# Chronos — instructions for human and AI collaborators

These repository-specific instructions apply to every coding agent working on Chronos. Preserve the Expo-specific guidance below.

## Start here

1. Read [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) for the product decisions and architecture.
2. Read [FEATURES.md](FEATURES.md), [TASKS.md](TASKS.md), and [CHANGELOG.md](CHANGELOG.md). Check the current main branch, applicable GitHub Issue/PR, app version and Actions status. Do not assume any handoff snapshot is current.
3. Review the applicable code/tests before editing. Product-owner requirements and explicit user instructions take precedence over guesses.

## Collaboration and Git safety

- Fetch the latest main and use a dedicated branch/worktree (example: agent/123-date-strip). Check for existing work on the same issue, especially shared database/AI/UI files. If you lack GitHub permissions, ask the owner rather than attempting to bypass access.
- Keep changes scoped to the requested task; protect uncommitted changes and other agents' work. Never force-push, reset shared branches, or rewrite published history without explicit authorization.
- Use an issue or TASKS entry to claim work and identify your branch. Open a PR with summary, tests, screenshots if relevant, assumptions and known limitations. Merge to main only with the owner's authorization or instructed workflow.
- The build/android-apk branch triggers standalone phone APK and emulator workflows. Advance it from reviewed main when a new app release is requested. Documentation-only changes normally stay on main. Do not change package identity, release signature, workflow signing checks or version code casually.
- Keep agent identity/commit attribution truthful; do not spoof the owner's name. Never share another person's credentials; each collaborator must have their own authorized access.
- GitHub is the cross-agent source of truth. Do not rely on access to another chat, machine, private memory, or AI agent's hidden context.

## Build monitoring and repair (owner preference)

- After initiating any Chronos GitHub Actions build, actively monitor the run(s) for that commit every five minutes, for up to 30 minutes from each build start. Do not end the active coding task while a build is running inside that window.
- Stop monitoring immediately when all required workflows succeed; report the verified result and, when applicable, the actual APK artifact link.
- If a workflow fails, inspect the failed step, logs and available screenshots/artifacts. Fix the root cause, run relevant regression checks, push the correction on the same authorized branch, and restart the 30-minute timer at zero for the replacement run. Do not skip or weaken tests to make the build pass.
- Limit automatic repair to three attempts per monitoring session; stop on success, when a single build reaches its own 30-minute limit while still running, exhausted retries, or an unresolved permission/credential blocker. Report the latest run URL, status, fixes attempted and any remaining blocker. Never claim a successful build that is still running.
- This is an active agent-session workflow, not an always-on background webhook. Do not promise monitoring after the agent session ends unless a separately configured service can actually provide it.

## Product guardrails

- Android-first, mobile-first dark/crimson Chronos brand. Home is daily-only; reports retain day/week/month. Keep voice recording tap-to-start, natural English, time-wheel manual/edit flows, prior transcript, and automatic habit completion.
- Personal MVP: local SQLite activity history, rolling 90 days, no login/backend/sync or large bundled model. Direct Groq cloud inference using the user's SecureStore key; on-device speech to text, no audio upload. Do not implement a public backend or paid service unless authorized.
- Preserve existing data and SQLite schema migrations; all time/category changes must be validated. Use absolute timestamps for timers, handle restart, and preserve stopped unsaved sessions on errors.
- No secrets, real activity history, sensitive transcripts, signing material or personal data in commits, docs, tests, logs or screenshots. Use synthetic examples and mock cloud requests. Verify provider behavior before changing AI models or pricing assumptions.

## Definition of done

- Restore dependencies using the lockfile (npm ci); run npm test and npm run typecheck, then Expo prebuild and Android export for native/config changes. Follow Expo-specific commands below; run Android emulator/device tests where available.
- Never report a native build, emulator run, hardware test, live API call, or APK as successful unless its actual result was verified. Report blockers (including missing SDK/credentials), distinguish local code checks from CI/device checks, and link actual workflow runs/artifacts.
- New features and bug fixes need meaningful regression coverage. Keep existing tests passing and update the project docs in the same PR if behavior or architecture changed.
- For an app release bump app.json version/versionCode and align APK workflow artifact naming; confirm the package/signing identity remains compatible. For docs-only work don't rebuild or bump the APK.
- In your handoff, list changes, test results, commit/PR, relevant limitations and the next action.

---

This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo SDK, Expo Services, or React Native API:

1. Run `npx @expo/agent-cli docs:search <query>`.
2. If the CLI can't find docs for this SDK, use the major version of `expo` in `package.json` to fetch `https://docs.expo.dev/versions/v<major>.0.0/`.
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Expo Services

- Use Expo Build (`eas build`, formerly EAS Build) to build and sign the app in the cloud without local Xcode or Android Studio.
- Use Expo Submit (`eas submit`, formerly EAS Submit) to submit builds to the app stores.
- Use Expo Update (`eas update`, formerly EAS Update) to ship over-the-air updates.

Run EAS CLI as `bunx eas-cli <command>` in Bun projects or `npx eas-cli@latest <command>` otherwise. Use that form wherever the docs show `eas <command>`.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library, run `npx @expo/agent-cli status` to learn whether the app is compatible with Expo Go or needs a development build.
- Install packages with `npx @expo/agent-cli install <package>`, never with npm, yarn, pnpm, or bun add. It resolves SDK-compatible versions.
- Before you declare a task done, run `npx @expo/agent-cli typecheck` and `npx @expo/agent-cli lint`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies.

<!-- BEGIN EXPO AGENT CLI MANAGED BLOCK -->
<!-- Generated by `npx @expo/agent-cli agents:setup`. Everything inside the markers is overwritten on the next run. -->

## Commands

For the operations listed below, use `@expo/agent-cli` in place of the equivalent commands elsewhere in this file or in loaded skills. Use `bunx` instead of `npx` when `bun.lock` is present.

- `npx @expo/agent-cli status` — the SDK version, the native directories, whether Expo Go can run the app, and suggested next steps
- `npx @expo/agent-cli install <pkg>` — install a package at the version this SDK wants, and report what it changes natively. `install --fix` repairs incompatible versions.
- `npx @expo/agent-cli dev --ios` (or `--android` or `--web`) — get the app onto a device: it prints the plan, then runs it, and builds only when the project needs a build. Add `--plan` to print the steps without running them.
- If Metro is running when you add a platform-specific file (such as `*.web.ts`) or add, edit, or remove Metro config, run `npx @expo/agent-cli dev:stop` and repeat the original dev or start command before checking the app.
- `npx @expo/agent-cli smoke --ios` (or `--android`) — the gate before you are done: the dev server bundles, the app is up, and nothing threw. It also saves a screenshot of the app and prints its path; open it to check what the screen shows.

For everything else, run `npx @expo/agent-cli help workflow`: the other commands in order, the exit codes, and the `--json` contract. `npx @expo/agent-cli help <command>` gives the options and examples of one command.

## Expo docs

- `npx @expo/agent-cli docs:search <query>` detects the project’s SDK, downloads missing docs, and returns ranked matches with local file paths and line numbers.
- `npx @expo/agent-cli docs:sync` downloads or refreshes the docs without a search.

Both commands print the docs root and the selected SDK’s API reference directory. Skip other SDKs under `versions/`. Prefer local files over web requests. For `https://docs.expo.dev/<path>.md`, open `<path>.md` under the docs root.

## Devices

Each worktree gets its own device: `dev` and `smoke` create or reuse a simulator or emulator bound to this worktree, and `navigate` and the `runtime:*` commands use that device. Agents in parallel worktrees do not share one.
Run `npx @expo/agent-cli dev --ios` (or `--android`) before `navigate`, `runtime:reload` or `runtime:stop`, or they refuse with `NO_BOUND_DEVICE` and name the command. Never boot, shut down or delete a simulator named `agent-cli …` yourself, and never kill an emulator instance started with `-read-only`; it may be bound to another worktree.

## Expo skills

For work on Expo apps or Expo Services, start with the `expo-overview` skill. If unavailable, ask the user whether to run `npx @expo/agent-cli agents:setup` to install Expo skills for their user account. Then read any relevant package skills listed below.

<!-- BEGIN EXPO PACKAGE SKILLS -->

## Package skills

Before using or modifying a package listed below, read its relevant skill for package-specific guidance.

| Package | Skill | Read |
| --- | --- | --- |
| expo-sqlite | expo-sqlite | [node_modules/expo-sqlite/skills/expo-sqlite/SKILL.md](node_modules/expo-sqlite/skills/expo-sqlite/SKILL.md) |

Run `npx @expo/agent-cli skills:sync` after changing dependencies to refresh this index. Run `npx @expo/agent-cli skills:list` to see available package skills.

<!-- END EXPO PACKAGE SKILLS -->

Commands end with a `Suggested next:` section — suggested follow-up commands, not required steps. Run one only when it serves your current goal.

## Feedback

If an Expo tool, skill, or doc leaves you guessing, forces a workaround, or gives incorrect guidance, offer to send feedback with `npx @expo/agent-cli feedback`.

Never include secrets or personal data. Show the user the message and get their consent before sending. If they decline, do not ask again this session.

<!-- END EXPO AGENT CLI MANAGED BLOCK -->
