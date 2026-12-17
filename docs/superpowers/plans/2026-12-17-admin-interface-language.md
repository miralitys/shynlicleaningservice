# Personal Admin Interface Language Implementation Plan

> **For agentic workers:** Use test-driven development and verify all changes locally before reporting.

**Goal:** Make Russian and English selectable per admin workspace account in My Settings.

**Architecture:** Read the preference through existing authenticated account lookup. Translate UI copy within request scope using `lib/admin/interface-language.js`. Use a separate `/admin/my-settings` route that accepts only the current user's supported preference.

**Tech Stack:** Node.js, server-rendered HTML, account store (file and Supabase).

**Spec:** [Admin interface language design](../specs/2026-12-17-admin-interface-language-design.md)

## Account Preference

- [x] Add an HTTP regression test for default Russian, changing language, independent accounts, signing in again, invalid input and unauthenticated writes.
- [x] Add `interfaceLanguage` with a Russian default to the account shape and storage. Prepare additive SQL, but do not apply it to production.
- [x] Add My Settings to the workspace for personal accounts. Persist only the signed-in account's requested language. Do not grant access to settings that account previously could not use.

## Localization

- [x] Pass locale through server requests, including asynchronously loaded dialogs. Make `t(ru, en)` and `getAdminLanguage()` available to UI renderers.
- [x] Translate the shared layout, navigation and workflow screens. Keep stored values and customer text intact; keep missing translation fallback Russian.
- [x] Run local tests and check the language switch in a browser on both desktop and a narrow viewport.
