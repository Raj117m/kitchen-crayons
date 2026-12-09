# Security

Kitchen Crayons runs in two ways, and the protections differ:

- **Demo (GitHub Pages)**: plain files, no server, no database. Every number lives in the browser that typed it. PINs are checked in the browser only.
- **Shared app (Vercel)**: the same files plus one small serverless function, `api/sync.js`, and a free Upstash Redis store. PINs are checked **on the server**, which hands back a signed pass for that role; the server decides what each role may read or write. See "Shared app" below.

## Layers in this demo

| Layer | What it stops | Where |
|---|---|---|
| **Content Security Policy** | Injected or foreign scripts. Only this site's own files may run; the single outside source is the bill reader on jsDelivr. No plugins, no `<base>` tricks, no form posts to other sites. | `<meta http-equiv="Content-Security-Policy">` in `index.html`, `credits.html` |
| **Pinned, hash-checked bill reader** | A hacked or swapped CDN file. Tesseract.js is pinned to 5.1.1 and loaded with Subresource Integrity, so the browser refuses it if one byte changes. Worker, engine and language files are pinned to exact versions. | `js/ocr.js` |
| **No-referrer** | Leaking the page address to other sites. | `<meta name="referrer">`, OCR script tag |
| **Frame block** | Click-jacking (another site showing this app in a hidden frame under fake buttons). The app will not draw inside a frame. | `js/guard.js`, `js/app.js` |
| **Data check on every load** | Tampered or broken saved data. Each row is checked field by field (dates, times, numbers within limits, names without HTML characters, photos only as JPEG data). Bad rows are dropped and the owner sees a note. | `js/guard.js` → `Safe.check`, used by `js/store.js` |
| **Rows are rebuilt, not trusted** | Smuggled extra fields. Menu and commission rows (including each person's per-product rates and the Hindi name) are checked and then copied field by field, so anything extra in saved data is dropped. Per-product rates are stored in a prototype-less object, so a key like `__proto__` cannot do harm. | `js/guard.js` |
| **Locked-down page** | Frames, media and manifests are refused by the policy (`frame-src`, `media-src`, `manifest-src` all `none`), along with plugins, `<base>` and form posts. | `index.html`, `credits.html` |
| **Escaping on output** | Cross-site scripting. Every name, item and time is escaped before it is shown. | `esc()` in `js/utils.js` |
| **Input limits** | Silly or harmful values: names capped at 30/40 characters with control and angle-bracket characters removed; quantity ≤ 10,000, price ≤ ₹1,00,000, a bill line ≤ ₹10,00,000; dates only in the last 30 days; photos only JPG/PNG/WebP/HEIC under 10 MB. | `js/guard.js`, `js/worker.js`, `js/menu.js` |
| **Owner PIN lock** | A worker on a shared phone opening the owner dashboard, removing records or resetting data. Salted, stretched SHA-256 (the PIN itself is never saved); 5 wrong tries lock it for 1 min, then 2, 4, 8…; locks itself after 10 minutes idle; Lock button; Change PIN in the footer. **Demo PIN: 1234.** | `js/lock.js` |
| **Workers can only add** | Quietly deleting sales or spend. Only the PIN-locked dashboard can remove an entry. | `js/admin.js` |
| **No secrets in the repo** | Leaked keys. There are none: no API keys, tokens, real names or phone numbers. All data is invented. | whole repo |

## Shared app (Vercel + Upstash)

| Layer | What it does |
|---|---|
| **Server-checked PINs** | Three roles: `owner`, `swami` (Swamy outlet), `kitchen` (Cloud kitchen). The PIN is sent over HTTPS to `/api/sync`, compared with a salted scrypt hash in the store, and a signed 30-day pass (HMAC-SHA256) comes back. The pass is kept for the browser tab only. Default PIN is 1234 until the owner changes it in the dashboard (**Change PINs**), so change it first. |
| **Roles are enforced on the server** | An outlet pass can read only its own place's menu, sales and raw materials, and can only add its own rows. The Cloud kitchen may also edit the shared menu. Only the owner pass can read everything, delete, edit staff and change PINs. A tampered browser cannot get past this. |
| **Rate limit** | 5 wrong PIN tries a minute per role and address, then a wait. |
| **Row checks** | Every row written is checked again on the server (ids, dates, number limits, name length, HTML characters removed) and stored as plain JSON. |
| **No secrets in the repo** | The store address and key are environment variables set by Vercel when the store is connected; the signing secret is generated and kept in the store. |
| **Two links** | `index.html` (outlets) never shows owner screens; `owner.html` is the owner app (not linked from anywhere, `noindex`). Hiding the owner link is not the protection; the server PIN check is. |
| **Same-site only** | The API refuses a call that comes from a page on another website (origin check) and any request over 4 MB. |
| **Browser headers** | HTTPS only for two years (HSTS), no framing by any site, same-origin opener and resource policies, no plugins, forms post only to this site. Set in `vercel.json`. |
| **Service worker** | Keeps only the app's own files for offline start. Anything from `/api` is never cached. |

## Honest limits

- **In the demo the PIN is a deterrent, not real security.** Anyone with the phone and developer tools can read or change browser storage. Real protection needs a server that checks each sign-in and decides who may see or change what.
- **Browser storage is not encrypted.** Do not put real client data in the GitHub demo; real data belongs in the shared app.
- **Shared app limits:** the free store is not an audited bank-grade database; PINs are short, so keep the owner PIN private and change it from the default; anyone who has a phone that is already signed in can use it until the pass expires or the tab closes. Bill photos are read on the phone (never sent to an AI service); only the item lines and a small thumbnail of the bill are saved.
- **UPI QR on invoices:** the code carries the UPI ID and amount only. The customer's bank app shows the name registered with the bank, which may differ from the label printed on the invoice.
- **GitHub Pages cannot send security headers.** A few protections only work as real HTTP headers: `frame-ancestors`, `X-Content-Type-Options`, `Strict-Transport-Security`, `Permissions-Policy`. Hosting on Cloudflare Pages or Netlify (both free) would allow a `_headers` file with those.
- **The bill reader's worker file** is loaded inside a background worker, where hash checks are not supported. It is pinned to an exact version on jsDelivr. Self-hosting the OCR files would remove the outside source completely.

## What a real build adds

1. Server sign-in for every worker and the owner (phone number + one-time code, or passwords with a proper library), sessions that expire, and roles: workers add, the owner edits and removes.
2. A hosted database with row rules so each outlet only writes its own rows, and an audit log that nobody can edit.
3. HTTPS with the headers above, rate limits on sign-in, daily backups.
4. Bill photos in private file storage, not in the browser.

## Repo settings worth turning on (need the owner's OK)

- Branch protection on `main` (no force-push, no deletion).
- Two-factor sign-in on the GitHub account.
- Dependabot and secret scanning alerts (free for public repos).

## Reporting a problem

Open a private security advisory on this repository rather than a public issue.
