/*
 * Menu pictures.
 *  1. A photo uploaded for the item (shrunk and kept in the store) wins.
 *  2. Else the item's category photo (item.pic), or a food photograph from assets/photos matched by item name.
 *     These are stand-in photos from Wikimedia Commons (see credits.html), to be
 *     replaced with the client's own photos of their own food.
 *  3. Else a plain tile with the item's initials, so a new item never looks broken.
 */
const MenuArt = (() => {
  const PHOTOS = [
    [/bhaji/, 'pav-bhaji'],
    [/sandwich|toast/, 'sandwich'],
    [/vada|wada/, 'vada-pav'],
    [/dosa/, 'masala-dosa'],
    [/roll|wrap|frankie/, 'paneer-roll'],
    [/coffee|shake/, 'cold-coffee'],
    [/chai|tea/, 'masala-chai'],
  ];
  function photo(name) {
    const n = name.toLowerCase();
    const hit = PHOTOS.find(([re]) => re.test(n));
    return hit ? `assets/photos/${hit[1]}.webp` : null;
  }
  function initials(name) {
    const letters = esc(name.trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '?');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#E9E4D9"/><text x="60" y="72" text-anchor="middle" font-family="system-ui,Segoe UI,Arial,sans-serif" font-weight="600" font-size="34" fill="#6B675E">${letters}</text></svg>`;
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  }
  return {
    src(item) { return item.img || item.pic || photo(item.name) || initials(item.name); },
    hasPhoto(item) { return !!(item.img || item.pic || photo(item.name)); },
    async fromFile(file, max = 480) {
      const bmp = await createImageBitmap(file);
      const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.78);
    },
  };
})();
