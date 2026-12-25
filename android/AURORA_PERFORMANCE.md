# Неопоздай 4.4 — Aurora & Performance (isolated candidate)
Baseline: aff7c9002f25b4cf59b7a05c6bae2070b2ce7cf9 (4.3.3 Update Fix); no merge into stable or web branch.
## Changes
- Same screens, cards, buttons, ring geometry, categories, navigation; only color layers, shadows and blur adjusted.
- Graphics setting (auto / performance / maximum), backward compatible JSON import. Auto conservatively chooses performance on low-memory, unknown-memory or reduced-motion devices; uses Android memory hint and browser core count, not runtime FPS.
- Regular unexpanded home: update clock, ring current arc and dot / now-card fields; retain DOM of task list and nav. Full renders still used for mutations, expanded cards, overview and other screens.
- Inactive exam timer no longer polls; active exam deadline unchanged. Focus pause stops ticking; icon/text/ARIA writes are conditional. Hidden UI is not repainted by routine clock checks. Native reminder scheduling on state save unchanged; repeated same-minute polls skip regeneration.
- Image requests deduplicated and temporary canvas memory released; WebAudio nodes disconnected after playback. No AI protocol/model/network changes.
## Validation
The isolated workflow runs all original Node/Java tests, tests migration and graphics, and compares actual Chromium DOM replacement counts and idle timer registrations for a fixed 5-minute scenario on the parent and candidate. This is not a real-device benchmark; it does not measure phone startup time, FPS, RSS or battery. APK assembled unsigned only; package ID and signing workflow preserved. No new runtime dependency or release publication. The signing key remains a release blocker.
## Real-device follow-up
Use a signed APK with the established key, not the unsigned output. Export JSON before any installation. Compare identical fixtures on a 2–3 GB Android phone: cold start (five repetitions, median), memory (adb dumpsys meminfo), frame timing (adb shell dumpsys gfxinfo ... framestats), battery (same screen brightness, same interval), test all modes, background/foreground, midnight, overdue reminders, both widgets, pause/resume, import/export, AI response and cancellation. Do not claim metrics before measurement.
