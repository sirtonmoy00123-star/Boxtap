# Baksho build notes

Living record of the implementation against `boxtap-architecture/IMPLEMENTATION_ROADMAP.md`. Started 2026-11-25.

## How to run

```
npm install
npm run dev            # Vite dev server (note: does not apply _headers)
npm run check          # typecheck + lint + unit tests + build
npm run build && npx playwright test --project=chromium --project=webkit --project=mobile-chrome
```

E2E runs against `wrangler dev` (Workers static assets, `wrangler.jsonc`), so the real `_headers` CSP applies (audit B1). Hosting: Cloudflare Workers static assets, deployed by Workers Builds from GitHub; static-asset requests are free and unlimited.

Owner tools (on the owner's computer only; secrets go to `owner-private/`, which git ignores):

```
npx tsx tools/keys.ts init            # once: creates cfg-YYYY and lic-YYYY keys, writes public keys into the app
npx tsx tools/licence.ts issue --plan move_pass --months 12 --licensee "Name · email" --ref stripe:pi_…
npx tsx tools/licence.ts revoke lk_…
npx tsx tools/config.ts sign          # writes public/config/v1.json
```

## Status by roadmap step

| Step | State | Evidence |
| --- | --- | --- |
| Phase 0 repo, Vite/React/TS/Tailwind/PWA, ESLint, Vitest, Playwright | Done | `npm run check` green |
| Phase 0 SQLite WASM + OPFS sahpool + FTS5 trigram | Done in Chromium; Safari/Firefox not yet proven | E2E; Node DB tests incl. Bangla trigram search |
| Phase 0 Web Lock single tab + persistent storage | Done | E2E critical test 4 (Chromium) |
| Phase 0 owner tools keys/licence/config | Done | `tools/owner.test.ts`, CLI smoke run |
| Phase 0 security headers | Done in `public/_headers` | E2E checks CSP header and app start |
| Phase 0 camera + zxing scan spike | Code done; real-device check pending | QR decode unit test with zxing |
| Phase 0 Google sign-in spike + Cloud project | Test OAuth client made by the owner; live test site on Cloudflare Workers; real-device sign-in check pending | |
| 1.1 First launch (restore choices first, mode, language, recovery code) + install guide | Done | E2E |
| 1.2 Rooms, boxes, items, photos, 30-day bin, rename room, arrival check | Done | repo tests, E2E |
| 1.3 Labels + PDF | Done; print test on 3 printers pending | layout/PDF tests, E2E download |
| 1.4 In-app scanner + `/b/:code` | Done; real-device scan pending | E2E link tests |
| 1.5 Search | Done | 400 items < 1 s test |
| 1.6 Free limits via `can()` | Done (built-in config; signed config fetch is Phase 1b) | service tests, E2E critical test 12 |
| 1.7 Backup and restore (file), CSV export, Erase all data | Done, with photos | crypto/snapshot tests, E2E round trip |
| 1.7b Google Drive backup (snapshots + photos) | Done against a fake Drive; real Google check on devices pending; "Use this device instead" and the iPhone redirect fallback not yet | sync/photo queue tests; weekly photo check re-uploads photos deleted in Drive |
| 1b Paid keys (licence entry, payment links, renewal reminders) | Skipped for now by the owner (2026-11-25) | |
| 2 Seller: stock ledger (sell, restock, booked, packed, cancel, damaged, returned, undo 24 h, count, move), item details incl. jewellery fields, low-stock list | Done, with the in-stock catalogue picture and Bangla text on labels (drawn by the browser, placed in the PDF) | stock tests, Seller E2E |
| 3 Seller Pro extras: cost/profit, reports, orders, variants | Built ahead of the pilot at the owner's request (2026-11-26), including Excel export (Items, Sales, Orders sheets) | reports/orders/variants/xlsx tests; Pro E2E on a preview build |
| Removalist Phase 1 (foundation): schema v6, `can()` per type, teal, onboarding, Jobs tab, job Bin/archive | Done on branch `feature/removalist-mode` (not merged, not pushed) | v6 migration and trigger tests, jobs/licensing tests, `e2e/removalist.spec.ts` incl. axe |
| Removalist Phase 2 (boxes and furniture pieces in a job, job rooms, quick add, job labels) | Done on branch `feature/removalist-mode` (not merged, not pushed) | `pieces.test.ts`, `jobLabels.test.ts` (fit on both sheets), `e2e/removalist.spec.ts` |
| Removalist Phase 3 (load and unload check: continuous scan, counter, wrong-job warning, manual tick, missing reasons, status) | Done on branch `feature/removalist-mode` (pushed; not merged) | `events.test.ts`, `continuous.test.ts`, `e2e/loadcheck.spec.ts` (scan-hook build + fake-camera speed test) |
| Removalist Phase 4 (condition reports, in-app camera, captions, hashes, signature pad, sign-off, locks, amendments, refused signature, delivery comparison, auto-close) | Done on branch `feature/removalist-mode` (pushed; not merged) | `condition.test.ts`, caption test, `e2e/condition.spec.ts` |
| Removalist Phase 5 (volume estimate: counted boxes and furniture, lines, buffer, suggested truck, m³ / ft³, volume list editor) | Done on branch `feature/removalist-mode` (pushed; not merged) | `volumeMath.test.ts`, `volume.test.ts`, `e2e/volume.spec.ts` |
| Removalist Phase 6 (report PDFs, sharing, job CSV, crew mode with PIN, logo screen) | Done on branch `feature/removalist-mode` (pushed; not merged) | `jobReports.test.ts`, `crew.test.ts`, `e2e/share.spec.ts` (incl. Pro preview logo test and axe on the crew screen) |
| Removalist Phase 7 (finish: streaming restore tests, Bangla review list, USER_GUIDE, real-phone checklist) | Done on branch `feature/removalist-mode` (pushed; not merged) | `restoreStream.test.ts`, `e2e/restore.spec.ts`, `docs/removalist-manual-tests.md` |
| Deploy of Removalist Phases 6-7 | **Removalist Phases 1–7 live since 2026-12-02**: the owner merged feature/removalist-mode (a2fc48c) into main on this PC as 47a3217 and pushed it (fa88374 → 47a3217, no force); Workers Builds production build 7d4b809d succeeded (version 48979220). No schema change since v7, so phones run no migration. | Tested at a2fc48c: 368 unit, 156 browser passed, 33 skipped; the owner's `npm run check` on main passed. Smoke check in a throwaway profile, no data made: HTTP 200, the real CSP, no console or CSP errors, Home / Seller / Removalist cards, the served JS has Phase 6–7 code (crew mode, Send to customer now, condition report share rows, streaming restore checks) |
| Deploy of Removalist Phases 1-5 | **Removalist Phases 1–5 live since 2026-11-29**: merge fa88374 pushed to main from this PC (57fbc71 → fa88374, fast-forward, no force); Workers Builds production build 3d76f70f succeeded (version 7640723e). Phones upgrade to schema v7 on first open (safety copy first). Phases 6–7 pending. | Before the merge: 343 unit / 136 browser passed, 29 skipped, on the feature branch; `npm run check` green on main. Smoke check of https://boxtap.sirtonmoy00123.workers.dev in a throwaway profile, no data made: HTTP 200, the real CSP, no console or CSP errors, Home / Seller / Removalist cards, the served JS has the Phase 3–5 screens |
| Deploy of Removalist Phases 1-2 | **Live since 2026-11-27**: the owner pushed main (merge 57fbc71); Workers Builds production build 3d46df30 succeeded (version c88f904b). Removalist Phases 1–2 live; Phases 3–7 pending (Phase 3 is on the feature branch only). | Smoke check of https://boxtap.sirtonmoy00123.workers.dev in a throwaway profile, no data made: HTTP 200, the real CSP header, no console or CSP errors, Home / Seller / Removalist cards, the served JS is the new build |
| 1.8 Offline, update prompt, launch | Update prompt and precache done; offline E2E and launch not yet | |

## Rulings made during the build (deviations from the docs, with cost if wrong)

1. **Live workspace delete guard.** Added trigger `ws_no_live_delete`: SQLite removes the parent row before cascading, so the documented `sm_no_delete` could not stop a direct delete of a live workspace (tested). Cost if wrong: none expected; erase must set `deleted_at` first, as the doc already says.
2. **Seller Free photo limit** uses `home_photos_per_box` (config has no seller value). Cost: the owner may want a separate number; add a config field.
3. **Deleting a room** is not binned; its boxes keep working with no room. Cost: a mistaken room delete loses only the room name.
4. **i18n** is a small typed dictionary over `en.json`/`bn.json` instead of i18next. Same files, easy to switch. Bangla strings need a native speaker's review.
5. **Backup payload container** is a simple length-prefixed format (`BTPK1`) instead of zip. Cost: a backup can't be opened with a zip tool (it is encrypted anyway).
6. **No-OPFS fallback** runs SQLite in memory with a clear "can't store data" banner; the IndexedDB driver from ADR-003 is not built yet. Cost: browsers without OPFS can't keep data.
7. **Label PDF text**: Latin text uses the built-in PDF font; any other line (e.g. Bangla) is drawn on a canvas by the browser, which shapes it correctly, and placed in the PDF as a 300 dpi picture. Cost: that text isn't selectable in the PDF.
8. **Recovery code** uses the BIP39 English word list (checksum catches most typos).

9. **Restoring from the bin is never gated by free limits** (H-06). A Home Free user can end up with 13 boxes after a restore; new boxes stay blocked.
10. **Memory fallback is narrowed**: only when OPFS is missing or fails outright. A file held by another tab is retried; a failed restore swap or a failed open of the real file shows an error instead of an empty app.

11. **Schema versions**: v1 was released with the first live test site (2026-11-25). v2 fixes phones set up then (adds photos.drive_file_id only if missing) and stores sale price and cost on each movement; v3 adds orders; v4 adds products and variant labels. Restore validation compares tables by columns and triggers/indexes by exact SQL. Cost if wrong: a crafted backup could drop CHECK constraints on its tables; triggers can still never be added.
12. **Paid-plan preview switch**: VITE_PREVIEW_PAID_PLANS=1 unlocks Move Pass and Seller Pro in a build, for testing while licence keys are skipped. It must not be set for real customers. Run the Pro browser tests with: VITE_PREVIEW_PAID_PLANS=1 npm run build && PRO_E2E=1 npx playwright test e2e/pro.spec.ts.
13. **Orders and Undo**: booking, packing or unbooking an item that sits in an open or packed order can't be undone from the item page; change it from the order. Cost: also blocks undoing a manual booking of that item while such an order exists.
14. **Lost recovery code**: the Drive link is closed and the old folder is left (renamed when the next connect starts a new folder), not deleted. Cost: old encrypted files stay in the user's Drive until they delete them.

15. **Full-page sign-in hand-off**: /oauth puts the checked token in sessionStorage (same tab) for the seconds until the app starts and removes it. Cost: a deviation from "token never in storage"; the window is seconds and same-tab only.
16. **Rescue copy** is the raw, unencrypted database file, offered only when the database can't open. Not tested in a browser (a broken database can't be forced in the E2E suite).
17. **Sales before schema v2** have no stored price or cost, so reports count them with no revenue. The ledger is append-only, so they can't be backfilled. Only affects test data from 2026-11-25.
18. **WebKit E2E retry**: Playwright's Windows WebKit build sometimes drops the tap on Print labels after scrolling; one retry is allowed there only. Chromium and phone-sized Chrome pass without retries.
19. **Owner step for the full-page sign-in**: the Google client needs the redirect URI <site>/oauth (for example https://boxtap.sirtonmoy00123.workers.dev/oauth) under Authorized redirect URIs.
20. **Excel on by default**: features.excel is true in the built-in config now that Excel export exists; a signed config can still turn it off.
21. **Weekly photo check** (DATABASE_SCHEMA §5 step 5): once a week per device, the app lists the Drive photos folder and re-queues uploads for photos whose Drive copy is gone. It never deletes Drive files it doesn't recognise, because an older snapshot may still point at them. Cost if wrong: orphan photo files use some of the customer's Drive space.

## Second independent review, 2026-11-26

A fresh reviewer found 19 issues. Fixed with tests: photos in Drive not recorded in snapshots (critical); order and item stock drifting (critical; schema v5 links order movements); binning items in open orders; variants mixed when moved and missing names; v1 backups from the in-between build refused; erase leaving the before-restore copy; box page losing typing; count below booked; binned photos blocking the queue; UTC report days; Seller CSV columns and file name; double taps; uncaught errors; no confirm before deleting; iPhone safe areas; touch targets and labels; silent self-check failures; iPhone share after long work. Not fixable: finding 12 (see ruling 17).

## Independent review, 2026-11-25

A separate reviewer read the whole codebase against the docs. It reported 13 findings. Fixed, each with a test that failed first, or a browser check where only a browser can show it:

- Crafted backup could bring its own trigger past the schema check (`sqlite`-prefixed names, writable_schema). Now every schema row is compared, and foreign keys are checked. (3 new tests)
- Tab take-over could silently open an empty in-memory database. Now it retries, then says "close the other window".
- Memory fallback could hide the real database. Now it fails visibly.
- Restore kept no safety copy. Now `/before-restore.sqlite3` holds the previous database, and a failed swap puts it back.
- "Last backup" was recorded even if the share sheet was cancelled. Now it is recorded only after the file was shared or downloaded.
- Bin restore was blocked by the free limit (H-06). Now it is never blocked.
- Purge unlinked labels from boxes it had to keep. Now labels stay, and those archived boxes are hidden from the bin.
- Restoring an item whose box is binned revived its photos. Fixed.
- Owner tools: customer names starting with `=`, `+`, `-` or `@` are neutralised in `licences.csv`. Signing or revoking without `config.json` is refused, so `seq` cannot restart and be ignored by every app.

Deferred (recorded, not fixed yet):

- Purge may report photo file names from a rolled-back savepoint (finding 8). It matters once photos exist.
- ~~Restore holds the backup in memory 4–5 times (finding 13)~~ Done: restore reads 1 MB at a time and writes photos one by one (`restoreStream.ts`, tested in Removalist Phase 7). Backup creation still holds one copy of the whole file in memory.
- "Undo restore" button using the kept safety copy. A recovery screen that exports the raw database when it can't open.
- ~~`migrate()` must make a safety copy before any migration~~ Done in Removalist Phase 1: the worker keeps `/before-migrate.sqlite3`.
- `pack()` does not bound name or entry sizes on write.
- Licensing end to end (licence keys and signed config in `can()`) is Phase 1b and not wired yet.

## Design system applied (2026-11-26)

The owner approved the UI design system (ADR-023, `boxtap-architecture/DESIGN_SYSTEM.md`). Built on branch `design-system`.

What changed:

- **Foundations.** `src/index.css` holds the colour tokens (§2, light, dark, more contrast, Seller indigo through `data-mode="seller"` on `<html>`), the typography (§3) and the Tailwind 4 theme (§9 in `@theme`: the default palette, radii and font sizes are replaced, not extended). Every old class (`bg-blue-700`, `text-slate-500`, `text-sm`, `rounded-xl` …) was moved to tokens; the built CSS has no default colours left. `viewport-fit=cover` was already set; the top bar, tab bar, Scan button and sheets use `env(safe-area-inset-*)`. Focus ring 2 px accent. Reduced motion turns slides into fades; reduced transparency (and Android) gets a solid tab bar, iPhone a blurred one (`data-platform`).
- **Fonts.** Noto Sans Bengali 400 and 600, Bangla subset only, self-hosted in `public/fonts` (woff2, `font-display: swap`, Bangla `unicode-range`, SIL OFL licence copied beside them). Taken from the `@fontsource/noto-sans-bengali` 5.3.0 package files; not added as a dependency.
- **Icons.** `lucide-react` added (24 px, 1.75 stroke, hidden from screen readers; the words beside them speak).
- **Navigation.** 3-tab bottom bar (Home: Boxes, Rooms, Settings; Seller: Stock, Booked, Settings) and a floating 56 px Scan button above it, on top-level screens. At 1024 px and wider the tabs become a left sidebar. Detail screens push with a back button.
- **Boxes list.** Large title, search field under it, inset grouped box cards: label tag chip (box number, 10 px radius, 2 px accent border, QR corner mark), name, room · where, item count, Fragile and Open first badges with icon + word. Backup status banner with one action (min-width 60 px). Empty state: one sentence + one primary button ("Add your first box"). Add box is the + in the top bar.
- **Box screen.** Autosaves name, where and notes 500 ms after typing stops, with a "Saved" footnote (`role=status`); also saves at once when leaving the screen or hiding the app. Save button removed. "Move box to Bin" is a danger text button at the bottom, followed by a 5 s toast "Box 12 moved to Bin · Undo" (no confirm dialog). Fragile / Open first are toggle chips; the move status is a segmented control.
- **Rooms tab** (new): rooms with box counts; a room opens its boxes and can be renamed. **Booked tab** (Seller, new): items with booked stock, plus Orders.
- **Settings tab**: inset grouped lists; the Bin is now a row here (with labels and backup). Bin and Print labels go back to Settings.
- **Scan view**: full screen camera, rounded guide, close (top left) and torch (top right, only when the camera has one), "Box 12 found" announced through `role=status`, the guide turns the success colour and the label tag appears, then the box opens. Vibrates on Android only.
- **Language.** All new text is in `en.json` and `bn.json`. Bangla mode shows Bangla digits on screen (`Intl.NumberFormat('bn-BD')` through `t()` placeholders and `num()`); stored data and inputs keep Western digits. English dates read "26 Nov 2026". `<html lang>` follows the list language.
- **Sheets.** Upgrade and install guide open as bottom sheets with a grabber.

Rulings made while applying it (cost if wrong):

20. **Secondary buttons: grey fill with `--accent-on-grey` (owner decision 2026-11-26).** Accent text on surface-2 is 4.4:1, below WCAG AA (§8), and axe failed it. A first fix used white with a hairline border. The owner chose instead to keep the grey fill (`--surface-2`) and add a darker label token, `--accent-on-grey`: light #004FA8 / Seller #4644B8, dark #409CFF / #9593FF, more contrast #003A80 / #2B2980, more contrast + dark #80BFFF / #C0BFFF. It is in `src/index.css`, the Tailwind theme (`text-accent-on-grey`) and DESIGN_SYSTEM §2 and §5. The backup banner's action button now matches it too (grey fill, `--accent-on-grey` label, no border, min-width 60 px, centred label; owner decision 2026-11-26).
21. **Two extra fixed colours**: `scrim` (dimmed backdrop behind sheets) and `camera` (black scan view), defined as tokens in the theme, not themed.
22. **Spacing keeps Tailwind 4's 4 px step** instead of a fixed list: it gives exactly §9's values (1=4px … 14=56px) and keeps the existing classes working.
23. **Removing a single item still asks first** (confirm). Only the box delete moved to Undo, as approved. Cost: inconsistent with §5 until items get Undo too.
24. **Booked tab** lists items with booked stock by reading every box (no new query). Fine for pilot sizes; needs an indexed query for big shops.

Pending (not built in this round):

- Full grouped-list restyle of the item, photos, Drive, catalogue, orders, reports, labels and restore screens: they use the tokens now, but keep their older layout.
- Swipe to Bin on rows (the button alternative exists), skeleton loading after 300 ms, sheets asking before discarding typed text, the "guide shrinks into the label tag" animation is a simple fade.
- Phase 0 checks from DESIGN_SYSTEM §10 on real devices (iPhone Larger Text, Noto Sans Bengali on budget Android, tab-bar blur), and an automated contrast check in CI (axe runs in E2E now).
- **Bangla strings for native review**: `home.empty`, `home.addFirst`, `home.backupAction`, `home.searchClear`, `nav.*`, `box.saving`, `box.binned`, `box.restored`, `box.details`, `box.status`, `rooms.*`, `booked.*`, `settings.more`, `settings.binHint`, `scan.close`, `scan.torch`, `scan.found`, `scan.opening`.

Tests (2026-11-26, this branch):

- `npm run check`: typecheck, lint (0 errors; the same 9 warnings as before), unit tests 250 passed (3 new for Bangla digits and dates), build OK.
- E2E `chromium` + `mobile-chrome`: 62 passed, 8 skipped (Pro tests need a preview build; the WebKit-only banner test), 0 failed. Before the change: 69 passed incl. WebKit, 1 WebKit failure (below).
- E2E selectors changed only where the design moved things: the box screen waits for the "Saved" footnote instead of tapping Save (2 tests); the bin test opens the Bin from Settings and returns through the Boxes tab. New E2E tests: Undo after Move box to Bin; autosave when leaving at once; tabs, Rooms and Bangla digits; Seller indigo and tabs; scan view Close; an axe WCAG 2.2 AA check of the Box and Boxes screens (`@axe-core/playwright`, dev only).
- E2E `webkit` (it ran before, so it was run again): 22 passed, 12 skipped (no OPFS in the Windows build, Chromium-only tests), 1 flaky: "export CSV, then erase all data" timed out waiting for the download once and passed on its allowed retry (ruling 18). The same kind of WebKit download timeout failed the removalist test in the run before this change; that test passes now.

Re-run after the `--accent-on-grey` change (ruling 20), 2026-11-26: `npm run check` passed (250 unit tests, 0 lint errors); E2E chromium + mobile-chrome + webkit together: 85 passed, 20 skipped, 0 failed, 0 flaky, including the axe WCAG 2.2 AA check.

## Removalist mode, Phase 1 (2026-11-26)

Plan: `docs/removalist-plan.md` (approved by the owner, answers in §11). Branch `feature/removalist-mode`, made from local main with its 3 unpushed commits. Not merged, not pushed, not deployed.

Built:

- **Schema v6** (`src/core/db/schemaV6.ts`). `workspaces` (type adds `removalist`) and `entitlements` (plan adds `removalist_pro`) are rebuilt. `migrate()` has a rebuild path: foreign keys OFF outside the transaction, the rebuild, a `foreign_key_check` before commit, then foreign keys back ON. Triggers whose body names `workspaces` (`sm_no_delete`, `ws_no_live_delete`) are dropped and re-created from their own stored SQL, so they stay identical. All Removalist tables from plan §4.2 and all triggers from §4.3 are in v6 now, so later phases should need no new migration.
- **Safety copy before migrating**: the worker copies the database to `/before-migrate.sqlite3` when `user_version` is below the app's, and puts it back if migration fails. Erase all data removes it. The OPFS pool reserves 14 slots (was 12).
- **Bin**: jobs are binned with their boxes and pieces at one timestamp and restored together (never gated). The Bin lists jobs; a job's own boxes are not listed separately. The purge removes jobs binned over 30 days ago and skips anything a lock protects.
- **Licensing**: `can()` picks the plan from an explicit table (`PLAN_FOR`), with no fallback to Seller. New: `add_job` (Free: 2 active jobs), `add_condition_photo` (3 Free / 10 Pro per piece per stage), `logo_branding` (Pro). The new config fields are optional, with built-in defaults, so configs signed before v6 still verify. `VITE_PREVIEW_PAID_PLANS=1` also unlocks `removalist_pro`. Removalist PDFs and sharing, boxes, items, viewing, search, export, backup, restore and Bin restore are never gated.
- **UI**: teal under `data-mode="removalist"`: light #00737A (5.6:1 on white), on-grey #00666C (5.4:1 on #E5E5EA), dark #40C8E0 text with #00737A fills, more contrast #00585E. axe passes. The third Start card is "Removalist business". Onboarding steps: business details (name and phone required) → country (AU: AUD and m³; BD: BDT, ft³ by default or m³) → data warning → recovery code (skipped if this phone already has a backup key) → optional trucks (three editable example rows, 20/30/45 m³). The 22 starter volume items are seeded, and Standard carton is the default box size. Tabs: Jobs · Scan · Settings. Jobs list: filters, search, status chip, piece/loaded progress. New/edit job form. The job screen has the Overview (tel: and maps links, status change behind a confirm). The other sections are placeholders marked "Coming in the next update". Settings has Business details, Trucks, the Volume list ("Starter values — adjust to your own experience") and "Add another list → Removalist business".

Rulings (cost if wrong):

25. **Extra v6 columns not in plan §4.2:** `volume_catalogue.kind` (box/furniture), `business_profile.default_box_item_id` and `jobs.truck_id`. Added now so Phases 2 and 5 need no migration. Cost: none if unused.
26. **`locations.job_id`, `rooms.job_id` and the event/record links to a box are `ON DELETE CASCADE`**, so the 30-day purge of a binned job removes its pieces in one step. A live job can't be hard-deleted (`jobs_no_live_delete`).
27. **`job_events` is append-only while its job is live.** Once the job has been in the Bin for 30 days, the purge may remove its events with it. Cost: the load history of a deleted job goes with the job, as the Bin promises.
28. **A rebuild migration fails only on new broken links** (count before vs after), so a link that was already broken can't block every future upgrade.
29. **Move date** is stored as local date and time without a zone ("2026-12-03T08:30"). "Today" uses the phone's local date.
30. **Job filters:** no chip selected = all open jobs; Upcoming = Booked; Today = moving today and not Closed; In progress = Packing, Loaded or Delivered; Closed = Closed or archived. Archived and Closed jobs don't count toward the free limit. Status can be set to any value by hand, after a confirm.
31. **Removalist Settings** hides Print labels (job labels come in Phase 2) and the list-name field (the business name is edited in Business details, which renames the list too).
32. **Truck capacity** is stored in m³. Since Phase 5 it is shown and typed in the business's unit (m³ or ft³), in Settings and in onboarding.
33. **Removalist CSV export** uses the Home CSV for now. The job CSV comes in Phase 6.
34. **Piece photo limit** (owner: decide later) is the config value `removalist_photos_per_piece`, with a placeholder of 3 Free / 10 Pro.

Not tested automatically: the worker's put-back of `/before-migrate.sqlite3`, which runs only in a browser with an old database file. The unit tests show that a failing v6 migration changes nothing (one transaction) and that foreign keys come back ON.

Tests (2026-11-26):

- Before (main + plan commit): `npm run check` 256 unit tests passed, lint 0 errors / 9 warnings. E2E chromium + webkit + mobile-chrome: 85 passed, 20 skipped, 0 failed.
- After: `npm run check` passed, 289 unit tests (then 290 with the failing-migration test, unit run only), lint 0 errors / the same 9 warnings. E2E chromium + webkit + mobile-chrome: 103 passed, 20 skipped, 0 failed, 0 flaky. The 18 new runs are the 6 tests in `e2e/removalist.spec.ts` × 3 browsers (onboarding + job create/search/filter/status/Bin/restore; free job limit; Settings pages; adding Removalist from Settings skips the code; Home and Seller first launch unchanged; axe on the Jobs, job and new-job screens). All existing Home and Seller tests pass unchanged.

**Bangla strings for native review (Removalist):** `setup.removalist`, `setup.removalistHint`, `nav.jobs`, every `rm.*` key, `upgrade.limit_jobs`, `upgrade.removalistPro`, and the 22 Bangla names in `src/core/repo/removalist/catalogue.ts`. All were written by Claude.

## Removalist mode, Phase 2 (2026-11-27)

The owner said "go" for Phase 2 (pieces and labels). Branch `feature/removalist-mode`; not merged, not pushed.

Built:

- **Boxes and furniture pieces in a job** (`src/core/repo/removalist/pieces.ts`). Each one is a normal `locations` row with `job_id`, `is_piece` and `job_seq`, so the Home box screen, contents, photos, autosave, labels and the Bin all work unchanged. Numbers restart per job and per kind ("Box 1, Box 2…" and "Piece 1, Piece 2…"); the workspace-wide number stays internal.
  - New boxes get the default box size (Standard carton), which can be changed. A furniture piece can link to a furniture type from the volume list.
  - Adding the first box or piece moves the job from Booked to Packing.
- **Quick add**: "+ 10 boxes" makes 10 numbered empty boxes in one transaction, through `can()` (Removalist has no box limit).
- **Rooms per job**: `rooms.job_id`. The box screen of a job box lists and adds only that job's rooms ("Destination room"). The repo refuses a room from another job.
- **Box screen in job context**: "Box 3 · J-0042 · Khan", the box-size or furniture-type picker, and Back to the job. Furniture shows a sofa icon. Moving a box of a signed job to the Bin shows "This job has a signed report, so its boxes and furniture can't be moved to the Bin."
- **Job screen**: a Boxes and furniture section with counts, the list, "+ Box", "+ Furniture piece", "+ 10 boxes" and Print labels. A warning appears when boxes changed after the last print.
- **Job labels** (`buildJobLabelPdf` in `src/core/labels/pdf.ts`, same pdf-lib code and QR format as Home). Each label has:
  - business name (or the logo: Pro only, L7165 only, only if it fits)
  - "Box 12 of 45" / "Piece 3 of 7", in the list's language
  - "Khan · J-0042"
  - destination room
  - FRAGILE / OPEN FIRST
  - the code

  Non-Latin text is drawn by the browser as a picture, as on Home labels. Print all or chosen boxes, on the default sheet from Business details (new "Label sheet" setting), with a start position.
- **Scanning**: a job box's `/b/<code>` link or a scan opens the box screen in job context. The scan view shows the box's number in the job.
- **Settings → Print labels** is back in Removalist mode and prints blank spare labels. A spare can be stuck onto a job box: the picker names job boxes "Box 3 · J-0042". Bin rows of single job boxes show "Box 3 · J-0042".

Rulings (cost if wrong):

35. **Box name on job labels: L7165 only** (owner, 2026-11-26). It goes under "Khan · J-0042" and is drawn as a picture when it isn't Latin; L7163 has no room for it. FRAGILE / OPEN FIRST stay in English, as on Home labels; "Box 12 of 45" follows the list's language. The fit tests include a long Bangla box name.
36. **"of N" is the number of live boxes (or pieces) of that kind in the job when printing.** Numbers are never reused (the unique index includes binned boxes), so after a box is binned, "Box 12 of 11" is possible. The stale-labels warning covers it.
37. **Totals at the last print** are kept in `meta` (key `job_labels_printed:<jobId>`), so no schema change was needed. They travel in backups.
38. **Logo**: the label PDF draws it with Pro on L7165 when the business has one. There is no screen to add a logo yet. Owner decision (2026-11-26): the logo setup screen comes in Phase 6 (Settings; shown only with Removalist Pro).
39. **Box or Furniture** is chosen with two add buttons ("+ Box", "+ Furniture piece") instead of a switch on a form. The kind can't change afterwards, because its number belongs to that kind.
40. **The room line is dropped first** if a label runs out of room. The fit tests show it still fits on both sheets with long Latin and long Bangla text.

**Bangla strings for native review (Phase 2):** `rm.box.*`, `rm.piece.*`, `rm.pieces.*`, `rm.add.*`, `rm.labels.*`, `rm.label.box`, `rm.label.piece`. All were written by Claude.

Tests (2026-11-27):

- Before (Phase 1 end): 290 unit tests, 103 browser passed, 20 skipped.
- After: `npm run check` passed, 310 unit tests (+20: pieces, job rooms, quick add all-or-none, label data and "of N", label fit on both sheets with long and Bangla text, logo only on L7165), lint 0 errors / the same 9 warnings. E2E chromium + webkit + mobile-chrome: 114 passed, 21 skipped, 0 failed (the extra skip is the new job-box link test on Windows WebKit, which has no lasting storage; earlier runs showed two timing faults in the tests, now fixed by waiting for the screen to change). New: quick add + single box + 2 furniture pieces → labels PDF downloads, then the stale warning; a Bangla box name prints as a drawn picture on L7165; a job box link opens in job context; axe on the pieces section, a job box and the labels screen. All existing Home and Seller tests pass unchanged.

## Removalist mode, Phase 3 (2026-11-27)

The owner said "you start next part" (Phase 3, load and unload check). Branch `feature/removalist-mode`.

Built:

- **Rules in the database layer** (`src/core/repo/removalist/events.ts`). Every scan or tick is an append-only `job_events` row, and the counters and the missing list are worked out from those rows, so a reload loses nothing and works offline.
  - **Loading** expects every live box and piece of the job. **Unloading** expects what was loaded (scanned or ticked).
  - **What a scan can be:**
    - a counted box
    - "Already loaded" (not counted twice)
    - a box of another job: the warning "This is Box 4 of J-0039, Khan", recorded as `wrong_job_scan`
    - a box from a Home or Seller list (or a loose box) on this phone: "Not part of this job"
    - another user's label or a spare label: "This box isn't in your Baksho."
    - a non-Baksho QR code: refused, as before.
  - **Manual tick** (`manual_loaded` / `manual_unloaded`) for damaged labels, shown with a hand icon.
  - **Finish**: every missing piece needs a reason (Left behind on purpose · Customer is taking it · Not found · Other, which needs a note), recorded as `missing_ack`. Then load → Loaded and unload → Delivered.
- **Continuous scan** (`src/core/scan/continuous.ts`, reusing `startScanner` with new interval and repeat options):
  - scans are handled one at a time, and the same code held in view is ignored for 1.5 s
  - a Web Audio beep (high = counted, soft = already, three low tones = warning), vibration on Android only
  - the Wake Lock keeps the screen on where supported, and the screen says "Keep this screen on while loading"
- **Screens**:
  - The load or unload check opens from the job screen (new "Load and unload check" rows with progress) or from the round Scan button, which now asks "Scan for which job?" with Loading / Unloading, plus "Just find a box".
  - Big counter "32 of 45 loaded", and the outcome message (warnings are `role=alert` on a red band).
  - The box list with Tick buttons. Without a camera the screen still works by hand.
- **Test-only scan hook**: `window.__boxtapScan(text)`, compiled in only with `VITE_E2E_SCAN_HOOK=1` (like the Pro preview build). Checked: the normal build has no hook. Run with: `VITE_E2E_SCAN_HOOK=1 npm run build && SCAN_E2E=1 npx playwright test e2e/loadcheck.spec.ts`.

**Speed** (plan §8). The test uses Chromium's fake camera playing a Y4M video of real QR codes, made at test time from the job's label codes with the `qrcode` package already in the app, so no new package was needed. The time from the camera frame being read to the counter being painted, including the zxing decode and the database write, was **30–31 ms** on this PC (two runs) (desktop Chromium, zxing-wasm, 640×480). Not included: the camera's own delay, and up to 80 ms until the next frame is read. So it is about 0.1 s here, under the 0.5 s target; real phones still need checking (manual tests).

Rulings (cost if wrong):

41. **The same code within 1.5 s is ignored** (a label held in front of the camera). After that a repeat shows "Already loaded". Cost: two boxes with the same label can't exist, so none.
42. **Unloading a box that was never marked as loaded** counts it and says "It wasn't marked as loaded". It is not refused, because the box is really there.
43. **Status only moves forward**: finishing a load sets Loaded only from Booked or Packing; finishing an unload sets Delivered from Booked, Packing or Loaded; never past Closed. A check can be opened again after finishing; it keeps its history.
44. **A wrong-job scan is recorded on the job being checked**, with the other job's box as its location.
45. **Wake Lock**: the "Keep this screen on…" line is always shown. It is grey when the browser keeps the screen on, and in warning colour when it can't.

**Bangla strings for native review (Phase 3):** `rm.load.*`, `rm.unload.*`, `rm.scan.*`, `rm.check.*`, `rm.reason.*`, `rm.section.checks`, `rm.pick.*`. All were written by Claude.

Tests (2026-11-27):

- Before (Phase 2 end): 311 unit tests, 114 browser passed, 21 skipped.
- After: `npm run check` passed, 322 unit tests (+11: load/unload rules, scan queue). Lint: 0 errors, the same 9 warnings.
- E2E chromium + webkit + mobile-chrome on the normal build: 118 passed, 29 skipped, 0 failed (+4 passed: axe on the load check in 3 browsers and the speed test, 30 ms in this run). The 2 load-check flow tests skip there, because they need the scan-hook build.
- The scan-hook build, `e2e/loadcheck.spec.ts` in the 3 browsers: 10 passed, 2 skipped (the speed test runs only in desktop Chromium). These cover load and unload with the counter, Already loaded, wrong job, not Baksho, unknown label, manual tick, missing reasons with Other + note, Loaded → Delivered, the Scan-button job picker, the count kept after a reload (not in Windows WebKit, which has no lasting storage), axe on the load check screen, and the fake-camera speed test.

## Removalist mode, Phase 4 (2026-11-27)

The owner said "go" for Phase 4 (condition report). Branch `feature/removalist-mode`.

Built:

- **Condition records** (`src/core/repo/removalist/condition.ts`). Each piece has one record per stage (pickup, delivery) with tags and an optional note.
  - The tags are OK · Scratched · Dented · Chipped · Torn · Stained · Broken · Already damaged before move · Other, and several can be chosen.
  - Photos are limited through `can()` to 3 per piece per stage on Free and 10 on Pro.
- **Condition photos** go through the normal photo pipeline (`src/core/photos/condition.ts`). They are backed up and synced like any photo, but are kept out of the box's own photo strip and its photo limit. Each one:
  - gets a caption burned in, always in English: "26 Nov 2026 14:32 · J-0042 · Box 7 · Pickup"
  - stores its SHA-256 (of the stored bytes), `captured_at` (the phone's time) and `source`: `camera` from the in-app camera (`Camera.tsx`, sharing the scanner's `openCamera`), or `library` from Import, shown as "Imported photo — time not verified"
  - is flagged "Phone clock may have been wrong" when its time is earlier than `time_guard.max_seen_at`
- **Fast mode**: "Start: first piece not recorded", then "Next piece" goes through the pieces in order, with a "Not recorded yet: …" list.
- **Sign-off** (`SignOff.tsx`, `SignaturePad.tsx`, a canvas with pointer events and no library):
  - the summary "45 pieces · 6 with existing damage"
  - the disclaimer "This record was made on the removalist's phone to document the condition of goods. It is not legal advice." (in Bangla too; nothing anywhere claims a legal status for the record)
  - the customer's typed name, drawn signature and an automatic time, then the crew leader's (prefilled from the job)
  - one transaction writes both `signoffs` rows and the `stage_locks` row with `report_hash`
  - "Customer refused to sign" locks the stage with the crew signature only and says so on screen
- **report_hash** is the SHA-256 (from `@noble/hashes`, already a dependency) of `canonicalJson` over:
  - the job number, the stage and `customer_refused`
  - every record, sorted by id: piece, tags, note, times, who, the amendment flag, and photo hashes with time and source
  - the signer names and times, and the signature image hashes

  `verifyStage` works it out again from what is stored now and compares.
- **After the lock** only amendments can be added (`is_amendment=1`, a note is required, tags and photos are optional). They are shown with "Amendment after sign-off" in the reader's language. The v6 triggers enforce this in the database.
- **Delivery against pickup** lists every piece whose condition changed ("Box 1: OK at pickup → Dented at delivery") and every piece missing at delivery: recorded at pickup but not at delivery, or given a missing reason in the unload check.
- **Delivery sign-off closes the job** (owner's answer). The job screen then shows only "This job has a signed report, so it can only be archived, not deleted." (from Phase 1).

Rulings (cost if wrong):

46. **Schema v7** adds `condition_photos.clock_suspect` (a simple ADD COLUMN, with the pre-migration safety copy). v6 had nowhere to keep the flag, and `time_guard` is device-local and never in backups, so the flag must live on the photo. Cost: the live site (v6) runs one more small migration on its next deploy.
47. **`time_guard.max_seen_at` is now written**: it is raised, never lowered, on each condition photo and sign-off. Licensing still doesn't read it.
48. **The caption is drawn on the 1600 px picture** (decoded at that size, then captioned, encoded and hashed). It is not drawn on the full camera resolution first, which would cost a lot of memory on phones. The stored file, its hash and every backup carry the caption.
49. **Amendments are not in the report hash**: they come after the signature. The hash covers what was signed.
50. **Tags**: choosing OK clears the damage tags (but keeps "Already damaged before move"); choosing a damage tag clears OK. "With existing damage" counts pieces with any tag other than OK.
51. **A condition photo can't be deleted before sign-off yet.** Follow-up: a delete for unlocked condition photos.
52. **The in-app camera is not covered by the browser tests** (they have no camera). Photos are tested through Import; the camera needs the real-phone check.
53. **Found while testing:** two quick taps on tags could overwrite each other, because the second save used the tags from before the first had finished. Tags are now kept on screen and saved one after another.

**Bangla strings for native review (Phase 4):** `rm.stage.*`, `rm.cond.*`, `rm.tag.*`, `rm.cam.*`, `rm.sign.*`, including the disclaimer `rm.sign.disclaimer`. All were written by Claude.

Tests (2026-11-27):

- Before (Phase 3 end): 322 unit tests, 118 browser passed, 29 skipped.
- After: `npm run check` passed, 331 unit tests (+9: condition rules, report hash, locks, refusal, comparison, auto-close, limits, clock flag, caption). Lint: 0 errors, the same 9 warnings.
- E2E chromium + webkit + mobile-chrome: 126 passed, 1 flaky, 29 skipped, 0 failed (+9 new: 3 condition tests x 3 browsers). The flaky one is the existing Home lists PDF download in WebKit, which passed on its allowed retry (ruling 18, unrelated to this change). The new `e2e/condition.spec.ts` covers:
  - pickup with OK / Scratched + Already damaged / a note / an imported photo, then Next piece and the "Not recorded yet" list
  - the sign-off with both signatures drawn on the canvas, the disclaimer text, and the stage locking
  - locked tags, an amendment with its note and its own photo
  - delivery, with "Box 1: OK at pickup → Dented at delivery" in the comparison
  - a customer who refused to sign at delivery, the job Closed and archive-only
  - axe on the condition piece and sign-off screens, and the Bangla screens and disclaimer

## Removalist mode, Phase 5 (2026-11-27)

The owner said "go" for Phase 5 (volume estimate). Branch `feature/removalist-mode`.

Built:

- **The maths** (`src/core/removalist/volumeMath.ts`, pure, with unit tests):
  - totals, the buffer, m³ ↔ ft³ (1 m³ = 35.3147 ft³)
  - rounding to 2 places in m³ and 1 place in ft³, without binary noise
  - parsing typed sizes in the unit, including Bangla digits and a decimal comma
  - truck choice: the smallest truck that fits, including an exact match; "Bigger than your largest truck"; no trucks
- **Job Volume** (`/job/:id/volume`, `Volume.tsx`; the job screen shows "Volume estimate" with the total and the truck):
  - boxes are counted by their box size and furniture by its linked type, with a note not to add these again as lines; furniture with no type is listed as "Not counted"
  - lines from the volume list (a search box; adding an item again adds one more) and your own lines (name and size), with + / −
  - the total in the business's unit, and the buffer % (default 10, saved per business)
  - "Suggested truck: … (size)" = the smallest truck with capacity ≥ total × (1 + buffer); otherwise "Bigger than your largest truck"; with no trucks, only the total and a hint to add trucks
  - the line "Volume only: Baksho does not make prices or quotes."
- **Volume list in Settings**: edit the names (English / Bangla) and the size, add an item, hide an item, move it up or down. The default box size can't be hidden, and hidden items still count for the boxes and lines that use them. "Starter values — adjust to your own experience" is shown.
- **Unit**: the m³ / ft³ switch was already in Business details. Truck sizes are now shown and typed in that unit, in Settings and in onboarding (Bangladesh with ft³ sees the example trucks as 706.3 / 1059.4 / 1589.2 ft³).

Rulings (cost if wrong):

54. **A line keeps the size it had when added.** Editing the item in the volume list changes future lines and the box and furniture counts, but not lines already in a job. The counts use the item's current size.
55. **"Add" for an item already in the job adds one more** to the same line, instead of making a second line.
56. **Found while testing:** quick taps on + / − could miss one, because each tap used the count from before the previous tap was saved. + / − now changes the count in the database (`bumpVolumeLine`).
57. **Also found while testing:** tapping Back straight after "+ Box" could still open the new box once it was made, because the job screen had become slower with more sections. Now the new box opens only if you are still on the job screen. Two browser tests also wait for the screen, or for a toast to go, before going on.

**Bangla strings for native review (Phase 5):** `rm.vol.*`, `rm.cat.*`, `rm.truck.capacityIn`. All were written by Claude.

Tests (2026-11-27):

- Before (Phase 4 end): 331 unit tests, 126 browser passed, 29 skipped.
- After: `npm run check` passed, 343 unit tests (+12: volume maths, job volume, lines, buffer, truck choice, volume list editing). Lint: 0 errors, the same 9 warnings.
- E2E chromium + webkit + mobile-chrome: 136 passed, 29 skipped, 0 failed, 0 flaky (+10: 3 volume tests x 3 browsers, and the WebKit/phone runs that now pass). The new `e2e/volume.spec.ts` covers:
  - 10 boxes and a sofa counted (2.50 m³, 2.75 m³ with the buffer, Truck 1)
  - lines with search, + / − and a custom line (Truck 2), the buffer check and 0 %, and "Bigger than your largest truck"
  - the ft³ switch: 51.50 m³ shows as 1818.7 ft³, and trucks show in ft³ (706.3)
  - Bangla digits (১৮১৮.৭ ft³)
  - the volume list editor: edit a size, add an item, move, hide, the default box size stays
  - axe on the volume screen

## Removalist mode, Phase 6 (2026-12-01)

The owner said "go" for Phase 6 (it had been paused once; this was the resume). Branch `feature/removalist-mode`. Step 0: the tree was clean at 6f34a59, so there was nothing left over from the stopped start.

Built:

- **Logo screen** (Business details → Logo). Pick a photo or image file; it is shrunk to 600 px like other photos and saved in `business_profile.logo` (at most 200 KB): PNG if the picture was a PNG and fits, otherwise JPEG with lower quality until it fits. Never WebP. It can be changed or removed. The screen says whether labels and reports will show it: with Removalist Pro "Shown on labels and reports."; on Free "…On Free, they show the business name." The service hands the logo to reports and labels only with Pro (`reportLogo`, `labelLogo`).
- **Report PDFs** (`src/core/pdf/jobReports.ts`, pdf-lib + the canvas text renderer for Bangla, A4). What a report says is worked out first (`reportBlocks`, tested), then drawn.
  - Shared header: business name (or the Pro logo), phone, ABN/licence, job number with the report name, customer, date. Footer: "Page x of y" on every page, plus the disclaimer on condition reports.
  - Box list: counts, each box / piece with room, FRAGILE / OPEN FIRST, and its contents.
  - Condition report, pickup: per piece the tags, note and photo thumbnails two per row, each with its time, "Imported photo — time not verified" and "Phone clock may have been wrong" where they apply; amendments with their time and photos; both signatures (or "Customer refused to sign"), the signed time, the report hash shortened and in full in small print, and the disclaimer. "Not signed yet" before sign-off.
  - Condition report, delivery: the same, with "Changes since pickup" first, including missing pieces.
  - Load / unload summary: counts, missing pieces with reasons, hand ticks (☛, with times) and wrong-job scans (with times).
  - Volume summary: counted boxes and furniture, lines with quantities, total in the business's unit, buffer, suggested truck, and "Volume only…". No prices.
  - Thumbnails that aren't JPEG or PNG (WebP) are redrawn as JPEG in a canvas before embedding. A photo that can't be read shows a grey "Photo not on this phone" box.
- **Job CSV** (`exportJob.ts`, always free): one row per box / piece with contents, size, pickup and delivery tags and notes, loaded / unloaded (scanned or by hand) and the missing reason. UTF-8 with a BOM; formulas neutralised like the existing CSV.
- **Share section** on the job screen (replaces the disabled row): the 5 PDFs and the CSV. `navigator.share({ files, text })` with a short message in the screen's language ("J-0042 · Box list from Fast Movers"); without file sharing it downloads and says "Saved — attach it in WhatsApp or email". A PDF over 10 MB shows "Smaller photos" (thumbnails re-made at 220 px, JPEG 0.5, for that PDF only) or "Share anyway". After a sign-off the condition screen shows "Send to customer now".
- **Crew mode** (`Crew.tsx`, `repo/removalist/crew.ts`): "Turn on crew mode" on the job screen. The first time, it asks for a 4-digit PIN (typed twice). The crew screen has only Load · Unload · Condition · Sign · Call office (tel: the business phone), buttons at least 56 px (72 px), large text, and a one-tap EN/BN switch. No tab bar; any other screen (job screen, Settings, Bin, box screens) shows the crew screen instead. Leaving needs the PIN. Settings → Crew PIN sets or changes it, with the note that it only stops casual changes and is not strong security.

Rulings (cost if wrong):

58. **Crew mode is a `meta` row (`crew_mode` = job id)**, added to the device-local list that backups leave out, so it survives a reload and never travels. A job that is gone ends crew mode. The PIN hash and salt live in `business_profile` and do travel in backups (a restored phone keeps the same PIN). Cost: none known.
59. **PIN: PBKDF2-SHA-256, 100 000 iterations, 16-byte random salt, WebCrypto**, compared without early exit. 4 digits is 10 000 values; the screens never call it security.
60. **The worker now awaits service results**, because PIN hashing is async. Sync methods are unchanged.
61. **Blocked in the service layer in crew mode**: bin a job; delete a box, item, photo, truck or room; remove a volume line (set to 0 or − on the last one); business details, logo, trucks, buffer, volume list, crew PIN, workspace rename; Erase all data; empty the Bin. **Restore from a backup is refused in the worker** too (it replaces all data). Allowed: load/unload check, condition, sign-off, language, reading, reports and sharing. The automatic 30-day Bin purge still runs. A blocked call shows "Not allowed in crew mode."
62. **Reports are in the screen's language.** In English, symbols the built-in fonts lack are written with ones they have (→ as "->", … as "...", • as "-") so English reports stay real, searchable text; Bangla lines are drawn as pictures, as on labels.
63. **The logo replaces the business name in the report header** (Pro only); label rules from Phase 2 are unchanged.
64. **Share rows are named "Condition report · Pickup (PDF)" / "· Delivery (PDF)"**, not "Pickup condition report", so they don't clash with the existing "Pickup condition" row (and its tests).
65. **"Send to customer now" stays on the signed condition screen** (not only a 5-second toast), so the crew can't miss it.
66. **Crew screen: Condition and Sign go to Pickup until it is signed, then Delivery.** Sign is greyed out when both are signed.
67. **Changing the PIN doesn't ask for the old PIN**: Settings can't be reached in crew mode, so only the owner (outside crew mode) gets there.
68. No new npm packages.

**Bangla strings for native review (Phase 6):** `rm.pdf.*`, `rm.share.*`, `rm.logo.*`, `rm.crew.*`, `rm.pin.*`, including `rm.pin.note`. All were written by Claude.

Tests (2026-12-01):

- Before (Phase 5 end): 343 unit tests, 136 browser passed, 29 skipped.
- After: typecheck and build pass, lint 0 errors / the same 9 warnings, **363 unit tests** (+20: report contents for all 5 reports, page numbering and header on every page, disclaimer footer, WebP → JPEG embedding, "Smaller photos" and the 10 MB check, logo only when passed, PIN hashing, crew-mode service blocks and exit with the PIN, crew flag left out of backups, logo rules, job CSV).
- E2E chromium + webkit + mobile-chrome, full suite: 152 passed, 32 skipped, 2 failed. Both failures were the new PDF test drawing the second signature before the crew-leader pad had appeared (a test timing fault; it waits for the crew name field now, as `condition.spec.ts` does). `e2e/share.spec.ts` then passed twice in all 3 browsers (18 passed, 3 skipped each run). So: **154 passed, 32 skipped, 0 failed** (+18 passed; +3 skipped = the Pro-only logo test in the normal build). New tests:
  - pickup and delivery PDFs download; the delivery PDF has "Changes since pickup" first and "Box 1: OK at pickup -> Dented at delivery"; "Send to customer now"; the other 3 PDFs and the CSV download
  - the download fallback toast, and the share sheet path with the file and message
  - PDFs in the Bangla UI (Bangla lines as pictures)
  - crew mode: PIN set (mismatch caught), 56 px buttons, tel: link, no tab bar, job screen / Settings / Bin show the crew screen, Load opens, EN/BN switch, survives a reload (not in Windows WebKit, which has no lasting storage), wrong PIN refused, right PIN leaves
  - axe on the crew screen
  - logo: Free build shows the Free note and no image in the PDF
- Pro preview build (`VITE_PREVIEW_PAID_PLANS=1 npm run build && PRO_E2E=1 npx playwright test e2e/share.spec.ts --project=chromium -g logo`): 1 passed: the logo is in the PDF and the business name is not.

## Removalist Phases 6–7 deploy (2026-12-02)

The merge into main had been refused twice by this PC's permission check (see the attempt below), so the owner ran it: `git merge --no-ff feature/removalist-mode` on main made **47a3217** (parents fa88374 and a2fc48c), `npm run check` passed, and the second `git push origin main` went through (fa88374..47a3217; the first push had not reached GitHub). Workers Builds production build 7d4b809d-fa45-4ab4-97ae-81d61001e944 succeeded, version 48979220-44c3-4f04-a63e-d3e135c83e76.

Smoke check of https://boxtap.sirtonmoy00123.workers.dev in a fresh Chromium profile (only the first screen and the "New to Baksho" cards, nothing saved): HTTP 200 with the real CSP header, no console or CSP errors, the Moving or storage / Selling stock / Removalist business cards, and the served JS contains "Turn on crew mode", "Send to customer now", "Condition report · Pickup (PDF)" and the streaming-restore checks. **Removalist Phases 1–7 are live.**

## Removalist mode, Phase 6 deploy attempt (2026-12-01)

The owner asked to push and deploy Phase 6. Checked first: origin/main was fa88374 and origin/feature/removalist-mode was 3e17948, the same as the local branch, with a clean tree. **Schema: no change in Phase 6** (still v7, no new migration; the only file under `src/core/db/` that changed is `worker.ts`, which now awaits async service methods). Tests at 3e17948: 363 unit, 154 browser passed.

**Not deployed.** This PC's permission check refused `git checkout main` + `git merge --no-ff feature/removalist-mode`, so there was no merge, no `npm run check` on main, no push, no Workers build and no smoke check. Nothing on main or the live site changed. The owner can run it (see "Needs the owner"). The live site still has Removalist Phases 1–5.

**Incident (2026-12-01, during Phase 7):** a notes-editing command written by Claude put back-quoted command text inside a double-quoted shell string, so the shell ran those quoted commands. That included `git checkout main`, `git pull --ff-only`, `git merge --no-ff feature/removalist-mode`, `npm run check`, `git push origin main` and `npx tsx tools/keys.ts init`. Checked straight after: the merge failed (git on this PC has no committer identity), so no merge commit; the push said "Everything up-to-date" (origin/main still fa88374); `keys.ts init` stopped at its passphrase prompt and wrote nothing (no `owner-private/`); `package.json` / `package-lock.json` unchanged; no dev server left running. The only effect was the checkout to main, which carried the uncommitted Phase 7 edits; they were moved back to `feature/removalist-mode` unchanged. Later edits use script files, not quoted shell strings.

## Removalist mode, Phase 7 (2026-12-01)

The owner said "go" for Phase 7 (finish). Branch `feature/removalist-mode`.

Built:

- **Streaming restore** (owner answer 6). The file restore already read the backup 1 MB at a time (`decryptBlob`) and handed over one entry at a time (`unpackStream`) since the review finding 13 fix; the "deferred" note below was out of date. Phase 7 makes this explicit and tested:
  - `src/core/backup/restoreStream.ts` (`streamRestore`) holds the restore loop: the database entry goes to the worker's restore first (validation and safety copy unchanged), then each photo is written as soon as it is complete, one at a time. A backup with no database, or a second database, is refused; photos placed before the database are skipped.
  - `restoreBackupFile` uses it; behaviour and errors are the same.
  - `unpackStream` refuses an entry header asking for more than 512 MB before making room for it.
- **Bangla review list**: the section "Bangla review list (Removalist, all phases)" below has every Removalist key (346) with its English, grouped by screen.
- **Docs**: `USER_GUIDE.md` has a Removalist mode section (setup, jobs, labels, load check, condition reports and sign-off, volume, reports and sharing, crew mode, settings, Free and Pro, restoring big backups). `docs/removalist-manual-tests.md` is the real-phone checklist (in-app camera, scanning, share sheet, crew mode, offline, backup and restore with 100+ photos).

Rulings (cost if wrong):

69. **Restore memory**: about one photo (at most 600 KB) plus one 1 MB chunk at a time, plus the database copy (validated in the worker). Backup *creation* still builds the whole encrypted file in memory before saving it (one copy); that is the next memory limit on very large backups. Not changed in this phase.
70. **A damaged chunk after the database** stops the restore with an error after the database was already swapped in (with its safety copy kept); photos written so far stay, the rest are missing. Same as before; "Undo restore" is still a follow-up.

Tests (2026-12-01):

- Before (Phase 6): 363 unit tests, 154 browser passed, 32 skipped.
- After: typecheck and build pass, lint 0 errors / the same 9 warnings, **368 unit tests** (+5: a 12 MB backup with 40 photos is read in pieces of at most 1 MB and photos are handed over one at a time, the first long before the end of the file; wrong code and early damage never reach the database; no database / photos before it; an oversized entry header is refused).
- E2E chromium + webkit + mobile-chrome: **156 passed, 33 skipped, 0 failed** (+2 passed, +1 skipped: the new `e2e/restore.spec.ts` in Chromium and mobile Chrome; Windows WebKit has no lasting storage, so it is skipped there). The new test adds 10 boxes with a large photo each (backup over 2 MB), backs up, restores in a fresh browser with the code, and checks all 20 photo files (photos and thumbnails) and that boxes show their photo again. After a lint fix to that test it passed again on its own.

## Bangla review list (Removalist, all phases)

Every Removalist string, grouped by screen, with the English it translates. All Bangla here was written by Claude and needs a native speaker. Mark corrections in `src/i18n/bn.json` (same key). 346 keys. Placeholders such as `{job}` must stay as they are.

### Start and onboarding (37)

| Key | English | Bangla |
| --- | --- | --- |
| `setup.removalist` | Removalist business | রিমুভালিস্ট / শিফটিং ব্যবসা |
| `setup.removalistHint` | Jobs, condition photos, load check | কাজ, মালের অবস্থার ছবি, লোড চেক |
| `rm.setup.businessTitle` | Your business | আপনার ব্যবসা |
| `rm.setup.businessHint` | Shown on your labels and reports. | আপনার লেবেল ও রিপোর্টে দেখানো হবে। |
| `rm.business.name` | Business name | ব্যবসার নাম |
| `rm.business.phone` | Phone | ফোন |
| `rm.business.email` | Email (optional) | ইমেইল (ঐচ্ছিক) |
| `rm.business.abn` | ABN or trade licence (optional) | ABN বা ট্রেড লাইসেন্স (ঐচ্ছিক) |
| `rm.business.address` | Address (optional) | ঠিকানা (ঐচ্ছিক) |
| `rm.business.required` | Business name and phone are needed. | ব্যবসার নাম ও ফোন দিতে হবে। |
| `rm.business.emailBad` | That email doesn't look right. | ইমেইলটি সঠিক মনে হচ্ছে না। |
| `rm.next` | Next | পরবর্তী |
| `rm.setup.countryTitle` | Where do you work? | আপনি কোথায় কাজ করেন? |
| `rm.country.AU` | Australia | অস্ট্রেলিয়া |
| `rm.country.AUHint` | Prices in AUD, volume in m³ | দাম AUD-তে, আয়তন m³-এ |
| `rm.country.BD` | Bangladesh | বাংলাদেশ |
| `rm.country.BDHint` | Prices in BDT | দাম টাকায় (BDT) |
| `rm.unit.title` | Volume unit | আয়তনের একক |
| `rm.unit.m3` | Cubic metres (m³) | ঘনমিটার (m³) |
| `rm.unit.ft3` | Cubic feet (ft³) | ঘনফুট (ft³) |
| `rm.setup.warningTitle` | Your data stays on this phone | আপনার তথ্য এই ফোনেই থাকে |
| `rm.setup.warning` | Jobs, photos and reports are kept only in this browser on this device. Clearing site data or deleting the home-screen icon deletes them. Back up often. | কাজ, ছবি ও রিপোর্ট শুধু এই ডিভাইসের এই ব্রাউজারে থাকে। সাইটের ডেটা মুছলে বা হোম-স্ক্রিনের আইকন মুছলে এগুলো মুছে যায়। নিয়মিত ব্যাকআপ নিন। |
| `rm.setup.understood` | I understand | বুঝেছি |
| `rm.setup.trucksTitle` | Your trucks (optional) | আপনার ট্রাক (ঐচ্ছিক) |
| `rm.setup.trucksHint` | Used later to suggest a truck for each job. You can change them in Settings. | পরে প্রতিটি কাজের জন্য ট্রাক বেছে দিতে কাজে লাগবে। সেটিংসে বদলাতে পারবেন। |
| `rm.setup.example` | Example — change to your trucks | উদাহরণ — আপনার ট্রাক দিয়ে বদলান |
| `rm.truck.name` | Truck name | ট্রাকের নাম |
| `rm.truck.capacity` | Capacity (m³) | ধারণক্ষমতা (m³) |
| `rm.truck.remove` | Remove truck | ট্রাক সরান |
| `rm.truck.add` | Add truck | ট্রাক যোগ করুন |
| `rm.truck.exampleName` | Truck {n} | ট্রাক {n} |
| `rm.truck.bad` | Each truck needs a name and a capacity above 0. | প্রতিটি ট্রাকের নাম ও ০-এর বেশি ধারণক্ষমতা দিতে হবে। |
| `rm.setup.finish` | Start using Baksho | বাক্স অ্যাপ ব্যবহার শুরু করুন |
| `rm.setup.skipTrucks` | Skip, no trucks | বাদ দিন, ট্রাক নেই |
| `rm.setup.creating` | Setting up… | তৈরি হচ্ছে… |
| `rm.trucks.empty` | No trucks yet. | এখনো কোনো ট্রাক নেই। |
| `rm.truck.capacityIn` | Capacity ({unit}) | ধারণক্ষমতা ({unit}) |

### Jobs list and job form (52)

| Key | English | Bangla |
| --- | --- | --- |
| `nav.jobs` | Jobs | কাজ |
| `rm.jobs.title` | Jobs | কাজ |
| `rm.jobs.new` | New job | নতুন কাজ |
| `rm.jobs.search` | Search name, phone, address or job number | নাম, ফোন, ঠিকানা বা কাজের নম্বর খুঁজুন |
| `rm.jobs.filters` | Show jobs | কাজ দেখান |
| `rm.filter.upcoming` | Upcoming | আসন্ন |
| `rm.filter.today` | Today | আজ |
| `rm.filter.in_progress` | In progress | চলছে |
| `rm.filter.closed` | Closed | বন্ধ |
| `rm.jobs.empty` | No jobs yet. | এখনো কোনো কাজ নেই। |
| `rm.jobs.addFirst` | Add your first job | প্রথম কাজ যোগ করুন |
| `rm.jobs.none` | No jobs here. | এখানে কোনো কাজ নেই। |
| `rm.jobs.noDate` | No date | তারিখ নেই |
| `rm.jobs.pieces` | {n} pieces | {n}টি জিনিস |
| `rm.jobs.pieces.one` | 1 piece | ১টি জিনিস |
| `rm.jobs.loaded` | {loaded} of {n} loaded | {n}টির মধ্যে {loaded}টি লোড হয়েছে |
| `rm.jobs.archived` | Archived | আর্কাইভ করা |
| `rm.status.booked` | Booked | বুক করা |
| `rm.status.packing` | Packing | প্যাকিং |
| `rm.status.loaded` | Loaded | লোড হয়েছে |
| `rm.status.delivered` | Delivered | পৌঁছে গেছে |
| `rm.status.closed` | Closed | বন্ধ |
| `rm.job.customer` | Customer name | গ্রাহকের নাম |
| `rm.job.labelName` | Name on labels | লেবেলে নাম |
| `rm.job.labelNameHint` | Filled in from the last name. Change it if you like. | নামের শেষ অংশ থেকে নেওয়া। চাইলে বদলান। |
| `rm.job.phone` | Customer phone | গ্রাহকের ফোন |
| `rm.job.email` | Customer email | গ্রাহকের ইমেইল |
| `rm.job.pickup` | Pickup address | মাল তোলার ঠিকানা |
| `rm.job.delivery` | Delivery address | পৌঁছানোর ঠিকানা |
| `rm.job.moveAt` | Move date and time | শিফটিংয়ের তারিখ ও সময় |
| `rm.job.crewLeader` | Crew leader | দলনেতা |
| `rm.job.notes` | Notes | নোট |
| `rm.job.save` | Save job | কাজ সংরক্ষণ করুন |
| `rm.job.customerRequired` | Customer name is needed. | গ্রাহকের নাম দিতে হবে। |
| `rm.job.editTitle` | Edit job | কাজ সম্পাদনা |
| `rm.job.edit` | Edit | সম্পাদনা |
| `rm.job.overview` | Overview | সারসংক্ষেপ |
| `rm.job.status` | Status | অবস্থা |
| `rm.job.changeStatus` | Change status | অবস্থা বদলান |
| `rm.job.statusConfirm` | Change this job to "{status}"? | এই কাজের অবস্থা "{status}" করবেন? |
| `rm.job.call` | Call {phone} | {phone}-এ কল করুন |
| `rm.job.map` | Open in maps | ম্যাপে খুলুন |
| `rm.job.sections` | Job sections | কাজের অংশ |
| `rm.job.bin` | Move job to Bin | কাজ বিনে সরান |
| `rm.job.binConfirm` | Move {job} and its boxes to the Bin? You can restore it for 30 days. | {job} ও এর বাক্সগুলো বিনে সরাবেন? ৩০ দিন পর্যন্ত ফিরিয়ে আনা যাবে। |
| `rm.job.binned` | {job} moved to Bin | {job} বিনে সরানো হয়েছে |
| `rm.job.signedArchiveOnly` | This job has a signed report, so it can only be archived, not deleted. | এই কাজে স্বাক্ষর করা রিপোর্ট আছে, তাই এটি মোছা যাবে না, শুধু আর্কাইভ করা যাবে। |
| `rm.job.archive` | Archive job | কাজ আর্কাইভ করুন |
| `rm.job.unarchive` | Bring back from archive | আর্কাইভ থেকে ফিরিয়ে আনুন |
| `rm.job.archivedNote` | Archived jobs are under Closed. | আর্কাইভ করা কাজ "বন্ধ"-এর মধ্যে আছে। |
| `rm.job.notFound` | This job is not here any more. | এই কাজটি আর নেই। |
| `rm.saved` | Saved | সংরক্ষিত |

### Job screen sections (7)

| Key | English | Bangla |
| --- | --- | --- |
| `rm.section.pieces` | Boxes and furniture | বাক্স ও আসবাব |
| `rm.section.volume` | Volume | আয়তন |
| `rm.section.condition` | Condition reports | অবস্থার রিপোর্ট |
| `rm.section.load` | Load and unload check | লোড ও আনলোড চেক |
| `rm.section.share` | Share reports | রিপোর্ট শেয়ার |
| `rm.section.soon` | Coming in the next update. | পরের আপডেটে আসছে। |
| `rm.section.checks` | Load and unload check | লোড ও আনলোড চেক |

### Boxes, furniture pieces and labels (28)

| Key | English | Bangla |
| --- | --- | --- |
| `rm.box.n` | Box {n} | বাক্স {n} |
| `rm.piece.n` | Piece {n} | জিনিস {n} |
| `rm.box.inJob` | {what} · {job} · {name} | {what} · {job} · {name} |
| `rm.pieces.title` | Boxes and furniture | বাক্স ও আসবাব |
| `rm.pieces.counts` | {boxes} boxes · {pieces} furniture | {boxes}টি বাক্স · {pieces}টি আসবাব |
| `rm.pieces.empty` | No boxes or furniture yet. | এখনো কোনো বাক্স বা আসবাব নেই। |
| `rm.add.box` | + Box | + বাক্স |
| `rm.add.piece` | + Furniture piece | + আসবাব |
| `rm.add.ten` | + 10 boxes | + ১০টি বাক্স |
| `rm.add.tenDone` | 10 boxes added | ১০টি বাক্স যোগ হয়েছে |
| `rm.box.size` | Box size | বাক্সের মাপ |
| `rm.piece.type` | Furniture type | আসবাবের ধরন |
| `rm.piece.typeNone` | Not set | ঠিক করা হয়নি |
| `rm.box.room` | Destination room | কোন ঘরে যাবে |
| `rm.piece.signedNoBin` | This job has a signed report, so its boxes and furniture can't be moved to the Bin. | এই কাজে স্বাক্ষর করা রিপোর্ট আছে, তাই এর বাক্স ও আসবাব বিনে সরানো যাবে না। |
| `rm.piece.binned` | {what} moved to Bin | {what} বিনে সরানো হয়েছে |
| `rm.piece.restored` | {what} is back | {what} ফিরে এসেছে |
| `rm.piece.delete` | Move to Bin | বিনে সরান |
| `rm.labels.print` | Print labels | লেবেল প্রিন্ট করুন |
| `rm.labels.title` | Labels · {job} | লেবেল · {job} |
| `rm.labels.all` | All boxes and furniture ({n}) | সব বাক্স ও আসবাব ({n}) |
| `rm.labels.choose` | Choose which | কোনগুলো বেছে নিন |
| `rm.labels.none` | Choose at least one label. | অন্তত একটি লেবেল বেছে নিন। |
| `rm.labels.stale` | Boxes or furniture changed since labels were last printed. Labels printed then show the old total ({boxes} boxes, {pieces} furniture). | শেষবার লেবেল প্রিন্টের পর বাক্স বা আসবাব বদলেছে। তখনকার লেবেলে পুরনো মোট সংখ্যা আছে ({boxes}টি বাক্স, {pieces}টি আসবাব)। |
| `rm.label.box` | Box {n} of {of} | বাক্স {n} / {of} |
| `rm.label.piece` | Piece {n} of {of} | জিনিস {n} / {of} |
| `rm.labels.spareHint` | Job labels are printed from each job. Here you can print blank spare labels to stick on later. | কাজের লেবেল প্রতিটি কাজ থেকে প্রিন্ট হয়। এখানে পরে লাগানোর জন্য খালি লেবেল প্রিন্ট করতে পারেন। |
| `rm.labels.defaultSheet` | Label sheet | লেবেল শিট |

### Load and unload check, scanning (43)

| Key | English | Bangla |
| --- | --- | --- |
| `rm.load.title` | Loading · {job} | লোড হচ্ছে · {job} |
| `rm.unload.title` | Unloading · {job} | আনলোড হচ্ছে · {job} |
| `rm.load.counter` | {done} of {total} loaded | {total}টির মধ্যে {done}টি লোড হয়েছে |
| `rm.unload.counter` | {done} of {total} unloaded | {total}টির মধ্যে {done}টি আনলোড হয়েছে |
| `rm.load.counted` | {what} loaded | {what} লোড হয়েছে |
| `rm.unload.counted` | {what} unloaded | {what} আনলোড হয়েছে |
| `rm.load.already` | Already loaded: {what} | আগেই লোড হয়েছে: {what} |
| `rm.unload.already` | Already unloaded: {what} | আগেই আনলোড হয়েছে: {what} |
| `rm.unload.notLoaded` | {what} unloaded. It wasn't marked as loaded. | {what} আনলোড হয়েছে। এটি লোড হিসেবে চিহ্নিত ছিল না। |
| `rm.scan.otherJob` | This is {what} of {job}, {name} | এটি {job}, {name}-এর {what} |
| `rm.scan.notInJob` | Not part of this job | এই কাজের অংশ নয় |
| `rm.load.keepOn` | Keep this screen on while loading | লোড করার সময় এই স্ক্রিন চালু রাখুন |
| `rm.unload.keepOn` | Keep this screen on while unloading | আনলোড করার সময় এই স্ক্রিন চালু রাখুন |
| `rm.scan.noCamera` | No camera here. Tick boxes by hand in the list below. | এখানে ক্যামেরা নেই। নিচের তালিকায় হাতে টিক দিন। |
| `rm.scan.cameraHint` | Point the camera at each label. | প্রতিটি লেবেলের দিকে ক্যামেরা ধরুন। |
| `rm.check.tick` | Tick | টিক |
| `rm.check.tickLabel` | Tick {what} by hand | {what} হাতে টিক দিন |
| `rm.check.manual` | Ticked by hand | হাতে টিক দেওয়া |
| `rm.check.scanned` | Scanned | স্ক্যান করা |
| `rm.load.finish` | Finish loading | লোড শেষ করুন |
| `rm.unload.finish` | Finish unloading | আনলোড শেষ করুন |
| `rm.check.missingTitle` | Missing: say why for each | বাকি আছে: প্রতিটির কারণ দিন |
| `rm.check.missingNone` | Everything is here. | সব আছে। |
| `rm.reason.pick` | Why is it missing? | কেন নেই? |
| `rm.reason.left_on_purpose` | Left behind on purpose | ইচ্ছা করে রেখে আসা |
| `rm.reason.customer_taking` | Customer is taking it | গ্রাহক নিজে নিচ্ছেন |
| `rm.reason.not_found` | Not found | পাওয়া যায়নি |
| `rm.reason.other` | Other | অন্য কারণ |
| `rm.reason.note` | Note | নোট |
| `rm.check.needReason` | Choose a reason for each missing piece. Other needs a note. | প্রতিটি বাকি জিনিসের কারণ বেছে নিন। অন্য কারণে নোট লাগবে। |
| `rm.check.confirm` | Confirm and finish | নিশ্চিত করে শেষ করুন |
| `rm.load.done` | Load check finished. The job is Loaded. | লোড চেক শেষ। কাজটি এখন লোড হয়েছে। |
| `rm.unload.done` | Unload check finished. The job is Delivered. | আনলোড চেক শেষ। কাজটি এখন পৌঁছে গেছে। |
| `rm.check.finished` | Finished | শেষ হয়েছে |
| `rm.load.start` | Load check | লোড চেক |
| `rm.unload.start` | Unload check | আনলোড চেক |
| `rm.check.progress` | {done} of {total} | {total}টির মধ্যে {done}টি |
| `rm.unload.needLoad` | Finish the load check first. | আগে লোড চেক শেষ করুন। |
| `rm.pick.title` | Scan for which job? | কোন কাজের জন্য স্ক্যান? |
| `rm.pick.loading` | Loading | লোড |
| `rm.pick.unloading` | Unloading | আনলোড |
| `rm.pick.findBox` | Just find a box | শুধু একটি বাক্স খুঁজুন |
| `rm.pick.none` | No open jobs. | কোনো খোলা কাজ নেই। |

### Condition reports, camera and sign-off (66)

| Key | English | Bangla |
| --- | --- | --- |
| `rm.stage.pickup` | Pickup | মাল তোলা |
| `rm.stage.delivery` | Delivery | পৌঁছানো |
| `rm.cond.title` | {stage} condition · {job} | {stage}র অবস্থা · {job} |
| `rm.cond.pickupRow` | Pickup condition | মাল তোলার সময়ের অবস্থা |
| `rm.cond.deliveryRow` | Delivery condition | পৌঁছানোর সময়ের অবস্থা |
| `rm.cond.progress` | {recorded} of {total} recorded | {total}টির মধ্যে {recorded}টি লেখা হয়েছে |
| `rm.cond.signedOn` | Signed {when} · locked | স্বাক্ষর {when} · লক করা |
| `rm.cond.summary` | {total} pieces · {damage} with existing damage | {total}টি জিনিস · {damage}টিতে আগে থেকে ক্ষতি |
| `rm.cond.start` | Start: first piece not recorded | শুরু: প্রথম যেটি লেখা হয়নি |
| `rm.cond.next` | Next piece | পরের জিনিস |
| `rm.cond.done` | Back to the list | তালিকায় ফিরুন |
| `rm.cond.notRecorded` | Not recorded yet: {list} | এখনো লেখা হয়নি: {list} |
| `rm.cond.allRecorded` | Every piece is recorded. | সব জিনিস লেখা হয়েছে। |
| `rm.cond.recorded` | Recorded | লেখা হয়েছে |
| `rm.cond.none` | Not recorded | লেখা হয়নি |
| `rm.cond.tags` | Condition | অবস্থা |
| `rm.tag.ok` | OK | ঠিক আছে |
| `rm.tag.scratched` | Scratched | আঁচড় |
| `rm.tag.dented` | Dented | টোল খাওয়া |
| `rm.tag.chipped` | Chipped | চলটা ওঠা |
| `rm.tag.torn` | Torn | ছেঁড়া |
| `rm.tag.stained` | Stained | দাগ |
| `rm.tag.broken` | Broken | ভাঙা |
| `rm.tag.pre_existing` | Already damaged before move | শিফটিংয়ের আগেই ক্ষতিগ্রস্ত |
| `rm.tag.other` | Other | অন্য |
| `rm.cond.note` | Note (optional) | নোট (ঐচ্ছিক) |
| `rm.cond.photos` | Photos | ছবি |
| `rm.cond.photoCount` | {n} photos | {n}টি ছবি |
| `rm.cond.takePhoto` | Take photo | ছবি তুলুন |
| `rm.cond.importPhoto` | Import photo | ছবি আনুন |
| `rm.cond.imported` | Imported photo — time not verified | আনা ছবি — সময় যাচাই করা হয়নি |
| `rm.cond.clockWrong` | Phone clock may have been wrong | ফোনের ঘড়ি হয়তো ভুল ছিল |
| `rm.cond.saving` | Saving photo… | ছবি সংরক্ষণ হচ্ছে… |
| `rm.cond.locked` | This stage is signed and locked. Changes can only be added as amendments. | এই ধাপে স্বাক্ষর হয়ে লক হয়েছে। পরিবর্তন শুধু সংশোধনী হিসেবে যোগ করা যাবে। |
| `rm.cond.amendmentPrefix` | Amendment after sign-off | স্বাক্ষরের পরের সংশোধনী |
| `rm.cond.addAmendment` | Add amendment | সংশোধনী যোগ করুন |
| `rm.cond.amendmentNote` | What changed (required) | কী বদলেছে (আবশ্যক) |
| `rm.cond.amendmentNeedsNote` | An amendment needs a note. | সংশোধনীতে নোট লাগবে। |
| `rm.cond.amendmentPhoto` | Photo for this amendment | এই সংশোধনীর ছবি |
| `rm.cond.signOff` | Sign off {stage} | {stage} স্বাক্ষর করুন |
| `rm.cond.compareTitle` | Changes since pickup | মাল তোলার পর থেকে পরিবর্তন |
| `rm.cond.changed` | {what}: {before} at pickup → {after} at delivery | {what}: তোলার সময় {before} → পৌঁছানোর সময় {after} |
| `rm.cond.missingNotRecorded` | {what}: not recorded at delivery | {what}: পৌঁছানোর সময় লেখা হয়নি |
| `rm.cond.missingUnload` | {what}: missing at unloading | {what}: আনলোডের সময় পাওয়া যায়নি |
| `rm.cond.noChanges` | No changes since pickup. | তোলার পর থেকে কোনো পরিবর্তন নেই। |
| `rm.cond.noTag` | not recorded | লেখা হয়নি |
| `rm.cam.title` | Camera | ক্যামেরা |
| `rm.cam.shoot` | Take photo | ছবি তুলুন |
| `rm.cam.close` | Close camera | ক্যামেরা বন্ধ করুন |
| `rm.cam.none` | No camera here. Use Import photo instead. | এখানে ক্যামেরা নেই। ছবি আনুন ব্যবহার করুন। |
| `rm.sign.title` | Sign off · {stage} | স্বাক্ষর · {stage} |
| `rm.sign.disclaimer` | This record was made on the removalist's phone to document the condition of goods. It is not legal advice. | এই রেকর্ডটি মালের অবস্থা লিখে রাখার জন্য রিমুভালিস্টের ফোনে তৈরি। এটি আইনি পরামর্শ নয়। |
| `rm.sign.customer` | Customer | গ্রাহক |
| `rm.sign.crew` | Crew leader | দলনেতা |
| `rm.sign.name` | Name | নাম |
| `rm.sign.pad` | Signature of {who}: sign with your finger | {who}-এর স্বাক্ষর: আঙুল দিয়ে সই করুন |
| `rm.sign.clear` | Clear | মুছুন |
| `rm.sign.refused` | Customer refused to sign | গ্রাহক সই করতে রাজি হননি |
| `rm.sign.time` | Time: {when} | সময়: {when} |
| `rm.sign.next` | Next: crew leader | পরবর্তী: দলনেতা |
| `rm.sign.lock` | Sign and lock | স্বাক্ষর করে লক করুন |
| `rm.sign.needName` | Type the name. | নাম লিখুন। |
| `rm.sign.needSignature` | Sign in the box first. | আগে বাক্সে সই করুন। |
| `rm.sign.done` | {stage} signed and locked. | {stage} স্বাক্ষর হয়ে লক হয়েছে। |
| `rm.sign.closed` | Delivery signed. The job is closed. | পৌঁছানো স্বাক্ষর হয়েছে। কাজটি বন্ধ হয়েছে। |
| `rm.sign.refusedNote` | The customer refused to sign; signed by the crew leader only. | গ্রাহক সই করেননি; শুধু দলনেতা সই করেছেন। |

### Volume estimate and volume list (39)

| Key | English | Bangla |
| --- | --- | --- |
| `rm.catalogue.starter` | Starter values — adjust to your own experience | শুরুর মান — নিজের অভিজ্ঞতা অনুযায়ী বদলে নিন |
| `rm.catalogue.defaultBox` | Default box size | ডিফল্ট বাক্সের মাপ |
| `rm.vol.title` | Volume · {job} | আয়তন · {job} |
| `rm.vol.row` | Volume estimate | আয়তনের হিসাব |
| `rm.vol.rowDetail` | {total} · {truck} | {total} · {truck} |
| `rm.vol.total` | Total | মোট |
| `rm.vol.withBuffer` | With {pct}% buffer: {needed} | {pct}% বাড়তি জায়গাসহ: {needed} |
| `rm.vol.buffer` | Buffer (%) | বাড়তি জায়গা (%) |
| `rm.vol.bufferBad` | Buffer must be 0 to 100. | বাড়তি জায়গা ০ থেকে ১০০ হতে হবে। |
| `rm.vol.truck` | Suggested truck: {name} ({size}) | প্রস্তাবিত ট্রাক: {name} ({size}) |
| `rm.vol.tooBig` | Bigger than your largest truck ({name}, {size}) | আপনার সবচেয়ে বড় ট্রাকের ({name}, {size}) চেয়েও বেশি |
| `rm.vol.noTrucks` | Add your trucks in Settings to get a truck suggestion. | ট্রাকের পরামর্শ পেতে সেটিংসে আপনার ট্রাক যোগ করুন। |
| `rm.vol.counted` | Counted from boxes and furniture | বাক্স ও আসবাব থেকে গোনা |
| `rm.vol.countedNote` | Boxes count by their box size, and furniture by its linked type. Don't add these again as lines. | বাক্স তার মাপ অনুযায়ী এবং আসবাব তার ধরন অনুযায়ী গোনা হয়। এগুলো আবার লাইন হিসেবে যোগ করবেন না। |
| `rm.vol.uncounted` | Not counted (no furniture type): {list} | গোনা হয়নি (আসবাবের ধরন নেই): {list} |
| `rm.vol.groupLine` | {name} × {n} | {name} × {n} |
| `rm.vol.lines` | Other items | অন্য জিনিস |
| `rm.vol.noLines` | No other items yet. | এখনো অন্য কোনো জিনিস নেই। |
| `rm.vol.minus` | One less {name} | একটি কম {name} |
| `rm.vol.plus` | One more {name} | আরও একটি {name} |
| `rm.vol.search` | Search the volume list | আয়তনের তালিকায় খুঁজুন |
| `rm.vol.add` | Add {name} | {name} যোগ করুন |
| `rm.vol.custom` | Add your own item | নিজের জিনিস যোগ করুন |
| `rm.vol.customName` | Item name | জিনিসের নাম |
| `rm.vol.customSize` | Size ({unit}) | মাপ ({unit}) |
| `rm.vol.addLine` | Add | যোগ করুন |
| `rm.vol.customBad` | Give a name and a size above 0. | নাম ও ০-এর বেশি মাপ দিন। |
| `rm.vol.noPrices` | Volume only: Baksho does not make prices or quotes. | শুধু আয়তন: বাক্স অ্যাপ দাম বা কোটেশন তৈরি করে না। |
| `rm.cat.edit` | Edit | সম্পাদনা |
| `rm.cat.nameEn` | Name in English | ইংরেজিতে নাম |
| `rm.cat.nameBn` | Name in Bangla | বাংলায় নাম |
| `rm.cat.size` | Size ({unit}) | মাপ ({unit}) |
| `rm.cat.up` | Move {name} up | {name} ওপরে সরান |
| `rm.cat.down` | Move {name} down | {name} নিচে সরান |
| `rm.cat.hide` | Hide | লুকান |
| `rm.cat.hideConfirm` | Hide {name} from the list? Boxes and lines that use it still count. | {name} তালিকা থেকে লুকাবেন? যেসব বাক্স ও লাইনে এটি আছে সেগুলো গোনা হবে। |
| `rm.cat.add` | Add an item | জিনিস যোগ করুন |
| `rm.cat.bad` | Give a name and a size above 0 (at most 50 m³). | নাম ও ০-এর বেশি মাপ দিন (সর্বোচ্চ ৫০ m³)। |
| `rm.cat.defaultNoHide` | The default box size can't be hidden. | ডিফল্ট বাক্সের মাপ লুকানো যাবে না। |

### Settings (business, trucks) (3)

| Key | English | Bangla |
| --- | --- | --- |
| `rm.settings.business` | Business details | ব্যবসার তথ্য |
| `rm.settings.trucks` | Trucks | ট্রাক |
| `rm.settings.catalogue` | Volume list | আয়তনের তালিকা |

### Report PDFs (17)

| Key | English | Bangla |
| --- | --- | --- |
| `rm.pdf.signOff` | Sign-off | স্বাক্ষর |
| `rm.pdf.hashShort` | Report hash: {hash} | রিপোর্ট হ্যাশ: {hash} |
| `rm.pdf.hashFull` | Full report hash (SHA-256): {hash} | সম্পূর্ণ রিপোর্ট হ্যাশ (SHA-256): {hash} |
| `rm.pdf.notSigned` | Not signed yet. This report can still change. | এখনও স্বাক্ষর হয়নি। এই রিপোর্ট এখনও বদলাতে পারে। |
| `rm.pdf.condTitle` | Condition report · {stage} | অবস্থার রিপোর্ট · {stage} |
| `rm.pdf.pieceCounts` | {boxes} boxes · {pieces} furniture pieces | {boxes}টি বাক্স · {pieces}টি আসবাব |
| `rm.pdf.noContents` | No contents listed | ভেতরের জিনিস লেখা নেই |
| `rm.pdf.boxListTitle` | Box list | বাক্সের তালিকা |
| `rm.pdf.missingTitle` | Missing, with reasons: | পাওয়া যায়নি, কারণসহ: |
| `rm.pdf.handTitle` | Ticked by hand (label not scanned): | হাতে টিক দেওয়া (লেবেল স্ক্যান হয়নি): |
| `rm.pdf.handRow` | {what} · ticked by hand · {when} | {what} · হাতে টিক · {when} |
| `rm.pdf.wrongTitle` | Boxes of other jobs scanned by mistake: | ভুল করে স্ক্যান করা অন্য কাজের বাক্স: |
| `rm.pdf.wrongRow` | {what} of {job} · {when} | {job}-এর {what} · {when} |
| `rm.pdf.loadTitle` | Load and unload summary | মাল তোলা ও নামানোর সারাংশ |
| `rm.pdf.volumeTitle` | Volume summary | আয়তনের সারাংশ |
| `rm.pdf.photoMissing` | Photo not on this phone | ছবিটি এই ফোনে নেই |
| `rm.pdf.page` | Page {x} of {y} | পৃষ্ঠা {x} / {y} |

### Share section (14)

| Key | English | Bangla |
| --- | --- | --- |
| `rm.share.boxList` | Box list (PDF) | বাক্সের তালিকা (PDF) |
| `rm.share.pickup` | Condition report · Pickup (PDF) | অবস্থার রিপোর্ট · মাল তোলা (PDF) |
| `rm.share.delivery` | Condition report · Delivery (PDF) | অবস্থার রিপোর্ট · পৌঁছানো (PDF) |
| `rm.share.loadUnload` | Load and unload summary (PDF) | মাল তোলা ও নামানোর সারাংশ (PDF) |
| `rm.share.volume` | Volume summary (PDF) | আয়তনের সারাংশ (PDF) |
| `rm.share.csv` | Job spreadsheet (CSV) | কাজের স্প্রেডশিট (CSV) |
| `rm.share.message` | {job} · {report} from {business} | {business} থেকে {job} · {report} |
| `rm.share.saved` | Saved — attach it in WhatsApp or email | সংরক্ষিত — হোয়াটসঅ্যাপ বা ইমেইলে সংযুক্ত করুন |
| `rm.share.making` | Making the file… | ফাইল তৈরি হচ্ছে… |
| `rm.share.tooBig` | This PDF is {size} MB. Many apps can't send files over 10 MB. | এই PDF {size} MB। অনেক অ্যাপ ১০ MB-এর বড় ফাইল পাঠাতে পারে না। |
| `rm.share.smaller` | Smaller photos | ছোট ছবি |
| `rm.share.anyway` | Share anyway | তবুও পাঠান |
| `rm.share.footer` | Reports and the spreadsheet are always free. | রিপোর্ট ও স্প্রেডশিট সবসময় বিনামূল্যে। |
| `rm.share.sendNow` | Send to customer now | এখনই গ্রাহককে পাঠান |

### Business logo (11)

| Key | English | Bangla |
| --- | --- | --- |
| `rm.logo.title` | Logo | লোগো |
| `rm.logo.add` | Add logo | লোগো যোগ করুন |
| `rm.logo.change` | Change logo | লোগো বদলান |
| `rm.logo.remove` | Remove logo | লোগো সরান |
| `rm.logo.removeConfirm` | Remove the logo? | লোগো সরাবেন? |
| `rm.logo.pro` | Shown on labels and reports. | লেবেল ও রিপোর্টে দেখানো হয়। |
| `rm.logo.free` | With Removalist Pro, your logo shows on labels and reports. On Free, they show the business name. | রিমুভালিস্ট প্রো থাকলে লেবেল ও রিপোর্টে আপনার লোগো দেখায়। ফ্রি-তে ব্যবসার নাম দেখায়। |
| `rm.logo.saved` | Logo saved | লোগো সংরক্ষিত |
| `rm.logo.removed` | Logo removed | লোগো সরানো হয়েছে |
| `rm.logo.alt` | Business logo | ব্যবসার লোগো |
| `rm.logo.none` | No logo yet. | এখনও লোগো নেই। |

### Crew mode and crew PIN (29)

| Key | English | Bangla |
| --- | --- | --- |
| `rm.crew.switch` | Crew mode | ক্রু মোড |
| `rm.crew.switchHint` | Big buttons only. The crew can't delete anything or change settings. | শুধু বড় বোতাম। ক্রু কিছু মুছতে বা সেটিংস বদলাতে পারবে না। |
| `rm.crew.turnOn` | Turn on crew mode | ক্রু মোড চালু করুন |
| `rm.crew.title` | Crew · {job} | ক্রু · {job} |
| `rm.crew.load` | Load | মাল তোলা |
| `rm.crew.unload` | Unload | মাল নামানো |
| `rm.crew.condition` | Condition | অবস্থা |
| `rm.crew.sign` | Sign | স্বাক্ষর |
| `rm.crew.call` | Call office | অফিসে ফোন |
| `rm.crew.otherLang` | বাংলা | English |
| `rm.crew.langLabel` | Change language | ভাষা বদলান |
| `rm.crew.leave` | Leave crew mode | ক্রু মোড বন্ধ করুন |
| `rm.crew.enterPin` | Enter the 4-digit PIN to leave crew mode. | ক্রু মোড বন্ধ করতে ৪ সংখ্যার পিন দিন। |
| `rm.crew.wrongPin` | Wrong PIN. | ভুল পিন। |
| `rm.crew.blocked` | Not allowed in crew mode. | ক্রু মোডে এটি করা যায় না। |
| `rm.crew.signDone` | Both stages are signed. | দুই ধাপেই স্বাক্ষর হয়ে গেছে। |
| `rm.crew.cancel` | Cancel | বাতিল |
| `rm.crew.unlock` | Leave | বন্ধ করুন |
| `rm.crew.setPinTitle` | Set a crew PIN first | আগে ক্রু পিন ঠিক করুন |
| `rm.pin.row` | Crew PIN | ক্রু পিন |
| `rm.pin.new` | New 4-digit PIN | নতুন ৪ সংখ্যার পিন |
| `rm.pin.again` | Type the PIN again | পিন আবার লিখুন |
| `rm.pin.mismatch` | The two PINs are different. | দুটি পিন মেলেনি। |
| `rm.pin.bad` | The PIN must be 4 digits. | পিন ৪ সংখ্যার হতে হবে। |
| `rm.pin.saved` | PIN saved | পিন সংরক্ষিত |
| `rm.pin.save` | Save PIN | পিন সংরক্ষণ করুন |
| `rm.pin.note` | The PIN stops casual changes on a shared phone. It is not strong security: anyone who clears the browser's data gets past it, and that also wipes Baksho. | পিন শেয়ার করা ফোনে হঠাৎ কোনো পরিবর্তন আটকায়। এটি শক্ত নিরাপত্তা নয়: ব্রাউজারের ডেটা মুছে ফেললে যে কেউ এটি পার হতে পারে, আর তাতে বাক্স অ্যাপও মুছে যায়। |
| `rm.pin.isSet` | A PIN is set. Type a new one to change it. | পিন ঠিক করা আছে। বদলাতে নতুন পিন লিখুন। |
| `rm.pin.notSet` | No PIN yet. You will be asked for one the first time crew mode is turned on. | এখনও পিন নেই। প্রথমবার ক্রু মোড চালু করলে পিন চাওয়া হবে। |

## Test environment limits (not counted as passes)

- **Firefox E2E:** Windows on this computer blocks Playwright's Firefox binary from running ("Permission denied"). Not a Baksho failure; needs the binary allowed, or a CI runner.
- **WebKit E2E on Windows:** Playwright's Windows WebKit build has no OPFS sync access handles, so Baksho falls back to memory there. Storage tests are skipped with that reason. Real Safari (iOS 17+) must be checked on an iPhone (spike R6).

## Needs the owner

- GitHub repository name (nothing is pushed yet).
- Google Cloud project + OAuth clients (production and test) for Drive backup (Assumption 11, R15).
- Real-device checks: iPhone home-screen app and Safari tab, low-cost Android, desktop; label print on 3 printers.
- `npx tsx tools/keys.ts init` on the owner's computer before any licence key or signed config can verify.
- ~~Deploy Removalist Phases 6–7~~ Done 2026-12-02 (47a3217, build 7d4b809d). Old instructions kept for reference: In `C:\tonmoy\BOXTAP`: `git checkout main`, `git pull --ff-only`, `git merge --no-ff feature/removalist-mode`, `npm run check`, `git push origin main`; then check the Workers build and the live site. No schema change since v7.
- **Bangla review** of the 346 Removalist strings in "Bangla review list (Removalist, all phases)" by a native speaker.
- **Real-phone run** of `docs/removalist-manual-tests.md` (iPhone, low-cost Android, desktop printing), including restoring a backup with 100+ photos.

## Rename: BoxTap to Baksho (2026-12-11, branch `rename-baksho`)

The owner chose the name **Baksho** (Bangla UI: বাক্স, or "বাক্স অ্যাপ" where বাক্স alone would read as "box"). Only what users see changed. These keep the old name on purpose, so existing phones, backups and printed labels keep working:

- Storage: the `boxtap.sqlite3` database, `boxtap-pool`, `boxtap-photos`, the `boxtap-keys` IndexedDB, `boxtap.*` localStorage/sessionStorage keys, the `boxtap-db` lock and `boxtap-tabs` channel.
- Encryption: the `boxtap-key-wrap-v1` AAD. Changing it would make every existing backup unreadable.
- Google Drive: the "BoxTap Backup" folder name, which the app searches for. Texts that point users at that folder still quote it.
- Labels: the `https://boxtap.app/b/` QR prefix.
- Deployment: the Worker and package name `boxtap`.

## Logo (2026-12-11, branch `baksho-logo`)

The owner's logo files are in `brand/`. `npx tsx tools/make-icons.ts` makes the app icons in `public/icons` from them (including the two edge-to-edge versions, `baksho-icon-maskable.svg` and `baksho-apple-touch.svg`). The icons got new file names so that installed Android apps pick up the new picture. In the app, `src/app/Logo.tsx` shows the logo on the Start, loading/problem and scanned-label screens and at the bottom of Settings; the install sheet shows the app icon. Printed labels have no logo: they do not carry the app name, and job labels carry the mover's own business name or logo.
