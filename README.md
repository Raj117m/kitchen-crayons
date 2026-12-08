# Kitchen Crayons (demo)

A working demo for a food owner who runs a cloud kitchen and also sells from carts at partner outlets (first one: "Swami"). It answers two questions: **what is happening at each place**, and **where is money being lost**.

> **Demo only.** All names, items and numbers are invented sample data. No real client data, phone numbers or keys are in this repo.

## What is in it

One admin app and two simple worker screens. All three read and write the same data, so the menu has one source of truth.

| Screen | Address | Who | What it does |
|---|---|---|---|
| Home | `#/` | anyone | Three big buttons |
| Swami Outlet | `#/outlet` | worker at the cart | **1 Punch in** (type name, tap button) · **2 What was sold** (tap + / − per item, pick the day and part of the day) · **3 Raw materials bought** (item, how much, ₹ paid; optional bill photo) |
| Cloud Kitchen | `#/kitchen` | kitchen worker | Same three steps, plus **4 Menu** (edit names, prices, pictures) |
| Founder Admin | `#/admin` | founder | Dashboard, Menu, Records, Attendance |

**Back-dated entries.** Forgot to enter yesterday's sales (say 10 pav bhaji)? Pick that day on the sales step and enter them today. Sales and raw materials can be saved for today, yesterday, 2 days back, or any day in the last 30. Punch-in is for today only. Anything saved on a later day is marked as a *late entry* and shows up in the founder's checks.

**English and Hindi.** The EN / हिंदी switch at the top right of every screen changes every label, button, message, day name, dish name and dashboard line, and the phone remembers the choice. Names people type stay as typed. All the words live in one file, `js/i18n.js`.

**Admin dashboard**
- Revenue, expenses, profit or loss, margin. Filter by Today / 7 days / 14 days / All, and by Combined / Swami / Cloud Kitchen.
- Outlet vs cloud kitchen table (revenue, expenses, profit, cost % of sales, days worked, late entries).
- **Where money may be leaking:** days with money spent but no sales entered, sales with nobody punched in, unusually high spend days, spend with no bill photo, loss days, late entries. These are prompts to ask a question, not proof of anything.
- Sales vs spend chart by day, best sellers, busiest part of the day, and an item-by-time-of-day grid ("what sells when").
- **Menu tab:** edit name, price, picture, show/hide, "also sold at Swami". Edits show on the Cloud Kitchen screen straight away (and the other way round).
- **Records tab:** the only place an entry can be removed (workers can only add).
- **Attendance tab:** days worked per person and the punch-in log.

**How the numbers are worked out:** Revenue = quantity × the price at the time of the sale (later price changes do not rewrite history). Expenses = raw-material purchases entered by workers. Profit = revenue − expenses. Rent, wages, gas and other costs are not included yet.

**Commission.** Each person gets a rupee amount per item sold (the demo has ₹4 for one person and ₹2 for another at each place). Commission to pay = items sold × that person's rate, worked out by itself from the sales they entered, shown on the dashboard and in the Commission tab. The owner adds, changes and removes people and rates there. The rate is saved on each sale when it is saved, so a later rate change never rewrites pay that was already worked out.

**PDF reports.** The dashboard has a Weekly (last 7 days) and a Monthly (last 30 days) button. One tap makes a PDF on the device: totals, each place, day-by-day chart, best sellers, busy times, commission and the money-leak checks. English or Hindi, whichever is on.

