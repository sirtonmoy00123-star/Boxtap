# BoxTap build notes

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
| Removalist Phase 7 (finish) | Not started | `docs/removalist-plan.md` §10 |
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
- Restore holds the backup in memory 4–5 times (finding 13). It must stream before photos go into backups (iPhone memory).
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
    - another user's label or a spare label: "This box isn't in your BoxTap."
    - a non-BoxTap QR code: refused, as before.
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
- The scan-hook build, `e2e/loadcheck.spec.ts` in the 3 browsers: 10 passed, 2 skipped (the speed test runs only in desktop Chromium). These cover load and unload with the counter, Already loaded, wrong job, not BoxTap, unknown label, manual tick, missing reasons with Other + note, Loaded → Delivered, the Scan-button job picker, the count kept after a reload (not in Windows WebKit, which has no lasting storage), axe on the load check screen, and the fake-camera speed test.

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
  - the disclaimer "This record was made on the removalist's phone to document the condition of goods. It is not legal advice." (in Bangla too; no "legally binding" or "court-approved" anywhere)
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
  - the line "Volume only: BoxTap does not make prices or quotes."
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

## Test environment limits (not counted as passes)

- **Firefox E2E:** Windows on this computer blocks Playwright's Firefox binary from running ("Permission denied"). Not a BoxTap failure; needs the binary allowed, or a CI runner.
- **WebKit E2E on Windows:** Playwright's Windows WebKit build has no OPFS sync access handles, so BoxTap falls back to memory there. Storage tests are skipped with that reason. Real Safari (iOS 17+) must be checked on an iPhone (spike R6).

## Needs the owner

- GitHub repository name (nothing is pushed yet).
- Google Cloud project + OAuth clients (production and test) for Drive backup (Assumption 11, R15).
- Real-device checks: iPhone home-screen app and Safari tab, low-cost Android, desktop; label print on 3 printers.
- `npx tsx tools/keys.ts init` on the owner's computer before any licence key or signed config can verify.
