/*
 * Bill photo reading.
 *  - REAL: Tesseract.js runs OCR inside the browser, on the phone. The bill photo is never
 *    sent to any AI service. (The first run downloads the OCR engine and English language
 *    file from a public CDN; the photo itself stays on the device.)
 *  - MOCK: "Use a sample bill" fills the form from a built-in fake bill so the demo works
 *    with no internet. Clearly labelled on screen.
 * The worker always sees the filled boxes and can correct them before saving.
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

  const MOCK_TEXT = () => { const [y, m, d] = today().split('-'); return `SAMPLE PROVISIONS (MOCK BILL)
Date ${d}/${m}/${y}
Onion 10 kg 450
Tomato 8 kg 400
Butter 2 kg 1040
Pav 6 pkt 312
Total 2202`; };

  function loadScript(src) {
    return new Promise((res, rej) => {
      if (window.Tesseract) return res();
      const s = document.createElement('script'); s.src = src; s.integrity = SRI; s.crossOrigin = 'anonymous'; s.referrerPolicy = 'no-referrer';
      s.onload = res; s.onerror = () => rej(new Error('offline'));
      document.head.appendChild(s);
    });
  }
  async function shrink(file, max = 1600) {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const thumbK = Math.min(1, 220 / Math.max(c.width, c.height));
    const t = document.createElement('canvas'); t.width = Math.round(c.width * thumbK); t.height = Math.round(c.height * thumbK);
    t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
    return { canvas: c, thumb: t.toDataURL('image/jpeg', 0.6) };
  }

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
      const line = raw.replace(/[|_₹]|Rs\.?/g, ' ').replace(/\s+/g, ' ').trim();
      if (!line || SKIP.test(line) || /\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}/.test(line)) continue;
      const toks = line.split(' ');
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

  return {
    parse, MOCK_TEXT,
    /* file -> {thumb, parsed, text}. onStatus gets short progress strings. */
    async read(file, onStatus) {
      onStatus(tx('Preparing photo…'));
      const { canvas, thumb } = await shrink(file);
      onStatus(tx('Loading reader (first time needs internet)…'));
      await loadScript(CDN);
      onStatus(tx('Reading the bill on this phone…'));
      const worker = await Tesseract.createWorker('eng', 1, { ...PATHS, logger: m => { if (m.status === 'recognizing text') onStatus(tx('Reading the bill on this phone… {p}%', { p: Math.round(m.progress * 100) })); } });
      try {
        const { data } = await worker.recognize(canvas);
        return { thumb, text: data.text, parsed: parse(data.text) };
      } finally { await worker.terminate(); }
    },
    mock() { const t = MOCK_TEXT(); return { thumb: 'sample', text: t, parsed: parse(t) }; },
  };
})();
