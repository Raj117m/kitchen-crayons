/*
 * PDF maker with no library and no upload. A page is drawn on a canvas on this phone,
 * then packed into a standard PDF file (one A4 picture per page) that any phone, WhatsApp
 * or printer opens. Nothing leaves the device unless the person taps Share.
 * Because pages are pictures, English and Hindi both come out right and no font file is needed.
 */
const Pdf = (() => {
  const W = 794, H = 1123, M = 48, S = 2;            // A4 at 96 dpi, drawn at 2x for sharp text
  const FONT = '"Segoe UI", system-ui, "Nirmala UI", "Noto Sans Devanagari", Roboto, Arial, sans-serif';
  const C = { ink: '#0F1B2D', muted: '#66738A', saffron: '#2B4C9B', green: '#15803D', red: '#B42318', line: '#D9E0EC', tint: '#EEF2FA' };

  class Doc {
    constructor() { this.pages = []; this.footer = ''; this.add(); }
    add() {
      const c = document.createElement('canvas'); c.width = W * S; c.height = H * S;
      const x = c.getContext('2d'); x.scale(S, S); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
      this.pages.push(c); this.x = x; this.y = M; return this;
    }
    get W() { return W; } get M() { return M; } get inner() { return W - 2 * M; }
    ensure(h) { if (this.y + h > H - M - 14) this.add(); }
    font(o) { this.x.font = `${o.weight || 400} ${o.size || 14}px ${o.family || FONT}`; }
    width(s, o = {}) { this.font(o); return this.x.measureText(String(s)).width; }
    text(s, px, py, o = {}) {
      const x = this.x; this.font(o); x.fillStyle = o.color || C.ink; x.textAlign = o.align || 'left'; x.textBaseline = 'alphabetic';
      let t = String(s);
      if (o.max && x.measureText(t).width > o.max) { while (t.length > 1 && x.measureText(t + '…').width > o.max) t = t.slice(0, -1); t += '…'; }
      x.fillText(t, px, py);
    }
    wrap(s, w, o = {}) {
      this.font(o); const out = [];
      String(s).split('\n').forEach(par => {
        let line = '';
        par.split(' ').forEach(word => { const t = line ? line + ' ' + word : word; if (line && this.x.measureText(t).width > w) { out.push(line); line = word; } else line = t; });
        out.push(line);
      });
      return out;
    }
    para(s, o = {}) {
      const lh = (o.size || 14) * 1.5;
      this.wrap(s, o.w || this.inner, o).forEach(l => { this.ensure(lh); this.text(l, o.x ?? M, this.y + (o.size || 14), o); this.y += lh; });
    }
    rect(px, py, w, h, fill, r = 0, stroke) {
      const x = this.x; x.beginPath();
      if (r) { x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r); x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath(); } else x.rect(px, py, w, h);
      if (fill) { x.fillStyle = fill; x.fill(); }
      if (stroke) { x.strokeStyle = stroke; x.lineWidth = 1; x.stroke(); }
    }
    hr(py = this.y, color = C.line) { this.x.fillStyle = color; this.x.fillRect(M, py, this.inner, 1); }
    heading(s) { this.ensure(56); this.y += 18; this.text(s, M, this.y + 16, { size: 16, weight: 700 }); this.y += 30; }

    /* cols: [{h, w (share of width), a: 'l'|'r'}]. rows: arrays of strings. sum: bold last row. */
    table(cols, rows, o = {}) {
      const total = cols.reduce((a, c) => a + c.w, 0), widths = cols.map(c => c.w / total * this.inner), rh = o.rh || 26, size = o.size || 12.5;
      const pad = o.imgs ? rh - 2 : 0, ty = o.imgs ? rh / 2 + 5 : 17;
      const cell = (i, s, py, st) => { const left = M + widths.slice(0, i).reduce((a, b) => a + b, 0), r = cols[i].a === 'r', ip = i === 0 && st.row ? pad : 0; this.text(s, r ? left + widths[i] - 6 : left + 6 + ip, py, { ...st, align: r ? 'right' : 'left', max: widths[i] - 12 - ip }); };
      const head = () => { this.ensure(rh * 2); cols.forEach((c, i) => cell(i, c.h, this.y + 17, { size: 10.5, weight: 700, color: C.muted, row: 1 })); this.y += rh - 2; this.hr(); this.y += 2; };
      head();
      rows.forEach((row, n) => {
        if (this.y + rh > H - M - 14) { this.add(); head(); }
        const sum = o.sum && n === rows.length - 1;
        if (sum) this.rect(M, this.y, this.inner, rh, C.tint);
        row.forEach((s, i) => cell(i, s, this.y + ty, { size, row: 1, weight: sum || i === 0 && o.boldFirst ? 700 : 400 }));
        const im = o.imgs && o.imgs[n];
        if (im) { const z = rh - 10, x0 = M + 6, y0 = this.y + 5, c = this.x; c.save(); c.beginPath(); c.moveTo(x0 + 6, y0); c.arcTo(x0 + z, y0, x0 + z, y0 + z, 6); c.arcTo(x0 + z, y0 + z, x0, y0 + z, 6); c.arcTo(x0, y0 + z, x0, y0, 6); c.arcTo(x0, y0, x0 + z, y0, 6); c.closePath(); c.clip(); try { const k = Math.max(z / im.naturalWidth, z / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k; c.drawImage(im, x0 + (z - w) / 2, y0 + (z - h) / 2, w, h); } catch (e) {} c.restore(); }
        this.y += rh; if (!sum) this.hr(this.y - 1, '#F1E8DC');
      });
      this.y += 6;
    }
    /* rows: [{l, v, t}] bar value v, text t */
    bars(rows, o = {}) {
      const max = Math.max(1, ...rows.map(r => r.v)), lw = o.lw || 150, vw = o.vw || 90, bw = this.inner - lw - vw - 12;
      rows.forEach(r => {
        this.ensure(26);
        this.text(r.l, M, this.y + 16, { size: 12.5, max: lw - 8 });
        this.rect(M + lw, this.y + 5, bw, 12, '#F4EBDF', 6);
        if (r.v > 0) this.rect(M + lw, this.y + 5, Math.max(8, r.v / max * bw), 12, o.color || C.saffron, 6);
        this.text(r.t, M + this.inner, this.y + 16, { size: 12, align: 'right', color: C.muted });
        this.y += 26;
      });
      this.y += 4;
    }

    blob() {
      const n = this.pages.length;
      if (!this.noNum) this.pages.forEach((c, i) => {
        const x = c.getContext('2d'); x.textAlign = 'center'; x.fillStyle = C.muted; x.font = `400 10.5px ${FONT}`;
        x.fillText(`${this.footer ? this.footer + '   ·   ' : ''}${i + 1} / ${n}`, W / 2, H - 22);
      });
      return pack(this.pages.map(c => { const b = atob(c.toDataURL('image/jpeg', 0.92).split(',')[1]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return { u, w: c.width, h: c.height }; }));
    }
    preview() { return this.pages[0].toDataURL('image/jpeg', 0.8); }
  }

  /* Pack JPEG pages into a PDF file: catalog, page list, then per page a page, its content and its picture. */
  function pack(imgs) {
    const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
    const push = d => { const u = typeof d === 'string' ? enc.encode(d) : d; parts.push(u); len += u.length; };
    const obj = (n, body, stream) => { offs[n] = len; push(`${n} 0 obj\n${body}`); if (stream) { push('\nstream\n'); push(stream); push('\nendstream'); } push('\nendobj\n'); };
    push('%PDF-1.4\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, `<< /Type /Pages /Kids [${imgs.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] /Count ${imgs.length} >>`);
    imgs.forEach((im, i) => {
      const p = 3 + i * 3, content = 'q 595.28 0 0 841.89 0 0 cm /Im0 Do Q';
      obj(p, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ${p + 2} 0 R >> >> /Contents ${p + 1} 0 R >>`);
      obj(p + 1, `<< /Length ${content.length} >>`, content);
      obj(p + 2, `<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.u.length} >>`, im.u);
    });
    const count = 3 + imgs.length * 3, xref = len;
    push(`xref\n0 ${count}\n0000000000 65535 f \n` + offs.slice(1, count).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join(''));
    push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }

  function save(blob, name) {
    const u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 60000);
  }
  /* On a phone this opens the share sheet (WhatsApp is in it) with the PDF attached. Elsewhere it downloads the file. */
  async function share(blob, name, text) {
    const f = new File([blob], name, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      try { await navigator.share({ files: [f], title: name, text }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; }
    }
    save(blob, name); return 'saved';
  }
  const canShareFiles = () => { try { return !!(navigator.canShare && navigator.canShare({ files: [new File(['x'], 'a.pdf', { type: 'application/pdf' })] })); } catch (e) { return false; } };

  return { Doc, C, save, share, canShareFiles };
})();
