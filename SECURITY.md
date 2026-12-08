# Security

This is a **static demo**: plain files on GitHub Pages, no server, no database, no accounts. Every number lives in the browser that typed it. That shapes what can and cannot be protected.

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

## Honest limits

- **The PIN is a deterrent, not real security.** Anyone with the phone and developer tools can read or change browser storage. Real protection needs a server that checks each sign-in and decides who may see or change what.
- **Browser storage is not encrypted.** Do not put real client data in this demo.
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
