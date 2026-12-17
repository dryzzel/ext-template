# Espo Notes 1.2.1 validation

Executed locally on **2026-12-16** against EspoCRM **9.3.3**, PHP **8.4.18**, MySQL 8.0, and Playwright Chromium. Production was not accessed or changed.

## Change

Phone values have clickable `tel:` links in notepad rows and native Agent Notes list/detail screens. Notepad links update while editing a phone number, including unsaved drafts. The original editable text, imported values, labels, and database field type are preserved. Separate labeled numbers receive separate links. Links preserve an explicit leading plus and remove display formatting without adding a country code.

Native create/edit/search and CSV import retain the existing varchar field behavior. The custom display view escapes phone text; notepad links use DOM textContent. Empty values and unrecognized or overly long digit sequences do not produce links. Existing imported callbacks need no reimport or data conversion.

## Package

- Artifact: `build/espo-notes-1.2.1.zip` (37,445 bytes).
- SHA-256: `89c071915d649ae361e40508293f2a476ca94ff21e1ef11b670db72ac49dbc79`.
- Built and installed locally over 1.2.0 using official extension-tools 0.4.5.
- Supported EspoCRM range remains `>=9.3.3 <9.4.0`.

## Checks executed

- Extension build and installation passed; the new field view and template are bundled in the ZIP.
- **18 browser workflows passed.** Added checks verify live phone links, normalized tel destinations, keyboard activation, two labeled numbers, suppression of empty/ambiguous input, escaped text, native detail activation, and native list links. Existing checks cover editing, customer-first layouts, save/draft recovery, conflicts, reminders, record linking, mobile layout, persistence, search, pagination, actual WebSocket popup delivery, and read-only manager review.
- **9 native import workflows passed.** Includes actual CSV upload and native import, agent ownership/team and read ACL, reminder recipients, overdue/undated rows, default agent assignment, invalid row errors, timezone conversion, import updates/completion, original agent authorization in the native background job, and a CSV imported through the browser wizard.
- **4 lifecycle checks passed.** Real 1.0.0-to-1.2.1 upgrade, repeat in-place installation, uninstall reminder cleanup, and reinstall preserving entries/restoring future reminders.
- Desktop notepad screenshot visually inspected: `test-results/notepad-desktop.png`.
- Git whitespace validation passed.

Commands: `npm.cmd run dev:setup`, `npm.cmd run test:browser`, `npm.cmd run test:import`, and `npm.cmd run test:lifecycle`. No PHP code changed; the broader API suite was not rerun for this display change.

## Upgrade and calling-app verification

Install `espo-notes-1.2.1.zip` over the existing extension through **Administration > Extensions**, then refresh browser tabs. Existing CSV imports and callbacks remain in place.

On each agent computer, configure the preferred calling application as the handler for TEL links. Click **Call [number]** below Phone in Notepad, or click the phone number on Agent Notes list/detail screens. The browser or calling application may require confirmation before placing a call.

Browser tests intercept tel navigation to inspect the URI without opening an external application or making a call. Actual operating-system handler selection, external dialer launch, and real call placement remain to be verified on an agent computer. No calling provider integration is included.
