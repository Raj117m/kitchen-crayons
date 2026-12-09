/*
 * Menu pictures.
 *  1. A photo uploaded for the item (shrunk and kept in the store) wins.
 *  2. Else a real stand-in photo only when the item is exactly that dish (see credits.html).
 *  3. Else a drawn tile, different for each item (its food emoji and colours from its group and name).
 */
const MenuArt = (() => {
  /* Real photographs only where the item really is that dish. Everything else gets its own drawn tile (below), so no two look alike. */
  const PHOTOS = [
    [/^pav bhaji$/, 'pav-bhaji'],
    [/^(vada|wada)( \/ samosa)? pav$/, 'vada-pav'],
    [/^masala dosa/, 'masala-dosa'],
    [/^masala (chai|tea)$/, 'masala-chai'],
    [/^(cold|iced) coffee$/, 'cold-coffee'],
    [/^paneer (kathi )?roll$/, 'paneer-roll'],
    [/^bombay sandwich$/, 'sandwich'],
  ];
  function photo(name) {
    const n = name.toLowerCase().trim();
    const hit = PHOTOS.find(([re]) => re.test(n));
    return hit ? `assets/photos/${hit[1]}.webp` : null;
  }
  /* what the item is, from its words; checked in order */
  const EMOJI = [
    [/pizza/, '🍕'], [/burger/, '🍔'], [/fries|wedges/, '🍟'], [/pasta|macaroni|lasagne|penne|spaghetti/, '🍝'], [/maggi|noodle|chowmein|hakka|ramen/, '🍜'],
    [/momo|dumpling/, '🥟'], [/samosa|kachori|puff/, '🥟'], [/sandwich|toast|grilled|bruschetta|garlic bread|bread/, '🥪'], [/tortilla|wrap|frankie|franky|roll|shawarma/, '🌯'],
    [/biryani|pulao|rice|khichdi|jeera/, '🍚'], [/dosa|uttapam|idli|vada|wada/, '🥞'], [/pav|bhaji|misal|bhurji/, '🍛'], [/dal|curry|masala|kolhapuri|korma|kofta|paneer|palak|chole|rajma|matar|kadhai|kadai|makhani|tikka/, '🍛'],
    [/roti|paratha|naan|kulcha|phulka|puri|bhature/, '🫓'], [/chaat|bhel|puri|papdi|sev|pakora|bhajji|bhajiya|chole/, '🥗'], [/salad|bowl|sprout|healthy/, '🥗'], [/soup/, '🍲'],
    [/matcha|ube/, '🍵'], [/chai|tea|kadha|turmeric|haldi/, '🍵'], [/hot chocolate|chocolate|cocoa|brownie|cake|pastry|mousse/, '🍫'], [/ice ?cream|kulfi|sundae/, '🍨'],
    [/coffee|latte|cappuccino|espresso|mocha|frappe/, '☕'], [/shake|smoothie|lassi|milkshake|cooler|lemonade|mojito|soda|juice|sharbat|mocktail|nimbu|cold/, '🥤'],
    [/cheese|dip|sauce/, '🧀'], [/chips|nachos|papad|namkeen|chivda|mixture|wafer|khakhra|dry/, '🥨'], [/thali|meal|combo/, '🍱'], [/egg|omelette/, '🍳'],
  ];
  const CATEMO = { wraps: '🌯', main: '🍛', chaat: '🥗', mini: '🍱', rice: '🍚', pasta: '🍝', pastas: '🍝', franky: '🌯', sides: '🍟', dry: '🥨', oriental: '🍜', bread: '🥪', snacks: '🥟', maggi: '🍜', burgers: '🍔', meals: '🍱', bowls: '🥗', tea: '🍵', hotcoffee: '☕', cold: '🥤', coolers: '🥤', matcha: '🍵' };
  const HUE = { wraps: 28, main: 12, chaat: 95, mini: 40, rice: 48, pasta: 8, pastas: 8, franky: 22, sides: 52, dry: 35, oriental: 350, bread: 38, snacks: 18, maggi: 45, burgers: 15, meals: 30, bowls: 120, tea: 140, hotcoffee: 25, cold: 200, coolers: 190, matcha: 130 };
  const hash = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const cache = new Map();
  function tile(item) {
    const name = item.name || '?', key = name + '|' + (item.cat || '');
    if (cache.has(key)) return cache.get(key);
    const n = name.toLowerCase(), h = hash(key);
    const hit = EMOJI.find(([re]) => re.test(n));
    const emo = hit ? hit[1] : (CATEMO[item.cat] || '🍽️');
    const hue = ((HUE[item.cat] ?? (h % 360)) + ((h >> 3) % 40) - 20 + 360) % 360, hue2 = (hue + 25 + (h >> 9) % 30) % 360;
    const cx = 20 + (h >> 5) % 80, cy = 15 + (h >> 11) % 40, r = 30 + (h >> 15) % 35;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},78%,86%)"/><stop offset="1" stop-color="hsl(${hue2},70%,72%)"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff" opacity=".28"/><circle cx="${120 - cx}" cy="${105 - cy / 2}" r="${r / 2}" fill="hsl(${hue},80%,60%)" opacity=".18"/><text x="60" y="78" text-anchor="middle" font-size="52">${emo}</text></svg>`;
    const url = 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
    cache.set(key, url); return url;
  }
  return {
    src(item) { return item.img || photo(item.name) || tile(item); },
    hasPhoto(item) { return !!(item.img || photo(item.name)); },
    async fromFile(file, max = 360) {
      const bmp = await createImageBitmap(file);
      const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.7);
    },
  };
})();
