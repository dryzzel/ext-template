# Espo Notes 1.2.0 validation

Executed locally on **2026-12-16** against EspoCRM **9.3.3**, PHP **8.4.18**, MySQL 8.0, and Playwright Chromium. Production was not accessed or changed.

## Change

Agent Notes (`DovAgentNote`) is available in native EspoCRM Import. Normal CRUD uses record hooks; native CSV import saves entities through the ORM instead. This release adds import-specific ORM hooks that reuse note validation and recover the trusted original importer for background imports.

Administrators can select an agent default or map Agent (ID). Agent imports default to self. Actual agent teams are populated automatically; existing ownership cannot change. Imported callback dates infer Callback when that boolean is unmapped. Past callback rows remain open and overdue, without expired popups. Native date/time parsing and timezone conversion are retained. Generated summaries, audit authors, and reminder payloads remain server controlled.

## Package

- Artifact: `build/espo-notes-1.2.0.zip` (36,081 bytes).
- SHA-256: `0236afaa01de861e6d0a94a70910b5322ad1e3b85f23dbcafcdc72e11ac3710b`.
- Built and installed on the disposable local instance using official extension-tools 0.4.5.
- Supported EspoCRM range remains `>=9.3.3 <9.4.0`.
- New example file: `examples/callbacks-import.csv`; replace the sample dates and agent ID before use.

## Checks executed

- **32 API assertions passed:** persistence, ownership/team protection, manager review, search/list/count ACL, parent access, validation, concurrent edits, real native popup polling, and reminder lifecycle.
- **9 native import workflows passed:** actual CSV file upload and native Import API; customer/phone/note mapping; summary generation; assigned agent/team and read permissions; native popup recipient/offset; overdue and undated rows; self import and administrator default agent; missing/invalid agent and cross-agent rejection; Caracas midnight conversion; invalid note/reminder/date and contradictory callback row errors; update/reschedule/complete and reminder cleanup; manager edit/reassignment rejection; original agent authorization during native background import; and a real CSV import through the Chromium wizard.
- The background test invokes EspoCRM's native `RunIdle` job as System against an existing native Import record, verifying that original importer permissions and reminder recipients survive that execution context. It does not test a production cron configuration or a large-file workload.
- **16 browser workflows passed:** the unified row editor, customer-first field order and focus, independent customer/note persistence, multiple saves/drafts, failed-save recovery, stale-edit conflicts, completion/rescheduling, record linking, blank-row validation, mobile layout, reload persistence, search, pagination, actual WebSocket popup delivery, native list/form ordering, and read-only manager review.
- **4 lifecycle checks passed:** a real 1.0.0-to-1.2.0 upgrade; in-place installation without duplicate reminders; uninstall removing outstanding extension reminders; reinstall preserving notes and restoring future reminders.
- **15 shipped PHP files passed syntax validation.**
- Git whitespace validation passed.
- The native import mapping screenshot was visually inspected: `test-results/import-mapping.png`.

Commands: `npm.cmd run dev:setup`, `npm.cmd run test:integration`, `npm.cmd run test:import`, `npm.cmd run test:browser`, `npm.cmd run test:lifecycle`, and `npm.cmd run test:lint`.

## Upgrade and remaining validation

Upload `espo-notes-1.2.0.zip` over the installed extension through **Administration > Extensions**, then refresh the browser. Do not uninstall first. Open **Import** and select **Agent Notes**. Existing notes, callbacks, and role settings remain in place. Import permission is not granted automatically.

Use a small real CSV pilot to verify your source column mapping, agent assignments, timezone, and popup behavior in your CRM. No user CSV was supplied for this task; the sample demonstrates the supported schema. Large imports, production scheduling, and other browsers were not tested. See README for mapping, roles, and overdue reminder behavior.
