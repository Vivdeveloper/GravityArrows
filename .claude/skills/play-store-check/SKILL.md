---
name: play-store-check
description: Check Gravity Arrows against Google Play policy (Families policy for kids, privacy, permissions, Data safety, technical requirements) and report Yes / No / Manual / N/A for every rule. Use before a release or when asked whether the app follows Play Store policy.
---

Follow the checklist in docs/play-store-checklist.md.

For every numbered rule, check the code and config it names, then report a table: rule number, rule, **Yes / No / Manual / N/A**, evidence (file and line, or command output), and what to do for anything not Yes. Be strict: a rule is only Yes when the evidence proves it. Don't change any files unless asked; list fixes instead.
