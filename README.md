# Kitchen Crayons by Roshni Dani

A small phone-first app for a cloud kitchen and the Swamy cart outlet. It answers two questions: **what is happening at each place**, and **where might money be leaking**. Staff enter what was sold and photograph the raw-material bill; the owner sees the result.

It runs in two ways:

| | Demo (GitHub Pages) | Shared app (Vercel) |
|---|---|---|
| Link | <https://raj117m.github.io/kitchen-crayons/> | your `*.vercel.app` address |
| Data | sample data, stays in each browser | one shared database, every phone sees the same data |
| PINs | demo PIN **1234**, checked in the browser | checked on the server, default 1234, owner changes them |

> The demo's numbers are invented. Do not type real client data into the GitHub demo.

## Two apps, two links

| Link | Who | What they see |
|---|---|---|
| `index.html` (the main address) | outlet staff | only the two places (Swamy outlet, Cloud kitchen). Each has its own PIN and shows only its own data. No owner or dashboard anywhere. |
| `owner.html` | the owner | dashboard first (owner PIN), and from there every outlet. Not linked from the staff app. |

Both can be installed on a phone like an app (an **Install app** button / card appears on first open; on iPhone: Share, then Add to Home Screen). The owner installs from `owner.html`, staff from the main address.

## What is in it

- **Outlet / kitchen screens:** 1 What was sold (type your name, search an item or open a group, tap +, pick day and part of the day) · 2 Raw materials (photo of the bill only: the phone reads it, staff check the lines and save). The Cloud kitchen screen also has the **Menu** and **Invoice**.
- **Owner dashboard:** Dashboard, Commission, Menu, Invoice, Records.
  - **Quick view** (default): revenue, profit, raw-material spend, each place, things to check. Fits one phone screen. A **Detailed view** switch adds charts, best sellers, busy hours, leak checks and weekly/monthly report PDFs.
  - **Records:** Day, Item, Quantity, Total and Remove. Search an item (for example "paneer tikka") to see only that item with its quantity and total.
- **Menu:** the real Kitchen Crayons menu (353 items in groups, from the menu cards and PDF), the same for both places. **+ Separate menu** gives one place its own list. The owner (and the Cloud kitchen) can edit it. **Export PDF** makes "Menu by Kitchen Crayons" (dark plum and gold booklet).
- **Invoice:** pick items (with picture and rate), a PDF is made on the phone with a decorated **Scan to pay** UPI QR (amount filled in), and **Send on WhatsApp** opens with a ready thank-you message.
- **Commission:** a rate per person, optionally per product.
- **Hindi / English** switch and an **Explain** mode on every screen.

## Run it locally

Static files only, no build:

```
python -m http.server 5173
```

open <http://localhost:5173> (demo) and <http://localhost:5173/owner.html> (owner app).

To test the shared mode with no database (data kept in memory):

```
node tools/dev-server.mjs
```

open <http://127.0.0.1:5180/?sync> and <http://127.0.0.1:5180/owner.html?sync>.

## Put it online with a shared database (Vercel + Upstash, free)

1. Import this GitHub repo in Vercel (Add New, Project). No build settings needed.
2. In the project, Storage, add **Upstash Redis** from the Marketplace and connect it to the project. Vercel adds the address and key as environment variables by itself.
3. Redeploy. Open the `*.vercel.app` address; the first sign-in loads the menu into the database.
4. Sign in to the owner app with PIN 1234 and open **Change PINs** at the bottom of the dashboard first.

`api/sync.js` is the only server code. It checks PINs, signs passes and enforces who may read or write what (see [SECURITY.md](SECURITY.md)).

## Rebuild the menu

`tools/build_menu.py` holds the categories and items and writes `js/realmenu.js` (used by the app) and `api/_menu.json` (used to seed the database).

## Simplified on purpose

| Thing | Now | Later |
|---|---|---|
| Sync | Phones pull every 6 seconds; changes made offline wait in a small outbox. | Live push. |
| PIN login | Short PINs per place, server-checked in the shared app. | Phone number plus one-time code per person. |
| Bill reading | On-device OCR (Tesseract.js). The photo never goes to an AI service. Messy handwriting can be misread, so staff always check the lines. | A hosted vision model, only with the client's written OK. |
| Photos | Group photos stand in for dish photos. The owner can add a picture to any item. | Real dish photos. |
| Time of day | Staff pick Morning to Night when saving. | Point-of-sale timestamps. |

## Files

```
index.html          staff app shell          owner.html   owner app shell
manifest-*.webmanifest, sw.js, js/pwa.js     install as app, offline start
api/sync.js         shared data (Vercel function)   api/_menu.json  first menu
js/realmenu.js      the menu data            tools/build_menu.py  builds it
js/store.js         the one data store       js/sync.js   sends/pulls changes
js/seed.js          demo sample data         js/guard.js  security checks
js/lock.js          PIN screens              js/app.js    routing
js/worker.js        outlet and kitchen screens
js/admin.js         owner dashboard          js/commission.js  commission
js/menu.js          menu groups, editor, PDF js/menuart.js  item pictures
js/invoice.js       invoice + UPI QR         js/qrcode.js (MIT, QR maker)
js/ocr.js           bill photo reading       js/pdf.js, js/report.js  PDFs
js/i18n.js          English and Hindi        js/explain.js  Explain mode
```

Credits for photos and libraries: [credits.html](credits.html). Security: [SECURITY.md](SECURITY.md).
