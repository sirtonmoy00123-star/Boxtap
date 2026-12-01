# Removalist mode — real-phone checklist

The browser tests can't cover a real camera, a real share sheet, printing, or how a phone behaves offline. Run this on real phones before the pilot. Tick each step; write down the phone, OS and browser, and anything odd (with a screenshot).

**Phones:** an iPhone (iOS 17 or newer, Safari, added to the Home Screen), a low-cost Android (Chrome, installed), and a desktop (Chrome) for printing.
**Site:** the test site, or the live site once Removalist is deployed. Use a test business, never real customers.
**Time:** about 90 minutes per phone.

## 0. Before you start

- [ ] Phone charged; note the free storage (iPhone: Settings → General → iPhone Storage; Android: Settings → Storage).
- [ ] Open the site, **Add to Home Screen** / **Install**, then open BoxTap from the icon (not the browser tab).
- [ ] After installing, the top banner no longer says "Not protected yet" (Android; on iPhone it may still show once).

## 1. Setting up

- [ ] **New to BoxTap → Removalist business → Start**.
- [ ] Business name and phone; Australia (or Bangladesh with ft³). **Next**.
- [ ] "Your data stays on this phone" → **I understand**.
- [ ] Write the 12 words on paper, answer the 3-word check.
- [ ] Add two trucks (e.g. 20 m³ and 40 m³). **Start using BoxTap**.
- [ ] Switch to **বাংলা** in Settings and back: every Removalist screen you visit changes language; digits show as ০-৯ in Bangla.

## 2. Jobs and labels

- [ ] **New job**: customer "Test Khan", phone, both addresses, date today, crew leader. **Save job**.
- [ ] Tap the phone number: the dialler opens. Tap an address: maps open.
- [ ] **+ 10 boxes**, then **+ Furniture piece** "Sofa" with a type (e.g. 3-seat sofa).
- [ ] **Print labels** → all, Avery L7165 → the PDF opens. On the desktop, print on a real L7165 sheet: labels line up, QR codes are sharp, "Box 1 of 10", "Khan · J-0001", FRAGILE where set.
- [ ] Repeat with L7163 (smaller): nothing is cut off or overlapping.
- [ ] Stick a few labels on real boxes.

## 3. In-app camera and scanning

- [ ] Round **Scan** button → the job → **Loading**. Allow the camera when asked.
- [ ] Scan 5 labels one after another at about 30 cm: each beeps (Android also vibrates) and the counter goes up within about half a second.
- [ ] Hold one label in view: it counts once only. Scan it again later: "Already loaded".
- [ ] Scan a label of a second job (make one with 1 box): loud warning naming that job.
- [ ] Scan a QR code that isn't BoxTap (any website QR): refused, nothing counted.
- [ ] Try in dim light and with a crumpled label; note how often it fails.
- [ ] **Tick** one box by hand: "Ticked by hand".
- [ ] The screen stays on while the check is open (wait 2 minutes without touching it).
- [ ] **Finish loading** with boxes missing: each needs a reason; **Other** needs a note. The job becomes **Loaded**.
- [ ] Close the app completely mid-check, reopen: the count is still there.

## 4. Condition report with the in-app camera

- [ ] **Pickup condition → Start: first piece not recorded**.
- [ ] Take a photo with the in-app camera: the date and time, J-0001, Box 1 and Pickup are burned in at the bottom. Check the time is right.
- [ ] Tag **Scratched** + **Already damaged before move**, add a note. Quick double taps on tags don't lose a tag.
- [ ] **Import** a photo from the gallery on another piece: it says "Imported photo — time not verified".
- [ ] Free plan: the 4th photo on one piece asks for Pro.
- [ ] **Next piece** through all pieces; "Not recorded yet" goes down to none.
- [ ] **Sign off Pickup**: customer name, sign with a finger (it draws smoothly, the page doesn't scroll while signing), then the crew leader, **Sign and lock**.
- [ ] After the lock, tags can't change; **Add amendment** with a note and a photo works.
- [ ] Turn the phone sideways during signing: the signature pad still works.

## 5. Share sheet and reports

- [ ] Straight after the sign-off: **Send to customer now** → the share sheet opens with the PDF and a short message. Send it to yourself on WhatsApp: the PDF opens on the other phone.
- [ ] Job screen → **Share reports**: try each of the 5 PDFs and the CSV. Send one by email.
- [ ] Open each PDF: business name (or logo with Pro) at the top, "Page 1 of N" at the bottom, photos two per row, both signatures, the report hash, and the disclaimer at the foot of the condition reports.
- [ ] In বাংলা, make the pickup report: Bangla text is clear and joined correctly (no broken letters).
- [ ] Open the CSV in Excel or Google Sheets: Bangla shows correctly, one row per box.
- [ ] A job with many photos (e.g. 30): if the PDF is over 10 MB, **Smaller photos** makes a smaller file that still shows every photo.
- [ ] iPhone: if the share sheet doesn't open after a long wait, the **Share** button that appears works.

## 6. Delivery

- [ ] **Unload check**: scan the boxes; one not loaded earlier says it wasn't marked as loaded.
- [ ] **Delivery condition**: tag one box **Dented**. The list shows "Box 1: OK at pickup → Dented at delivery".
- [ ] Sign off delivery with **Customer refused to sign**: locked with the crew signature only; the job is **Closed** and can only be archived.
- [ ] The delivery PDF starts with **Changes since pickup**.

## 7. Volume

- [ ] **Volume estimate**: the boxes and the sofa are counted; add 2 more items and one of your own. The total, the buffer and the suggested truck look right. No prices anywhere.

## 8. Crew mode

- [ ] On a new job: **Turn on crew mode** → set a PIN (type two different PINs first: it refuses).
- [ ] Only Load · Unload · Condition · Sign · Call office show, big enough to hit with a gloved thumb. **Call office** dials the business phone.
- [ ] The **বাংলা / English** button switches the language in one tap.
- [ ] Try to reach Settings, the job's delete, or another job (back button, swipe back, opening a link): you always land on the crew screen.
- [ ] Close the app completely and reopen: still in crew mode. Restart the phone: still in crew mode.
- [ ] **Leave crew mode** with a wrong PIN: refused. Right PIN: back to the normal job screen.
- [ ] Settings → Crew PIN says the PIN is not strong security.

## 9. Offline

- [ ] Turn on flight mode (Wi-Fi and mobile data off). Open BoxTap from the icon: it opens.
- [ ] Offline: add a job, add boxes, run a load check with the camera, take condition photos, sign off, make a PDF and save it (sending waits for the network).
- [ ] Turn the network back on: nothing was lost; Google Drive backup (if connected) catches up.

## 10. Backup and restore with photos

- [ ] With the job from steps 2–6 (about 30+ photos), **Settings → Back up now**; save the `.btbak` file. Note its size.
- [ ] On a second phone (or after **Erase all data** on the same phone, only once the backup is saved and checked): **Restore from a backup file** with the 12 words.
- [ ] The restore finishes without the app closing or reloading; every job, signature and condition photo is back; the PDFs show the same report hash.
- [ ] Repeat with a bigger backup (100+ photos) on the low-cost Android and on the iPhone. Write down how long it took and whether the phone got slow.
- [ ] Crew mode is **not** carried over by a restore.

## 11. After the run

- [ ] Note the free storage again; it went up by roughly the size of the photos.
- [ ] Send the notes, screenshots and the phone/OS/browser list to the build thread.
