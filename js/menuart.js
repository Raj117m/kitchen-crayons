/*
 * Menu pictures. Drawn in code as simple SVG illustrations (no photos, no outside AI),
 * picked by item name. Any item can have a real photo uploaded instead; the upload is
 * shrunk to a small picture and kept in the same store as the menu.
 */
const MenuArt = (() => {
  const wrap = (bg, inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="26" fill="${bg}"/>${inner}</svg>`;
  const steam = (x, y) => `<g fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".85"><path d="M${x} ${y}q-6-10 0-18t0-16"/><path d="M${x + 16} ${y + 4}q-6-10 0-18t0-16"/></g>`;

  const art = {
    pavbhaji: wrap('#FFE3C2', `
      <ellipse cx="100" cy="150" rx="78" ry="14" fill="#00000012"/>
      <circle cx="100" cy="108" r="66" fill="#fff" stroke="#E9ECEF" stroke-width="4"/>
      <ellipse cx="92" cy="104" rx="46" ry="30" fill="#D9480F"/>
      <ellipse cx="92" cy="98" rx="40" ry="22" fill="#E8590C"/>
      <rect x="78" y="80" width="26" height="15" rx="4" fill="#FFE066" transform="rotate(-8 91 87)"/>
      <g fill="#2F9E44"><circle cx="64" cy="100" r="3.5"/><circle cx="112" cy="106" r="3.5"/><circle cx="86" cy="116" r="3"/><circle cx="104" cy="92" r="3"/></g>
      <rect x="128" y="112" width="42" height="26" rx="13" fill="#E0A458" transform="rotate(-12 149 125)"/>
      <rect x="122" y="130" width="42" height="26" rx="13" fill="#E9B872" transform="rotate(8 143 143)"/>
      ${steam(70, 62)}`),
    sandwich: wrap('#DDF1FF', `
      <ellipse cx="100" cy="158" rx="70" ry="10" fill="#00000012"/>
      <rect x="42" y="126" width="116" height="24" rx="12" fill="#E3A857"/>
      <path d="M40 124q15 12 30 0t30 0 30 0 30 0v-6H40z" fill="#51CF66"/>
      <rect x="42" y="108" width="116" height="10" rx="5" fill="#FA5252"/>
      <rect x="42" y="100" width="116" height="9" rx="4" fill="#FFD43B"/>
      <rect x="40" y="66" width="120" height="36" rx="18" fill="#EDB96A"/>
      <g fill="#FFF3D6"><ellipse cx="70" cy="80" rx="4" ry="2.5"/><ellipse cx="98" cy="74" rx="4" ry="2.5"/><ellipse cx="126" cy="82" rx="4" ry="2.5"/><ellipse cx="84" cy="90" rx="4" ry="2.5"/><ellipse cx="112" cy="92" rx="4" ry="2.5"/></g>`),
    vadapav: wrap('#FFF1B8', `
      <ellipse cx="100" cy="150" rx="68" ry="10" fill="#00000012"/>
      <ellipse cx="100" cy="122" rx="62" ry="28" fill="#D99A4E"/>
      <circle cx="100" cy="104" r="34" fill="#F59F00"/>
      <circle cx="90" cy="96" r="4" fill="#FCC419"/><circle cx="108" cy="110" r="4" fill="#FCC419"/><circle cx="112" cy="94" r="3" fill="#FCC419"/>
      <ellipse cx="100" cy="86" rx="64" ry="30" fill="#E8B77A"/>
      <path d="M62 96q38 18 76 0" fill="none" stroke="#51CF66" stroke-width="6" stroke-linecap="round"/>
      <path d="M128 130q22-4 30 8" fill="none" stroke="#2F9E44" stroke-width="7" stroke-linecap="round"/>`),
    dosa: wrap('#FFF0DA', `
      <ellipse cx="100" cy="150" rx="76" ry="10" fill="#00000012"/>
      <path d="M26 132q74-92 148 0z" fill="#EBA94B"/>
      <path d="M44 126q56-62 112 0" fill="none" stroke="#C97F1C" stroke-width="3" stroke-dasharray="6 8" stroke-linecap="round"/>
      <path d="M26 132h148v10q-74 8-148 0z" fill="#D9902F"/>
      <circle cx="52" cy="160" r="12" fill="#fff" stroke="#E9ECEF" stroke-width="3"/><circle cx="52" cy="160" r="7" fill="#74B816"/>
      <circle cx="148" cy="160" r="12" fill="#fff" stroke="#E9ECEF" stroke-width="3"/><circle cx="148" cy="160" r="7" fill="#E8590C"/>`),
    roll: wrap('#E4F7E6', `
      <ellipse cx="100" cy="154" rx="70" ry="9" fill="#00000012"/>
      <rect x="40" y="82" width="120" height="58" rx="29" fill="#EDB96A" transform="rotate(-18 100 111)"/>
      <ellipse cx="146" cy="90" rx="17" ry="25" fill="#FFF4D6" transform="rotate(-18 146 90)"/>
      <g fill="#FFE066"><rect x="138" y="76" width="9" height="9" rx="2"/><rect x="146" y="92" width="9" height="9" rx="2"/></g>
      <g fill="#51CF66"><circle cx="140" cy="94" r="4"/><circle cx="152" cy="80" r="3.5"/></g>
      <path d="M52 118q40-10 82-34" fill="none" stroke="#C97F1C" stroke-width="3" opacity=".5"/>`),
    coffee: wrap('#E9E2D9', `
      <ellipse cx="100" cy="164" rx="46" ry="8" fill="#00000012"/>
      <path d="M62 66h76l-10 92q-28 8-56 0z" fill="#fff" opacity=".9"/>
      <path d="M66 86h68l-8 70q-26 7-52 0z" fill="#8A5A3B"/>
      <path d="M64 70h72l-1.6 14H65.6z" fill="#F4E8D8"/>
      <circle cx="100" cy="64" r="16" fill="#F4E8D8"/>
      <rect x="108" y="22" width="8" height="64" rx="4" fill="#E03131" transform="rotate(14 112 54)"/>`),
    chai: wrap('#F7E8DA', `
      <ellipse cx="100" cy="158" rx="62" ry="9" fill="#00000012"/>
      <path d="M52 92h82v34q0 26-41 26t-41-26z" fill="#fff"/>
      <path d="M134 100h10a14 14 0 0 1 0 28h-12" fill="none" stroke="#fff" stroke-width="8"/>
      <ellipse cx="93" cy="92" rx="41" ry="9" fill="#B5703B"/>
      <path d="M60 126h66" stroke="#F1D6BF" stroke-width="4" stroke-linecap="round"/>
      ${steam(80, 76)}`),
  };
  const palette = ['#FFE3C2', '#DDF1FF', '#FFF1B8', '#E4F7E6', '#F3E1F7', '#FFE0E0', '#E0F2F1'];

  function kind(name) {
    const n = name.toLowerCase();
    if (/bhaji/.test(n)) return 'pavbhaji';
    if (/sandwich|toast|burger/.test(n)) return 'sandwich';
    if (/vada|wada|samosa/.test(n)) return 'vadapav';
    if (/dosa|uttapam|idli/.test(n)) return 'dosa';
    if (/roll|wrap|frankie/.test(n)) return 'roll';
    if (/coffee|shake|juice|lassi|cola/.test(n)) return 'coffee';
    if (/chai|tea/.test(n)) return 'chai';
    return null;
  }
  function generic(name) {
    let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) | 0;
    const bg = palette[Math.abs(h) % palette.length];
    const letter = esc((name.trim()[0] || '?').toUpperCase());
    return wrap(bg, `<circle cx="100" cy="100" r="62" fill="#fff"/><circle cx="100" cy="100" r="52" fill="none" stroke="#E9ECEF" stroke-width="4"/><text x="100" y="124" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="72" fill="#D9480F">${letter}</text>`);
  }
  const uri = svg => 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);

  return {
    /* Picture for a menu item: uploaded photo if there is one, else drawn art. */
    src(item) { return item.img || uri(art[kind(item.name)] ? art[kind(item.name)] : generic(item.name)); },
    /* Shrink an uploaded photo to a small JPEG so the store stays small. */
    async fromFile(file, max = 320) {
      const bmp = await createImageBitmap(file);
      const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.78);
    },
  };
})();