**Invoices.** The cloud kitchen screen (and the owner's Invoice tab) makes a PDF invoice: pick items from the menu, add an extra charge or discount, type the customer's name, tap Create. On a phone, "Send on WhatsApp" opens the share sheet with the PDF attached; on a computer it downloads, with a button to open the customer's WhatsApp chat. The business name (Kitchen Crayons, by Roshni Dani) and details are set by the owner in the Invoice tab. Customer name and phone are not saved; only the invoice counter is.

## Look and layout

A formal operations dashboard with a frosted-glass finish: a cool grey-blue backdrop, white glass panels, one deep-blue accent, green for money in, amber for money out, red for alerts. Font: Plus Jakarta Sans, self-hosted in `assets/fonts/`. Real blur is used only on the few fixed bars, sheets and buttons, never on panels that scroll, so it stays smooth on cheap phones.

It is two layouts, not one shrunk down. On a **phone** (under 900px) everything is one column with big buttons: the owner gets a glass bottom tab bar, staff get a bottom bar that jumps between their steps, and the how-it-works cards swipe sideways. On a **laptop** the owner gets a left sidebar and a two-column dashboard with four numbers across the top, and staff get a two-column screen.

**Explain mode (for pitching).** The "Explain" button (top right, on every screen) shows numbered pins on the parts of the screen, each with a plain-English note: what it is, why it is there, what the owner gets. A bottom sheet on a phone, a drawer on a laptop. English and Hindi.

**Menu.** Items show as they are, with a big **Edit menu** button. In edit mode everything can be changed, added or removed; **Done** saves. **Export PDF: Menu by Kitchen Crayons** always builds the file from the latest saved menu (and can be sent on WhatsApp from a phone). A **Demo menu** switch removes the sample dishes for a blank menu, and brings them back. Names the owner adds are shown in Hindi script automatically (a food-word list, then by sound); each item also has an optional "Name in Hindi" box to correct it.

**Commission.** Each person has a rate for "other items" plus an optional rate for any product, so one person can earn ₹6 on Pav Bhaji and ₹2 on Vada Pav. The rate is saved on every sale.

Motion is quiet: a short fade-up when a screen opens, owner tabs slide a little on a phone, money numbers count up. Switched off when the device asks for reduced motion.

## Security

Several layers, listed in [SECURITY.md](SECURITY.md): a Content Security Policy, a pinned and hash-checked bill reader, a frame block, a check of all saved data on every load, input limits, escaping of everything shown, and an **owner PIN lock on the dashboard (demo PIN: 1234)**. It is a static demo, so the PIN is a deterrent on a shared phone, not real security; a real build needs server sign-in.

## Run it

No install, no build, no paid service. It is plain HTML, CSS and JavaScript.

```
python -m http.server 5173
```

then open <http://localhost:5173>. (Any static file server works. Tested with the Python one above.)

On a phone: open the same address over your Wi-Fi (`http://<your-computer-ip>:5173`). Note each device has its own data, see below.

## What is mocked or simplified

| Thing | In this demo | A real build would |
|---|---|---|
| Data storage | Saved in the browser (localStorage) on each device. Nothing is uploaded and no database file is in the repo. The first visit creates 2 weeks of sample data; Admin → "Reset demo data" recreates it. | Use a hosted database so phones and the admin see the same data. |
| Sync between screens | Works between tabs of the same browser (that is how the menu edit appears in the kitchen screen). Different phones do **not** see each other's data. | Come for free with a shared database. |
| Login | Workers type their name. The owner dashboard has a PIN lock (demo PIN 1234), checked in the browser only. | Separate sign-in for each worker and the founder; only the founder edits menu and removes records. |
| Bill photo reading | **Real, on the phone:** Tesseract.js (OCR) reads the photo inside the browser. The photo is not sent to any AI service. The first use downloads the reader and English language file from a public CDN, so it needs internet once. It works on clear printed bills; blurry, handwritten or crumpled bills will fill fewer boxes. The worker always checks and corrects. **Mock:** "Use a sample bill (demo)" fills a fake bill with no internet. It is labelled on screen and in Records. | See options below. |
| Food photos | Real photographs from Wikimedia Commons (CC BY-SA / public domain, listed in `credits.html`), matched to menu items by name. They are **stand-ins**, not the client's food. A new item with no photo shows its initials. Any item can get its own uploaded photo (shrunk and kept in the browser). | Use the client's own photos of their own food and cart; keep them in file storage. |
| Time of day | Workers pick Morning / Afternoon / Evening / Night when saving sales. | Record each sale (point-of-sale) for exact times. |
| Punch-in | Name + time only. There is no punch-out and no location or photo check. | Add punch-out, hours worked, optional selfie or location. |

### Options for reading bills later
1. **Keep on-device OCR (current).** Free and private. Can self-host the OCR files so it also works with no internet.
2. **A paid or hosted vision model.** More accurate on messy bills, but the photo leaves the phone. Only with the client's written OK, and without names or phone numbers if possible.
3. **A small server of your own** running an OCR model, so photos stay on infrastructure you control.

## Files

```
index.html        page shell
css/style.css     all styling (phone-first, big buttons)
js/utils.js       helpers (dates, rupees, toasts)
js/i18n.js        English and Hindi words, and the language switch
js/seed.js        invented sample data
js/store.js       the one data store (swap for a database later)
js/menuart.js     picks each menu item's photo
assets/photos/    food photos (stand-ins, see credits.html)
credits.html      photo credits and licences
js/menu.js        menu grid + editor, used by Admin and Cloud Kitchen
js/ocr.js         bill photo reading (Tesseract.js) + mock bill
js/worker.js      the worker screen (used for both Swami and Cloud Kitchen)
js/admin.js       dashboard, menu, records, attendance, commission, invoice
js/commission.js  per-person rate per item, what to pay, the owner's controls
js/pdf.js         makes PDF files on the device (no library)
js/report.js      weekly and monthly report PDF
js/invoice.js     invoice maker and PDF
js/motion.js      light fades and the count-up
js/explain.js     Explain mode: pins and notes for each screen
assets/fonts/     self-hosted fonts (OFL)
js/guard.js       security checks: frame block, data check, input limits
js/lock.js        owner PIN lock for the dashboard
SECURITY.md       what is protected and what is not
js/app.js         home screen and routing
```

## Adding another outlet
Outlets are listed at the top of `js/store.js`; the worker screen and the admin filters take whatever is in that list. (A route for the new outlet needs one line in `js/app.js`.)
