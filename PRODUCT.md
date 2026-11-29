# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(Installable PWA, used mostly on phones; iPhone users add it to the home screen. No app-store builds.)

## Users

BoxTap has three modes, one per audience. When their needs conflict, **Home movers come first** (owner decision, 29 Nov 2026).

- **Home (primary):** Australian households moving house or keeping things in storage. They pack, label and later need to find an item without opening every box, often on a phone, mid-move, in a garage or new house.
- **Seller:** Bangladeshi jewellery sellers who keep stock in boxes and need to know what is in stock, in which box, in about 3 seconds; they sell, restock and share stock pictures to WhatsApp/Messenger. Often on budget Android phones, often in Bangla.
- **Removalist:** professional removalist businesses and their crews running jobs: pieces and labels per job, load/unload scan checks, condition reports with photos and customer/crew sign-off, volume estimates, and a locked crew mode on a shared phone.

## Product Purpose

Know what is in every box without opening it. Each box gets a QR label; scanning or searching opens its contents, photos, room and location. Success: a user finds an item, or confirms a stock count, in seconds, and never loses their data.

## Positioning

Local-first and owner-controlled (confirmed by owner):

- All data lives on the user's own phone, in the browser (SQLite in OPFS); it works offline and nothing is stored on a BoxTap server.
- Optional backup goes to the user's **own** Google Drive, encrypted, restorable on a new phone with a 12-word recovery code. A `.btbak` backup file is the fallback.
- QR box labels printed from the app link straight to a box.
- Distributed from the owner's own website, no app stores, no paid backend; fixed running cost about US$15 a year. Licences are signed keys sent manually by the owner.

## Operating Context

- Phones first, one device per user (no household or staff sharing in the MVP). Desktop content is capped at 680 px with a sidebar at ≥1024 px.
- Real environments: moving days, garages and storage units, a jewellery counter, a removalist truck; often one-handed, sometimes poor light, sometimes offline.
- Printed artefacts are part of the product: QR label sheets, box lists, a "Removalist list" PDF a Home user hands to their mover, removalist condition-report PDFs with signatures and hashes.
- Backups run only while the app is open; Drive needs one Google sign-in tap per session; Android photo uploads default to Wi-Fi only.

## Capabilities and Constraints

- Stack: Vite + React 18 + TypeScript, Tailwind 4, `lucide-react` icons, SQLite WASM, `pdf-lib`, `zxing-wasm` scanner; static hosting on Cloudflare (Wrangler). Data and stock are an append-only ledger; schema changes go through migrations checked on restore.
- Plans: free limits (12 boxes Home, 50 items Seller, 2 active jobs Removalist); paid Move Pass, Seller Pro and Removalist Pro. Viewing, search, backup, restore and restoring from the Bin are never gated.
- Terminology to keep: box, item, room, "Where is it?", Bin (30 days), label code, Move (Packed / Arrived / Unpacked), Fragile, Open first, Low stock, Booked, job (`J-0042`), piece, crew mode, sign-off.
- The recovery code is never stored on the device; the app must say plainly that nobody, including BoxTap, can recover it.
- Crew mode's PIN is a lock against casual use, not security; the UI must not claim more.
- Removalist Phases 1–5 are built on `feature/removalist-mode`; later phases wait for the owner's go. Pricing in ৳ for Removalist Pro is undecided.

## Brand Commitments

- Name: **BoxTap**.
- Voice: plain, short, sentence-case English; full Bangla translation with Bangla digits in Bangla mode. All text lives in translation files. Dates like "26 Nov 2026".
- Never colour alone for status (Fragile, Open first, Low stock, Not backed up always pair an icon and a word). Printed labels are black on white.
- Borrow Apple's interface principles, never its brand (no Apple logos, SF Symbols files, shipped SF Pro, or fake iOS dialogs).
- The approved visual system is recorded in `boxtap-architecture/DESIGN_SYSTEM.md` (ADR-023); owner decisions in it are binding.

## Evidence on Hand

- `USER_GUIDE.md` (what is built today), `boxtap-architecture/` (PROJECT_MASTER, ARCHITECTURE, ADRs, DESIGN_SYSTEM, risk register, test strategy), `docs/removalist-plan.md`, `BUILD_NOTES.md` (status and rulings).
- App icons in `public/icons/`, self-hosted Bangla font in `public/fonts/`.
- No customers, testimonials, usage numbers or press exist yet. Do not invent them.

## Product Principles

1. **Find it in seconds.** Every screen serves getting from "where is it?" to the answer fastest; search and scan are always one tap away.
2. **The user owns their data.** Never imply a server, never lose data, always show the backup state honestly, and never gate access to what the user already has.
3. **Honest claims only.** Locks, hashes, PINs and backups are described exactly as strong as they are.
4. **Works for real hands in real places.** One-handed, offline, budget Android, Bangla, larger text: these are normal cases, not edge cases.
5. **Home first, modes stay distinct.** Seller and Removalist add their own tools without making the Home experience heavier.

## Accessibility & Inclusion

WCAG 2.2 AA with axe checks in tests. Text scales to 200% without truncation; follows iPhone Larger Text. Touch targets at least 44×44 px; inputs at least 17 px. Visible focus ring. Swipe and long-press always have button alternatives. Follows device light/dark and increased-contrast settings. English and Bangla, tested on budget Android phones.
