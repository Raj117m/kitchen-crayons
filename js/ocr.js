/*
 * Bill photo reading.
 *  - REAL: Tesseract.js runs OCR inside the browser, on the phone. The bill photo is never
 *    sent to any AI service. (The first run downloads the OCR engine and English language
 *    file from a public CDN; the photo itself stays on the device.)
 *  - The photo is cleaned first (grey, sharper contrast, evened-out lighting, bigger) so faint pen,
 *    messy handwriting and shadows read better. Two cleanings are tried if the first finds little.
 *  - Handwriting is still hard for any on-device reader, so the worker always sees the filled
 *    lines, can fix or remove any of them, and nothing is saved until they tap Save.
 */
const Bill = (() => {
  /* Pinned to one exact version. The browser refuses the main file if even one byte differs
     from the version we checked (Subresource Integrity), so a hacked CDN cannot slip in code. */
  const CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  const SRI = 'sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F';
  const PATHS = {
    workerPath: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js',
    corePath: 'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1',
    langPath: 'https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng/4.0.0_best_int',
  };
  const UNITS = { kg: 'kg', kgs: 'kg', g: 'g', gm: 'g', l: 'L', ltr: 'L', lt: 'L', litre: 'L', pcs: 'pcs', pc: 'pcs', nos: 'pcs', doz: 'dozen', dz: 'dozen', pkt: 'pkt', packet: 'pkt', pk: 'pkt' };
  const SKIP = /total|gst|tax|cash|change|invoice|bill\s*no|phone|tel\b|mob|thank|visa|upi|round|discount|balance|amount\s*in\s*words/i;

  function loadScript(src) {
    return new Promise((res, rej) => {
      if (window.Tesseract) return res();
      const s = document.createElement('script'); s.src = src; s.integrity = SRI; s.crossOrigin = 'anonymous'; s.referrerPolicy = 'no-referrer';
      s.onload = res; s.onerror = () => rej(new Error('offline'));
      document.head.appendChild(s);
    });
  }
  /* Load the photo, make it a good size for reading (not tiny, not huge) and return its grey pixels. */
  async function load(file, target = 2400) {
    const bmp = await createImageBitmap(file);
    const k = Math.min(2.2, target / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, w, h);
    const img = x.getImageData(0, 0, w, h), g = new Uint8ClampedArray(w * h);
    for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (img.data[j] * 0.299 + img.data[j + 1] * 0.587 + img.data[j + 2] * 0.114) | 0;
    const tk = Math.min(1, 220 / Math.max(w, h)), t = document.createElement('canvas'); t.width = Math.round(w * tk); t.height = Math.round(h * tk);
    t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
    return { w, h, g, thumb: t.toDataURL('image/jpeg', 0.6) };
  }
  function toCanvas(w, h, g) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), out = x.createImageData(w, h);
    for (let i = 0, j = 0; i < g.length; i++, j += 4) { out.data[j] = out.data[j + 1] = out.data[j + 2] = g[i]; out.data[j + 3] = 255; }
    x.putImageData(out, 0, 0); return c;
  }
  /* A: stretch the contrast between the darkest and lightest 1% of the photo. */
  function stretch({ w, h, g }) {
    const hist = new Uint32Array(256); g.forEach(v => hist[v]++);
    const n = g.length; let lo = 0, hi = 255, acc = 0;
    for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc > n * 0.01) { lo = i; break; } }
    acc = 0; for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc > n * 0.01) { hi = i; break; } }
    const r = Math.max(30, hi - lo), out = new Uint8ClampedArray(n);
    for (let i = 0; i < n; i++) out[i] = Math.max(0, Math.min(255, (g[i] - lo) * 255 / r));
    return toCanvas(w, h, out);
  }
  /* B: black and white by comparing each pixel with its neighbourhood, so a shadow or a crease does not turn a whole corner black. */
  function localThreshold({ w, h, g }) {
    const W1 = w + 1, I = new Float64Array(W1 * (h + 1));
    for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += g[y * w + x]; I[(y + 1) * W1 + x + 1] = I[y * W1 + x + 1] + row; } }
    const r = Math.max(12, Math.round(Math.min(w, h) / 30)), out = new Uint8ClampedArray(w * h);
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
        const mean = (I[y1 * W1 + x1] - I[y0 * W1 + x1] - I[y1 * W1 + x0] + I[y0 * W1 + x0]) / ((x1 - x0) * (y1 - y0));
        out[y * w + x] = g[y * w + x] < mean * 0.86 ? 0 : 255;
      }
    }
    return toCanvas(w, h, out);
  }

  /* Handwriting often confuses digits with letters (O for 0, S for 5...). In a word that is clearly a number, put the digits back. */
  const DIG = { O: '0', o: '0', Q: '0', D: '0', I: '1', l: '1', '|': '1', i: '1', Z: '2', z: '2', S: '5', s: '5', b: '6', B: '8', g: '9', q: '9' };
  function fixNumber(t) {
    const core = t.replace(/\/?-+$/, '').replace(/[.,]+$/, '');
    if (!/\d/.test(core) || !/^[0-9OoQDIli|ZzSsbBgq.,]+$/.test(core)) return t;
    const fixed = core.replace(/[OoQDIli|ZzSsbBgq]/g, c => DIG[c]);
    return /^\d+(?:[.,]\d+)?$/.test(fixed) ? fixed : t;
  }
  const UNIT_RE = /^(\d+(?:[.,]\d+)?)(kgs?|gm|g|ltr|lt|l|pcs|pc|nos|doz|dz|pkt|packet|pk)$/i;

  /* Turn raw OCR text into {date, total, lines:[{name,qty,unit,amount}]}. Deliberately forgiving. */
  function parse(text) {
    const out = { date: null, total: null, lines: [] };
    const dm = text.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/);
    if (dm) {
      let [, d, m, y] = dm; y = y.length === 2 ? '20' + y : y;
      if (+m >= 1 && +m <= 12 && +d >= 1 && +d <= 31) out.date = `${y}-${pad(+m)}-${pad(+d)}`;
    }
    const tm = text.match(/(?:grand\s*)?total[^\d\n]{0,12}([\d,]+(?:\.\d+)?)/i);
    if (tm) out.total = num(tm[1]);
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.replace(/[_₹]|Rs\.?|\/-/g, ' ').replace(/\s+/g, ' ').trim();
      if (!line || SKIP.test(line) || /\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}/.test(line)) continue;
      const toks = [];
      line.split(' ').forEach(t => { const m = UNIT_RE.exec(t); if (m) toks.push(m[1], m[2]); else toks.push(fixNumber(t)); });
      const nums = toks.map((t, i) => ({ t, i })).filter(x => /^\d+(?:[.,]\d+)?$/.test(x.t));
      if (!nums.length) continue;
      const first = nums[0].i; if (first === 0) continue;               // must start with a name
      const name = toks.slice(0, first).join(' ').replace(/[^A-Za-z0-9 ()'&-]/g, '').trim(); if (name.length < 2) continue;
      const amount = num(nums[nums.length - 1].t);
      let qty = nums.length >= 2 ? num(nums[0].t) : 1, unit = 'pcs';
      const nxt = (toks[first + 1] || '').toLowerCase().replace(/[^a-z]/g, '');
      if (UNITS[nxt]) unit = UNITS[nxt];
      if (nums.length === 1) qty = 1;
      out.lines.push({ name, qty, unit, amount });
    }
    return out;
  }

  const score = p => p.lines.length * 3 + p.lines.filter(l => l.amount > 0).length;
  return {
    parse,
    /* file -> {thumb, parsed, text}. onStatus gets short progress strings. */
    async read(file, onStatus) {
      onStatus(tx('Preparing photo…'));
      const pic = await load(file);
      onStatus(tx('Loading reader (first time needs internet)…'));
      await loadScript(CDN);
      onStatus(tx('Reading the bill on this phone…'));
      const worker = await Tesseract.createWorker('eng', 1, { ...PATHS, logger: m => { if (m.status === 'recognizing text') onStatus(tx('Reading the bill on this phone… {p}%', { p: Math.round(m.progress * 100) })); } });
      try {
        await worker.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1', user_defined_dpi: '300' });
        let best = null;
        for (const [i, prep] of [stretch, localThreshold].entries()) {
          const { data } = await worker.recognize(prep(pic));
          const parsed = parse(data.text);
          if (!best || score(parsed) > score(best.parsed)) best = { thumb: pic.thumb, text: data.text, parsed };
          if (best.parsed.lines.length >= 3) break;                      // good enough: skip the slower second try
          if (i === 0) onStatus(tx('Trying again with a clearer copy…'));
        }
        return best;
      } finally { await worker.terminate(); }
    },
  };
})();
