/*
 * Two languages: English and Hindi. The switch (top right, every screen) flips every label,
 * button, message, day name, dish name and dashboard line at once, and is remembered.
 *
 *  tx('English text {x}', {x})      -> the text in the chosen language, with {x} filled in
 *  txp(n, 'one form', 'many form')  -> picks the English singular/plural, then translates ({n} = n)
 *  txn(name)                        -> a dish or raw-material name in the chosen language
 *                                      (only known sample names; anything typed by people stays as typed)
 *  txu(unit)                        -> kg / g / L / pkt / pcs / dozen
 *
 * The English text is the key, so a missing Hindi line falls back to English, never to a blank.
 * Values put into {x} are escaped by the caller; the dictionary itself is trusted, fixed text.
 */
const I18N = (() => {
  const KEY = 'kod.lang';
  let lang = localStorage.getItem(KEY) === 'hi' ? 'hi' : 'en';
  const missing = new Set();

  const HI = {
    /* ---------- shared ---------- */
    'Kitchen Crayons (demo)': 'किचन क्रेयॉन्स (डेमो)',
    'Kitchen Crayons': 'किचन क्रेयॉन्स',
    '‹ Home': '‹ होम',
    'Swami outlet': 'स्वामी आउटलेट',
    'Swami': 'स्वामी',
    'Cloud kitchen': 'क्लाउड किचन',
    'Food photographs: Wikimedia Commons contributors (stand-ins)': 'खाने की तस्वीरें: विकिमीडिया कॉमन्स के योगदानकर्ता (नमूने के लिए)',
    'Today': 'आज',
    'Yesterday': 'कल',
    '2 days back': '2 दिन पहले',
    'Other day': 'दूसरा दिन',
    'Morning': 'सुबह', 'Afternoon': 'दोपहर', 'Evening': 'शाम', 'Night': 'रात',
    'before 12': '12 से पहले', '12 to 4': '12 से 4', '4 to 9': '4 से 9', 'after 9': '9 के बाद',
    'Menu': 'मेन्यू',
    'Sales': 'बिक्री',
    'Day': 'दिन',
    'Where': 'कहाँ',
    'Item': 'आइटम',
    'Remove': 'हटाएँ',
    'Saved': 'सेव हो गया',
    'Bill photo': 'बिल की फ़ोटो',
    'Language': 'भाषा',

    /* ---------- home ---------- */
    'Pav bhaji served on a paper plate at a street cart': 'सड़क के ठेले पर कागज़ की प्लेट में परोसी गई पाव भाजी',
    'Every rupee, from the cart to the <em>kitchen</em>.': 'हर रुपया, ठेले से <em>किचन</em> तक।',
    'Sales, raw-material spend and attendance from the Swami cart and the cloud kitchen, live for the owner.': 'स्वामी ठेले और क्लाउड किचन की बिक्री, कच्चे माल का ख़र्च और हाज़िरी, मालिक के सामने तुरंत।',
    'sales, last 7 days': 'बिक्री, पिछले 7 दिन',
    'plates and cups sold': 'प्लेट और कप बिके',
    'left after raw materials': 'कच्चे माल के बाद बचा',
    'Scroll to open a screen': 'स्क्रीन खोलने के लिए नीचे जाएँ',
    'Pick a screen': 'स्क्रीन चुनें',
    'Screens': 'स्क्रीन',
    '7 days': '7 दिन',
    'Owner dashboard': 'मालिक का डैशबोर्ड',
    'Revenue, costs, profit, best sellers and the days worth a second look': 'कमाई, ख़र्च, मुनाफ़ा, सबसे ज़्यादा बिकने वाले आइटम और वे दिन जिन्हें दोबारा देखना चाहिए',
    "Cart staff: punch in, today's sales, what was bought": 'ठेले का स्टाफ़: पंच इन, आज की बिक्री, क्या ख़रीदा',
    'Kitchen staff: the same three steps, plus the menu': 'किचन स्टाफ़: वही तीन काम, साथ में मेन्यू',
    'Demo with made-up numbers. Everything you enter stays in this browser.': 'यह डेमो है, आँकड़े बनावटी हैं। आप जो भी भरते हैं, वह इसी ब्राउज़र में रहता है।',
    'On the menu': 'मेन्यू में',

    /* ---------- worker screen ---------- */
    'Pav bhaji cooking on a big flat griddle': 'बड़े तवे पर बनती पाव भाजी',
    'Kitchen staff': 'किचन स्टाफ़',
    'Cart staff': 'ठेले का स्टाफ़',
    'Punch in': 'पंच इन',
    'Your name': 'आपका नाम',
    'Type your name': 'अपना नाम लिखें',
    'Punch In': 'पंच इन करें',
    'What was sold': 'क्या बिका',
    'Which day?': 'कौन सा दिन?',
    'Forgot to enter sales on an earlier day? Pick that day below, then enter what was sold.': 'पिछले किसी दिन की बिक्री डालना भूल गए? नीचे वह दिन चुनें, फिर भरें कि क्या बिका।',
    'Which part of the day?': 'दिन का कौन सा समय?',
    'Save sales': 'बिक्री सेव करें',
    'Raw materials bought': 'कच्चा माल ख़रीदा',
    'Take or choose a bill photo': 'बिल की फ़ोटो लें या चुनें',
    'The photo is read on this phone. It is not sent to any AI service.': 'फ़ोटो इसी फ़ोन पर पढ़ी जाती है। इसे किसी AI सेवा को नहीं भेजा जाता।',
    'No bill handy? Use a sample bill (demo)': 'बिल पास नहीं है? नमूना बिल इस्तेमाल करें (डेमो)',
    '+ Add another item': '+ एक और आइटम जोड़ें',
    'Save raw materials': 'कच्चा माल सेव करें',
    'Edit menu': 'मेन्यू बदलें',
    'Done': 'हो गया',
    'Last 7 days': 'पिछले 7 दिन',
    'Saving for <b>{d}</b> ({n} day back). The founder will see this as a late entry.': 'आप <b>{d}</b> के लिए सेव कर रहे हैं ({n} दिन पहले)। मालिक इसे देर से की गई एंट्री के रूप में देखेंगे।',
    'Saving for <b>{d}</b> ({n} days back). The founder will see this as a late entry.': 'आप <b>{d}</b> के लिए सेव कर रहे हैं ({n} दिन पहले)। मालिक इसे देर से की गई एंट्री के रूप में देखेंगे।',
    'Today is {d}': 'आज {d} है',
    'Please type your name first': 'पहले अपना नाम लिखें',
    'Punched in today: ': 'आज पंच इन: ',
    'No one has punched in today yet.': 'आज अभी तक किसी ने पंच इन नहीं किया।',
    '{name} is already punched in for {d} at {time}.': '{name} का {d} को {time} बजे पंच इन पहले से है।',
    '<b>{name}</b> punched in at <b>{time}</b>.': '<b>{name}</b> ने <b>{time}</b> बजे पंच इन किया।',
    '{p} each': 'एक का {p}',
    'One less {name}': '{name} एक कम',
    'One more {name}': '{name} एक ज़्यादा',
    '{name} sold': '{name} बिके',
    'No items to sell yet. Ask the founder to add items to the menu.': 'अभी बेचने के लिए कोई आइटम नहीं है। मालिक से मेन्यू में आइटम जोड़ने को कहें।',
    '{n} item': '{n} आइटम',
    '{n} items': '{n} आइटम',
    'Nothing entered yet': 'अभी कुछ नहीं भरा',
    '10,000 is the most for one item': 'एक आइटम के लिए ज़्यादा से ज़्यादा 10,000',
    'Nothing saved yet for {d}.': '{d} के लिए अभी कुछ सेव नहीं हुआ।',
    'Already saved for {d}:': '{d} के लिए पहले से सेव:',
    'Enter at least one item sold': 'कम से कम एक बिका हुआ आइटम भरें',
    'Sales saved for {d}': '{d} की बिक्री सेव हो गई',
    'What did you buy? (e.g. Onion)': 'क्या ख़रीदा? (जैसे प्याज़)',
    'How much': 'कितना',
    '₹ paid': '₹ दिए',
    'Remove this line': 'यह लाइन हटाएँ',
    'Total paid': 'कुल भुगतान',
    'Bill total (check items)': 'बिल का कुल (आइटम जाँचें)',
    '<b>Sample bill (mock, not read from a photo).</b> ': '<b>नमूना बिल (डेमो, फ़ोटो से नहीं पढ़ा गया)।</b> ',
    'Filled {n} line. Please check each box and correct anything wrong.': '{n} लाइन भरी गई। हर बॉक्स जाँचें और जो ग़लत हो उसे ठीक करें।',
    'Filled {n} lines. Please check each box and correct anything wrong.': '{n} लाइनें भरी गईं। हर बॉक्स जाँचें और जो ग़लत हो उसे ठीक करें।',
    'Bill total says {a} but lines add up to {b}. Please check.': 'बिल पर कुल {a} लिखा है, पर लाइनों का जोड़ {b} है। कृपया जाँचें।',
    'Could not load the bill reader (no internet?). You can type the items below, or try the sample bill.': 'बिल पढ़ने वाला टूल लोड नहीं हुआ (इंटरनेट नहीं है?)। नीचे आइटम लिख दें, या नमूना बिल आज़माएँ।',
    'Could not read that photo. Please type the items below.': 'वह फ़ोटो पढ़ी नहीं जा सकी। नीचे आइटम लिख दें।',
    'Enter what you bought': 'क्या ख़रीदा, वह भरें',
    'A number is too big. Please check the lines.': 'कोई संख्या बहुत बड़ी है। लाइनें जाँचें।',
    'Each line needs a name and the ₹ paid': 'हर लाइन में नाम और दिए गए ₹ ज़रूरी हैं',
    'Raw materials saved for {d}': '{d} का कच्चा माल सेव हो गया',
    'Punch-in': 'पंच इन',
    'Bought': 'ख़रीदा',
    'none': 'कोई नहीं',
    'not entered': 'नहीं भरा',

    /* ---------- bill reader ---------- */
    'Preparing photo…': 'फ़ोटो तैयार हो रही है…',
    'Loading reader (first time needs internet)…': 'बिल रीडर लोड हो रहा है (पहली बार इंटरनेट चाहिए)…',
    'Reading the bill on this phone…': 'इसी फ़ोन पर बिल पढ़ा जा रहा है…',
    'Reading the bill on this phone… {p}%': 'इसी फ़ोन पर बिल पढ़ा जा रहा है… {p}%',

    /* ---------- checks and storage ---------- */
    'No photo chosen.': 'कोई फ़ोटो नहीं चुनी।',
    'That file is not a photo. Please pick a JPG or PNG.': 'यह फ़ाइल फ़ोटो नहीं है। JPG या PNG चुनें।',
    'That photo is over 10 MB. Please pick a smaller one.': 'यह फ़ोटो 10 MB से बड़ी है। छोटी फ़ोटो चुनें।',
    'Phone storage is full. Remove some photos.': 'फ़ोन की स्टोरेज भर गई है। कुछ फ़ोटो हटाएँ।',
    '{n} damaged entry was skipped': '{n} ख़राब एंट्री छोड़ दी गई',
    '{n} damaged entries were skipped': '{n} ख़राब एंट्री छोड़ दी गईं',

    /* ---------- menu ---------- */
    'No items on the menu yet.': 'मेन्यू में अभी कोई आइटम नहीं है।',
    'Change photo': 'फ़ोटो बदलें',
    'Add photo': 'फ़ोटो जोड़ें',
    'Remove my photo': 'मेरी फ़ोटो हटाएँ',
    'Item name': 'आइटम का नाम',
    'Price (₹)': 'दाम (₹)',
    'Show on menu': 'मेन्यू में दिखाएँ',
    'Also sold at Swami outlet': 'स्वामी आउटलेट पर भी बिकता है',
    '+ Add a menu item': '+ मेन्यू आइटम जोड़ें',
    'Item name cannot be empty': 'आइटम का नाम ख़ाली नहीं हो सकता',
    'Price is too high': 'दाम बहुत ज़्यादा है',
    'Enter a price of 0 or more': '0 या उससे ज़्यादा दाम भरें',
    'Price saved': 'दाम सेव हो गया',
    'Photo saved': 'फ़ोटो सेव हो गई',
    'Could not read that photo': 'वह फ़ोटो पढ़ी नहीं जा सकी',
    'New item': 'नया आइटम',

    /* ---------- owner dashboard ---------- */
    'Demo data': 'डेमो डेटा',
    'Lock the dashboard now': 'डैशबोर्ड अभी लॉक करें',
    'Lock': 'लॉक',
    'Owner sections': 'मालिक के सेक्शन',
    'Dashboard': 'डैशबोर्ड',
    'Records': 'रिकॉर्ड',
    'Attendance': 'हाज़िरी',
    'Reset demo data': 'डेमो डेटा रीसेट करें',
    'Change owner PIN': 'मालिक का PIN बदलें',
    'Data lives only in this browser. Nothing is uploaded.': 'डेटा सिर्फ़ इसी ब्राउज़र में रहता है। कुछ भी अपलोड नहीं होता।',
    'Replace everything with fresh sample data? Your entries will be lost.': 'सब कुछ नए नमूना डेटा से बदल दें? आपकी एंट्री मिट जाएँगी।',
    'Demo data reset': 'डेमो डेटा रीसेट हो गया',
    '14 days': '14 दिन',
    'All': 'सब',
    'Combined': 'कुल मिलाकर',
    '{n} sold': '{n} बिके',
    'Revenue and expenses per day': 'हर दिन की कमाई और ख़र्च',
    '{d}: sales {a}, spent {b}, profit {c}': '{d}: बिक्री {a}, ख़र्च {b}, मुनाफ़ा {c}',
    '{d}: sales {a}, spent {b}, loss {c}': '{d}: बिक्री {a}, ख़र्च {b}, घाटा {c}',
    'Raw materials spent': 'कच्चे माल पर ख़र्च',
    'Revenue': 'कमाई',
    '{n} items sold': '{n} आइटम बिके',
    'Expenses (raw materials)': 'ख़र्च (कच्चा माल)',
    '{p}% of revenue': 'कमाई का {p}%',
    'Profit': 'मुनाफ़ा',
    'Loss': 'घाटा',
    '{p}% margin': '{p}% मार्जिन',
    'Outlet vs cloud kitchen': 'आउटलेट बनाम क्लाउड किचन',
    'Expenses': 'ख़र्च',
    'Profit / loss': 'मुनाफ़ा / घाटा',
    'Cost % of sales': 'बिक्री में ख़र्च %',
    'Days worked': 'काम के दिन',
    'Late entries': 'देर से एंट्री',
    'Where money may be leaking': 'पैसा कहाँ लीक हो सकता है',
    'Check': 'जाँचें', 'Ask': 'पूछें', 'Note': 'ध्यान दें',
    'Nothing unusual in this period.': 'इस अवधि में कुछ असामान्य नहीं।',
    'These are checks, not proof. They point to days worth asking about.': 'ये सिर्फ़ जाँच के संकेत हैं, सबूत नहीं। ये बताते हैं कि किन दिनों के बारे में पूछना चाहिए।',
    'Sales vs spend, day by day': 'रोज़ की बिक्री बनाम ख़र्च',
    'No entries in this period.': 'इस अवधि में कोई एंट्री नहीं।',
    'Best sellers': 'सबसे ज़्यादा बिकने वाले',
    '<b>{n}</b> sells the most: {q} sold, {a}.': '<b>{n}</b> सबसे ज़्यादा बिकता है: {q} बिके, {a}।',
    'No sales in this period.': 'इस अवधि में कोई बिक्री नहीं।',
    'When things sell': 'कब क्या बिकता है',
    'Busiest: <b>{s}</b> ({h}) with {n} items': 'सबसे व्यस्त समय: <b>{s}</b> ({h}), {n} आइटम',
    'Time comes from the part of the day the worker picked when saving sales.': 'समय वही है जो स्टाफ़ ने बिक्री सेव करते समय चुना था।',
    '{n} day with money spent but no sales entered': '{n} दिन जब पैसा ख़र्च हुआ पर बिक्री नहीं भरी गई',
    '{n} days with money spent but no sales entered': '{n} दिन जब पैसा ख़र्च हुआ पर बिक्री नहीं भरी गई',
    '{o}, {d}: spent {a}, no sales recorded': '{o}, {d}: {a} ख़र्च, कोई बिक्री दर्ज नहीं',
    '{n} day with sales but nobody punched in': '{n} दिन जब बिक्री हुई पर किसी ने पंच इन नहीं किया',
    '{n} days with sales but nobody punched in': '{n} दिन जब बिक्री हुई पर किसी ने पंच इन नहीं किया',
    '{o}, {d}: sales {a}, no punch-in': '{o}, {d}: बिक्री {a}, कोई पंच इन नहीं',
    'Money spent with no bill photo on {n} day': '{n} दिन बिना बिल की फ़ोटो के पैसा ख़र्च हुआ',
    'Money spent with no bill photo on {n} days': '{n} दिन बिना बिल की फ़ोटो के पैसा ख़र्च हुआ',
    '…and {n} more': '…और {n} दिन',
    '{n} day with unusually high spend': '{n} दिन असामान्य रूप से ज़्यादा ख़र्च',
    '{n} days with unusually high spend': '{n} दिन असामान्य रूप से ज़्यादा ख़र्च',
    '{o}, {d}: spent {a} (usual about {b})': '{o}, {d}: {a} ख़र्च (आम तौर पर लगभग {b})',
    'Amount shown is the extra over the usual day.': 'दिखाई गई रकम आम दिन से ज़्यादा ख़र्च हुआ हिस्सा है।',
    '{n} day that ran at a loss': '{n} दिन घाटे में रहा',
    '{n} days that ran at a loss': '{n} दिन घाटे में रहे',
    '{o}, {d}: sales {a}, spent {b}': '{o}, {d}: बिक्री {a}, ख़र्च {b}',
    '{n} day filled in late ({m} entries)': '{n} दिन देर से भरा गया ({m} एंट्री)',
    '{n} days filled in late ({m} entries)': '{n} दिन देर से भरे गए ({m} एंट्री)',
    '{o}, {d}: saved {n} day later': '{o}, {d}: {n} दिन बाद सेव हुआ',
    '{o}, {d}: saved {n} days later': '{o}, {d}: {n} दिन बाद सेव हुआ',
    'one list for the kitchen and the outlet': 'किचन और आउटलेट के लिए एक ही लिस्ट',
    "Change a name, price or picture here and it shows on the cloud kitchen screen straight away. “Also sold at Swami outlet” puts the item on the outlet's sales list. Past sales keep the price they were sold at.": 'यहाँ नाम, दाम या तस्वीर बदलें, वह तुरंत क्लाउड किचन की स्क्रीन पर दिखेगा। “स्वामी आउटलेट पर भी बिकता है” चुनने से आइटम आउटलेट की बिक्री लिस्ट में आ जाता है। पुरानी बिक्री उसी दाम पर रहती है जिस पर वह बिकी थी।',
    'Open the cloud kitchen screen': 'क्लाउड किचन की स्क्रीन खोलें',
    'Raw materials': 'कच्चा माल',
    '{n} entry. Only the founder can remove an entry here; workers can only add.': '{n} एंट्री। यहाँ सिर्फ़ मालिक एंट्री हटा सकते हैं; स्टाफ़ सिर्फ़ जोड़ सकता है।',
    '{n} entries. Only the founder can remove an entry here; workers can only add.': '{n} एंट्री। यहाँ सिर्फ़ मालिक एंट्री हटा सकते हैं; स्टाफ़ सिर्फ़ जोड़ सकता है।',
    'Time': 'समय',
    'Qty': 'मात्रा',
    'Amount': 'रकम',
    'By': 'किसने',
    'Paid': 'भुगतान',
    'Bill': 'बिल',
    'late': 'देर से',
    'Remove entry': 'एंट्री हटाएँ',
    'Nothing here for this period.': 'इस अवधि में यहाँ कुछ नहीं।',
    'Show more ({n} left)': 'और दिखाएँ ({n} बाकी)',
    'Remove this entry? This cannot be undone.': 'यह एंट्री हटाएँ? यह वापस नहीं होगा।',
    'no bill': 'बिल नहीं',
    'bill': 'बिल',
    'bill (mock)': 'बिल (डेमो)',
    'Who worked how many days': 'किसने कितने दिन काम किया',
    'Name': 'नाम',
    'Days punched in': 'पंच इन वाले दिन',
    'Last punch-in': 'आख़िरी पंच इन',
    'No punch-ins in this period.': 'इस अवधि में कोई पंच इन नहीं।',
    'Punch-in log': 'पंच इन लॉग',
    'added late': 'देर से जोड़ा',
    'Nothing here.': 'यहाँ कुछ नहीं।',

    /* ---------- owner PIN lock ---------- */
    'Owner only': 'सिर्फ़ मालिक',
    'Enter the owner PIN': 'मालिक का PIN डालें',
    'Demo PIN is <b>1234</b>. ': 'डेमो PIN <b>1234</b> है। ',
    'The dashboard locks itself after 10 minutes with no use.': '10 मिनट इस्तेमाल न होने पर डैशबोर्ड ख़ुद लॉक हो जाता है।',
    'Owner PIN': 'मालिक का PIN',
    'Open dashboard': 'डैशबोर्ड खोलें',
    '‹ Back home': '‹ होम पर वापस',
    'Too many wrong tries. Try again in {s} s.': 'बहुत बार ग़लत PIN। {s} सेकंड बाद फिर कोशिश करें।',
    'The PIN is 4 to 8 digits.': 'PIN 4 से 8 अंकों का होता है।',
    'Wrong PIN. {n} try left before a short lock.': 'ग़लत PIN। थोड़ी देर के लॉक से पहले {n} कोशिश बाकी।',
    'Wrong PIN. {n} tries left before a short lock.': 'ग़लत PIN। थोड़ी देर के लॉक से पहले {n} कोशिशें बाकी।',
    'New PIN (4 to 8 digits)': 'नया PIN (4 से 8 अंक)',
    'Type it again': 'फिर से लिखें',
    'Save new PIN': 'नया PIN सेव करें',
    'The PIN must be 4 to 8 digits': 'PIN 4 से 8 अंकों का होना चाहिए',
    'The two PINs do not match': 'दोनों PIN मेल नहीं खाते',
    'Pick a PIN other than 1234': '1234 के अलावा कोई PIN चुनें',
    'New PIN saved': 'नया PIN सेव हो गया',

    /* ---------- commission, reports, invoice ---------- */
    'Commission to pay': 'कमीशन देना है',
    'Profit after commission: {a}': 'कमीशन के बाद मुनाफा: {a}',
    'Reports': 'रिपोर्ट',
    'PDF, made on this device': 'PDF, इसी फोन पर बनती है',
    'Weekly report (PDF)': 'साप्ताहिक रिपोर्ट (PDF)',
    'Monthly report (PDF)': 'मासिक रिपोर्ट (PDF)',
    'Weekly = the last 7 days. Monthly = the last 30 days. Both places together, with each one shown, plus best sellers, busy times, commission and the checks below.': 'साप्ताहिक = पिछले 7 दिन। मासिक = पिछले 30 दिन। दोनों जगहें मिलाकर, हर जगह अलग भी, साथ में सबसे ज़्यादा बिकने वाली चीज़ें, भीड़ का समय, कमीशन और नीचे की जाँचें।',
    'Items sold × rate per item, for each person. Example: 120 items × ₹4 = ₹480.': 'हर व्यक्ति के लिए: बिके आइटम × प्रति आइटम रेट। उदाहरण: 120 आइटम × ₹4 = ₹480।',
    'Commission rates': 'कमीशन रेट',
    'you decide who gets how much per item': 'किसको प्रति आइटम कितना मिलेगा, आप तय करें',
    'Invoice': 'इनवॉइस',
    'PDF for the customer, to send on WhatsApp': 'ग्राहक के लिए PDF, व्हाट्सऐप पर भेजने के लिए',
    'Items sold': 'बिके आइटम',
    'Rate per item': 'प्रति आइटम रेट',
    'To pay': 'देना है',
    'Total': 'कुल',
    'A new rate counts from the next sale that is saved. Sales already saved keep the rate they had.': 'नया रेट अगली सेव होने वाली बिक्री से लगेगा। जो बिक्री पहले सेव हो चुकी है, उसका रेट वही रहेगा।',
    'Save': 'सेव करें',
    'No one added yet.': 'अभी किसी को जोड़ा नहीं गया।',
    'Sold items but no rate yet': 'आइटम बेचे हैं पर रेट तय नहीं',
    'Add': 'जोड़ें',
    'Add a person': 'व्यक्ति जोड़ें',
    'Add person': 'व्यक्ति जोड़ें',
    'Rate must be a number from 0 to {n}': 'रेट 0 से {n} के बीच की संख्या होना चाहिए',
    'Please type a name': 'कृपया नाम लिखें',
    'That person is already on the list': 'यह व्यक्ति पहले से सूची में है',
    'Remove {n} from the commission list? Sales already saved keep their commission.': '{n} को कमीशन सूची से हटाएँ? पहले सेव हुई बिक्री का कमीशन वैसा ही रहेगा।',
    'Removed': 'हटा दिया',
    'Added': 'जोड़ दिया',
    'by': 'द्वारा',
    'INVOICE': 'इनवॉइस',
    'Bill to': 'किसको बिल',
    'Rate': 'रेट',
    'Subtotal': 'उप-कुल',
    'Extra charge': 'अतिरिक्त शुल्क',
    'Discount': 'छूट',
    'Pay by UPI': 'UPI से भुगतान',
    'Customer name': 'ग्राहक का नाम',
    'Who is this invoice for?': 'यह इनवॉइस किसके लिए है?',
    'Customer WhatsApp number (optional)': 'ग्राहक का व्हाट्सऐप नंबर (ज़रूरी नहीं)',
    'Only used to open the chat. Not saved.': 'सिर्फ चैट खोलने के लिए। सेव नहीं होता।',
    'What did they order?': 'उन्होंने क्या मँगाया?',
    'Extra charge (e.g. delivery)': 'अतिरिक्त शुल्क (जैसे डिलीवरी)',
    'Delivery': 'डिलीवरी',
    'Create invoice PDF': 'इनवॉइस PDF बनाएँ',
    'Business details on the invoice': 'इनवॉइस पर बिज़नेस की जानकारी',
    'Please type the customer name': 'कृपया ग्राहक का नाम लिखें',
    'Pick at least one item': 'कम से कम एक आइटम चुनें',
    'Could not make the invoice': 'इनवॉइस नहीं बन सका',
    'Invoice {no} from {name}: total {t}. Thank you!': '{name} की ओर से इनवॉइस {no}: कुल {t}। धन्यवाद!',
    'Invoice {no} is ready.': 'इनवॉइस {no} तैयार है।',
    'Total {t}.': 'कुल {t}।',
    'Invoice preview': 'इनवॉइस की झलक',
    'Send on WhatsApp': 'व्हाट्सऐप पर भेजें',
    'Download PDF': 'PDF डाउनलोड करें',
    'Open WhatsApp chat with the customer': 'ग्राहक के साथ व्हाट्सऐप चैट खोलें',
    'Make another invoice': 'एक और इनवॉइस बनाएँ',
    'Invoice saved as PDF': 'इनवॉइस PDF में सेव हो गया',
    'Save details': 'जानकारी सेव करें',
    'The business name cannot be empty': 'बिज़नेस का नाम खाली नहीं हो सकता',
    'Weekly report': 'साप्ताहिक रिपोर्ट',
    'Monthly report': 'मासिक रिपोर्ट',
    'Last 30 days': 'पिछले 30 दिन',
    'Commission': 'कमीशन',
    'Items sold × rate per item, for each person.': 'हर व्यक्ति के लिए बिके आइटम × प्रति आइटम रेट।',
    'Made on': 'बनाया गया',
    'Report saved as PDF': 'रिपोर्ट PDF में सेव हो गई',
    'Could not make the report': 'रिपोर्ट नहीं बन सकी',
    'Make a PDF invoice for a customer and send it on WhatsApp.': 'ग्राहक के लिए PDF इनवॉइस बनाएँ और व्हाट्सऐप पर भेजें।',
    'Tap Send on WhatsApp and choose the customer. The PDF goes along with it.': 'व्हाट्सऐप पर भेजें दबाएँ और ग्राहक को चुनें। PDF साथ में चला जाएगा।',
    'On a computer: download the PDF, open the chat, then attach the PDF.': 'कंप्यूटर पर: PDF डाउनलोड करें, चैट खोलें, फिर PDF जोड़ें।',
    'Business name': 'बिज़नेस का नाम',
    'By (owner name)': 'मालिक का नाम (द्वारा)',
    'Phone on the invoice': 'इनवॉइस पर फोन',
    'Address line': 'पता',
    'UPI ID (optional)': 'UPI ID (ज़रूरी नहीं)',
    'Note at the bottom': 'नीचे का संदेश',
    'No items on the menu yet.': 'मेन्यू में अभी कोई आइटम नहीं।',
    'Pick your screen.': 'अपनी स्क्रीन चुनें।',
    'Kitchen staff: the same steps, plus the menu and invoices': 'किचन स्टाफ: वही स्टेप, साथ में मेन्यू और इनवॉइस',
    'Sales, costs, profit, staff commission, reports': 'बिक्री, खर्च, मुनाफा, स्टाफ कमीशन, रिपोर्ट',
    'Item by time of day': 'आइटम और समय',

    /* ---------- explain mode, home ---------- */
    'One simple system for the Swami cart, the cloud kitchen and the owner. Pick your screen.': 'स्वामी कार्ट, क्लाउड किचन और मालिक के लिए एक आसान सिस्टम। अपनी स्क्रीन चुनें।',
    'New here? Tap Explain (top right) on any screen for a plain-English tour.': 'पहली बार देख रहे हैं? किसी भी स्क्रीन पर ऊपर दाईं तरफ "समझाएँ" दबाएँ, आसान भाषा में पूरा परिचय मिलेगा।',
    'For cart staff': 'कार्ट स्टाफ के लिए',
    'For kitchen staff': 'किचन स्टाफ के लिए',
    'The same steps, plus the menu and invoices': 'वही स्टेप, साथ में मेन्यू और इनवॉइस',
    'For the owner': 'मालिक के लिए',
    'PIN protected. Sales, costs, profit, commission, reports': 'PIN से सुरक्षित। बिक्री, खर्च, मुनाफा, कमीशन, रिपोर्ट',
    'How it works': 'यह कैसे काम करता है',
    'Staff enter': 'स्टाफ भरता है',
    'Cart and kitchen staff use their phone: punch in, tap what was sold, add what was bought or photograph the bill.': 'कार्ट और किचन का स्टाफ अपने फोन पर: पंच इन करता है, जो बिका वह दबाता है, जो खरीदा वह जोड़ता है या बिल की फोटो खींचता है।',
    'One shared list': 'एक साझा सूची',
    'Everything lands in one place. The menu is a single list, so a price change shows everywhere at once.': 'सब कुछ एक ही जगह जमा होता है। मेन्यू एक ही सूची है, इसलिए दाम बदलते ही हर जगह बदल जाता है।',
    'Owner sees': 'मालिक देखता है',
    'Revenue, spending, profit, staff commission, days worth a second look, PDF reports and invoices.': 'कमाई, खर्च, मुनाफा, स्टाफ का कमीशन, दोबारा देखने लायक दिन, PDF रिपोर्ट और इनवॉइस।',
    'Explain this: {t}': 'यह समझें: {t}',
    'Close': 'बंद करें',
    'What it is': 'यह क्या है',
    'Why': 'क्यों',
    'Owner gets': 'मालिक को मिलता है',
    '‹ Back': '‹ पीछे',
    'Next ›': 'आगे ›',
    'Explain': 'समझाएँ',
    'Steps': 'स्टेप',
    'Step 1: Punch in': 'स्टेप 1: पंच इन',
    'Staff type their name and tap Punch In. The phone saves the day and the time.': 'स्टाफ अपना नाम लिखकर पंच इन दबाता है। फोन दिन और समय सेव कर लेता है।',
    'It is the attendance register, without a register. It also shows who entered each sale.': 'यह बिना रजिस्टर का हाज़िरी रजिस्टर है। यह भी पता चलता है कि हर बिक्री किसने भरी।',
    'Records, then Attendance, and "Days worked" on the dashboard.': 'रिकॉर्ड में हाज़िरी, और डैशबोर्ड पर "काम के दिन"।',
    'Step 2: What was sold': 'स्टेप 2: क्या बिका',
    'Tap + for each item sold, then pick the day and the part of the day.': 'जो आइटम बिका उसके लिए + दबाएँ, फिर दिन और दिन का हिस्सा चुनें।',
    'Revenue, best sellers and the busy hours all come from here. Forgot a day? Pick that earlier day and enter it; the owner sees it marked as late.': 'कमाई, सबसे ज़्यादा बिकने वाले आइटम और भीड़ के घंटे, सब यहीं से बनते हैं। कोई दिन भूल गए? वह पिछला दिन चुनकर भर दें; मालिक को वह "देर से" दिखेगा।',
    'Dashboard: Revenue, Best sellers, When things sell.': 'डैशबोर्ड: कमाई, सबसे ज़्यादा बिकने वाले, कब क्या बिकता है।',
    'Step 3: Raw materials bought': 'स्टेप 3: खरीदा गया कच्चा माल',
    'Type what was bought and the rupees paid, or photograph the bill and let it fill the lines.': 'जो खरीदा और जितने ₹ दिए वह लिखें, या बिल की फोटो खींचें और लाइनें अपने आप भरने दें।',
    'Raw materials are the main cost. A bill photo is proof of what was paid.': 'कच्चा माल सबसे बड़ा खर्च है। बिल की फोटो इस बात का सबूत है कि कितना दिया।',
    'Dashboard: Expenses and Profit. Days with spending but no bill get flagged.': 'डैशबोर्ड: खर्च और मुनाफा। जिन दिनों खर्च हुआ पर बिल नहीं है, वे निशान लगकर दिखते हैं।',
    'Reading a bill photo': 'बिल की फोटो पढ़ना',
    'The phone reads the bill by itself. The photo is not sent to any AI service.': 'फोन बिल को खुद पढ़ता है। फोटो किसी AI सर्विस को नहीं भेजी जाती।',
    'It saves typing and keeps your numbers private. Staff still check the lines it filled in.': 'टाइपिंग बचती है और आपके आँकड़े निजी रहते हैं। भरी हुई लाइनें स्टाफ फिर भी जाँच लेता है।',
    'The bill shows next to the entry in Records.': 'बिल रिकॉर्ड में उस एंट्री के पास दिखता है।',
    'One list of dishes with name, price and picture.': 'डिशों की एक सूची: नाम, दाम और फोटो के साथ।',
    'Change a price once and it changes everywhere. Past sales keep the price they were sold at.': 'दाम एक बार बदलें, हर जगह बदल जाता है। पुरानी बिक्री उसी दाम पर रहती है जिस पर बिकी थी।',
    'The owner can edit the same list in the Menu tab.': 'मालिक यही सूची मेन्यू टैब में बदल सकता है।',
    'Pick items, type the customer name and tap Create. A PDF invoice is made on the phone.': 'आइटम चुनें, ग्राहक का नाम लिखें और बनाएँ दबाएँ। फोन पर ही PDF इनवॉइस बन जाता है।',
    'A neat invoice to send on WhatsApp in seconds. The customer name and number are not saved.': 'व्हाट्सऐप पर सेकंडों में भेजने लायक साफ इनवॉइस। ग्राहक का नाम और नंबर सेव नहीं होते।',
    'The owner sets the business name and details in the Invoice tab.': 'मालिक इनवॉइस टैब में बिज़नेस का नाम और जानकारी तय करता है।',
    'A small table of the last week: punch-ins, sales and purchases.': 'पिछले हफ्ते की छोटी तालिका: पंच इन, बिक्री और खरीद।',
    'Gaps show in red ("not entered"), so they get filled in the same day.': 'छूटी हुई जगहें लाल रंग में ("नहीं भरा") दिखती हैं, ताकि उसी दिन भर दी जाएँ।',
    'The owner\'s checks use the same gaps.': 'मालिक की जाँचें भी इन्हीं छूटी जगहों से बनती हैं।',
    'Swami outlet screen': 'स्वामी आउटलेट की स्क्रीन',
    'The cart staff\'s phone screen. Three big steps: punch in, enter sales, enter what was bought.': 'कार्ट स्टाफ की फोन स्क्रीन। तीन बड़े स्टेप: पंच इन, बिक्री भरना, खरीदा हुआ माल भरना।',
    'Staff finish in a minute at the cart. No notebooks and no phone calls to the owner.': 'स्टाफ कार्ट पर एक मिनट में निपटा देता है। न कॉपी, न मालिक को फोन।',
    'Everything entered shows on the owner dashboard.': 'जो भी भरा जाता है वह मालिक के डैशबोर्ड पर दिखता है।',
    'Cloud kitchen screen': 'क्लाउड किचन की स्क्रीन',
    'The same steps as the cart, plus the menu list and invoices for customers.': 'कार्ट जैसे ही स्टेप, साथ में मेन्यू सूची और ग्राहकों के लिए इनवॉइस।',
    'Both places are entered the same way, so the owner can compare them fairly.': 'दोनों जगहें एक ही तरीके से भरी जाती हैं, इसलिए मालिक सही तुलना कर सकता है।',
    'The dashboard shows each place and both together.': 'डैशबोर्ड हर जगह अलग और दोनों मिलाकर दिखाता है।',
    'A PIN-locked screen that only the owner opens.': 'PIN से बंद स्क्रीन, जिसे सिर्फ मालिक खोलता है।',
    'The owner sees sales, costs and profit without asking anyone.': 'मालिक बिना किसी से पूछे बिक्री, खर्च और मुनाफा देख लेता है।',
    'Revenue, expenses, profit, commission, reports.': 'कमाई, खर्च, मुनाफा, कमीशन, रिपोर्ट।',
    'The whole system in 3 steps': 'पूरा सिस्टम 3 स्टेप में',
    'Staff enter, it lands in one shared list, the owner sees the result.': 'स्टाफ भरता है, सब एक साझा सूची में जाता है, मालिक नतीजा देखता है।',
    'Because everything goes into one list, the numbers never disagree.': 'क्योंकि सब कुछ एक ही सूची में जाता है, आँकड़े कभी आपस में नहीं टकराते।',
    'Tap Explain on any screen for the details of that screen.': 'किसी भी स्क्रीन की पूरी जानकारी के लिए वहाँ "समझाएँ" दबाएँ।',
    'The four numbers': 'चार मुख्य आँकड़े',
    'Revenue is what was sold. Expenses is raw materials bought. Profit is revenue minus expenses. Commission is what staff are owed.': 'कमाई = जो बिका। खर्च = खरीदा हुआ कच्चा माल। मुनाफा = कमाई घटा खर्च। कमीशन = स्टाफ को देना है।',
    'The owner\'s morning view, in one glance.': 'मालिक की सुबह की नज़र, एक झलक में।',
    'Use the buttons above to change the days or the place (outlet, kitchen or both).': 'ऊपर के बटन से दिन या जगह (आउटलेट, किचन या दोनों) बदलें।',
    'PDF reports': 'PDF रिपोर्ट',
    'One tap makes a weekly or monthly report as a PDF on this device.': 'एक टैप में साप्ताहिक या मासिक रिपोर्ट इसी फोन पर PDF बन जाती है।',
    'Share it or keep it for records, with no spreadsheet work.': 'भेजें या रिकॉर्ड के लिए रखें, स्प्रेडशीट का कोई काम नहीं।',
    'Totals, each place, best sellers, commission and the checks.': 'कुल आँकड़े, हर जगह, सबसे ज़्यादा बिकने वाले, कमीशन और जाँचें।',
    'Both places side by side.': 'दोनों जगहें आमने-सामने।',
    'Shows which place earns more, and which one spends more of every rupee it sells.': 'दिखाता है कि कौन सी जगह ज़्यादा कमाती है, और कौन हर बिके रुपये में से ज़्यादा खर्च करती है।',
    'Cost % of sales is raw materials divided by revenue.': 'बिक्री पर खर्च % = कच्चा माल ÷ कमाई।',
    'Automatic checks: spending with no sales, no bill photo, unusually high spend, days at a loss and late entries.': 'अपने आप होने वाली जाँचें: खर्च पर बिक्री नहीं, बिल की फोटो नहीं, बहुत ज़्यादा खर्च, घाटे के दिन और देर से भरी एंट्री।',
    'It points the owner to the days worth asking about, without reading every row.': 'हर लाइन पढ़े बिना मालिक को वे दिन दिख जाते हैं जिनके बारे में पूछना चाहिए।',
    'These are checks, not proof.': 'ये जाँच हैं, सबूत नहीं।',
    'Day by day': 'रोज़ का हिसाब',
    'Green is sales, orange is raw materials spent.': 'हरा = बिक्री, नारंगी = कच्चे माल पर खर्च।',
    'Slow days and sudden spending jumps stand out.': 'सुस्त दिन और अचानक बढ़ा खर्च तुरंत दिख जाते हैं।',
    'Hover or tap a bar for the numbers.': 'आँकड़े देखने के लिए बार पर टैप करें।',
    'Items ranked by how many were sold.': 'आइटम इस क्रम में कि कितने बिके।',
    'Decide what to cook more of, push harder or drop.': 'तय करें कि क्या ज़्यादा बनाना है, ज़्यादा बेचना है या हटाना है।',
    'Picture, count and rupees for each item.': 'हर आइटम की फोटो, गिनती और रुपये।',
    'Sales split by part of the day.': 'दिन के हिस्सों के हिसाब से बिक्री।',
    'Staff the busy hours and find the quiet ones.': 'भीड़ के घंटों में स्टाफ लगाएँ और सुस्त घंटे पहचानें।',
    'It uses the part of the day chosen when sales were saved.': 'यह वही दिन का हिस्सा लेता है जो बिक्री सेव करते समय चुना गया था।',
    'Items sold times each person\'s rate per item.': 'बिके आइटम × हर व्यक्ति का प्रति आइटम रेट।',
    'Pay is worked out from the sales each person entered, so there is nothing to argue about.': 'हिसाब हर व्यक्ति की भरी हुई बिक्री से निकलता है, इसलिए बहस की कोई बात नहीं।',
    'Example: 120 items at ₹4 each is ₹480.': 'उदाहरण: 120 आइटम × ₹4 = ₹480।',
    'The owner adds, changes or removes people and their rate per item.': 'मालिक लोगों को जोड़ता, बदलता या हटाता है, और उनका प्रति आइटम रेट तय करता है।',
    'Different people can have different rates, such as ₹4 for one and ₹2 for another.': 'अलग-अलग लोगों का रेट अलग हो सकता है, जैसे एक का ₹4 और दूसरे का ₹2।',
    'A new rate counts from the next sale. Old sales keep their rate.': 'नया रेट अगली बिक्री से लगता है। पुरानी बिक्री अपने रेट पर रहती है।',
    'The one list of dishes with name, price, picture and where it is sold.': 'डिशों की एक ही सूची: नाम, दाम, फोटो और कहाँ बिकती है।',
    'It is the single source of truth: change it here and the staff screens update at once.': 'यही एकमात्र सही सूची है: यहाँ बदलें तो स्टाफ की स्क्रीन तुरंत बदल जाती हैं।',
    'Past sales keep the price they were sold at.': 'पुरानी बिक्री उसी दाम पर रहती है जिस पर बिकी थी।',
    'Pick items, add a delivery charge or discount, type the customer name and tap Create.': 'आइटम चुनें, डिलीवरी शुल्क या छूट जोड़ें, ग्राहक का नाम लिखें और बनाएँ दबाएँ।',
    'A PDF invoice with the business name, ready to send on WhatsApp.': 'बिज़नेस के नाम वाला PDF इनवॉइस, व्हाट्सऐप पर भेजने के लिए तैयार।',
    'Business name and details are set in the box at the bottom.': 'बिज़नेस का नाम और जानकारी नीचे वाले बॉक्स में तय होती है।',
    'Every sale, raw material purchase and punch-in, in one place.': 'हर बिक्री, कच्चे माल की खरीद और पंच इन, एक ही जगह।',
    'The owner can remove a wrong entry. Staff can only add.': 'गलत एंट्री सिर्फ मालिक हटा सकता है। स्टाफ सिर्फ जोड़ सकता है।',
    'Late entries are tagged, and bills show next to purchases.': 'देर से भरी एंट्री पर निशान लगता है, और बिल खरीद के पास दिखते हैं।',
    'The dashboard asks for a PIN before it opens.': 'डैशबोर्ड खुलने से पहले PIN माँगता है।',
    'Staff on a shared phone cannot see the numbers.': 'साझा फोन पर स्टाफ आँकड़े नहीं देख सकता।',
    'The demo PIN is 1234. The owner changes it at the bottom of the dashboard.': 'डेमो PIN 1234 है। मालिक इसे डैशबोर्ड के नीचे से बदलता है।',
    'Punch in, enter today\'s sales, add what was bought': 'पंच इन करें, आज की बिक्री भरें, खरीदा हुआ माल जोड़ें',
    'Items sold × rate for that item, for each person. Example: 120 Pav Bhaji × ₹6 = ₹720.': 'हर व्यक्ति के लिए: बिके आइटम × उस आइटम का रेट। उदाहरण: 120 पाव भाजी × ₹6 = ₹720।',
    'set a rate for each person and each product': 'हर व्यक्ति और हर प्रोडक्ट का रेट तय करें',
    'Other items': 'बाकी आइटम',
    'Rate for other items': 'बाकी आइटम का रेट',
    'Rate for each product (empty = the other-items rate)': 'हर प्रोडक्ट का रेट (खाली = बाकी आइटम वाला रेट)',
    'Items sold times that person\'s rate for each product.': 'बिके आइटम × उस व्यक्ति का हर प्रोडक्ट का रेट।',
    'Example: 120 Pav Bhaji at ₹6 each is ₹720.': 'उदाहरण: 120 पाव भाजी × ₹6 = ₹720।',
    'The owner adds, changes or removes people, and sets a rate for each product they sell.': 'मालिक लोगों को जोड़ता, बदलता या हटाता है, और वे जो प्रोडक्ट बेचते हैं उनका अलग-अलग रेट तय करता है।',
    'Rates differ by person and by product, such as ₹6 for Pav Bhaji and ₹2 for Vada Pav. A product left empty uses the other-items rate.': 'रेट व्यक्ति और प्रोडक्ट के हिसाब से अलग हो सकते हैं, जैसे पाव भाजी का ₹6 और वड़ा पाव का ₹2। खाली छोड़े प्रोडक्ट पर बाकी आइटम वाला रेट लगता है।',
    'Name in Hindi (optional)': 'हिंदी में नाम (ज़रूरी नहीं)',
    'Remove this item': 'यह आइटम हटाएँ',
    'Remove {n} from the menu? Sales already saved keep it.': 'मेन्यू से {n} हटाएँ? पहले सेव हुई बिक्री में यह रहेगा।',
    'Updated {d}': 'अपडेट: {d}',
    'Demo menu': 'डेमो मेन्यू',
    'Sample dishes and photos. Turn off to start with a blank menu.': 'नमूने की डिशें और फोटो। खाली मेन्यू से शुरू करने के लिए बंद करें।',
    'Demo menu is on': 'डेमो मेन्यू चालू है',
    'Demo menu is off. Your menu is blank.': 'डेमो मेन्यू बंद है। आपका मेन्यू खाली है।',
    'Menu by Kitchen Crayons': 'किचन क्रेयॉन्स का मेन्यू',
    'Menu saved as PDF': 'मेन्यू PDF में सेव हुआ',
    'Could not make the menu PDF': 'मेन्यू PDF नहीं बन सका',
    'Export PDF: Menu by Kitchen Crayons': 'PDF निकालें: Menu by Kitchen Crayons',
    'Menu saved.': 'मेन्यू सेव हो गया।',
    'The PDF below always has the latest menu.': 'PDF में हमेशा ताज़ा मेन्यू रहता है।',
    'Your menu is empty. Add your first item.': 'आपका मेन्यू खाली है। पहला आइटम जोड़ें।',
    'Add your first item': 'पहला आइटम जोड़ें',
    'Change anything below: names, prices, photos, add or remove items. Everything saves as you type. Tap Done when finished.': 'नीचे सब कुछ बदलें: नाम, दाम, फोटो, आइटम जोड़ें या हटाएँ। जो लिखते हैं वह अपने आप सेव होता है। पूरा होने पर "हो गया" दबाएँ।',
    'Menu saved': 'मेन्यू सेव हुआ',
    'Remove the sample dishes? Items you added yourself stay. You can turn the demo menu back on any time.': 'नमूने की डिशें हटाएँ? आपके जोड़े हुए आइटम रहेंगे। डेमो मेन्यू कभी भी फिर चालू कर सकते हैं।',
    '{n} item is hidden from the menu. Tap Edit menu to show it.': 'मेन्यू से {n} आइटम छिपा है। दिखाने के लिए "मेन्यू बदलें" दबाएँ।',
    '{n} items are hidden from the menu. Tap Edit menu to show them.': 'मेन्यू से {n} आइटम छिपे हैं। दिखाने के लिए "मेन्यू बदलें" दबाएँ।',
    'Items sold × rate for that item, for each person.': 'हर व्यक्ति के लिए बिके आइटम × उस आइटम का रेट।',
    'Edit menu opens everything for changes; Done saves it. Export PDF makes "Menu by Kitchen Crayons", ready to send, always from the latest saved menu.': '"मेन्यू बदलें" से सब कुछ बदला जा सकता है; "हो गया" से सेव होता है। "PDF निकालें" से भेजने लायक "Menu by Kitchen Crayons" बनता है, हमेशा ताज़ा सेव किए मेन्यू से।',
  };

  /* Sample dish and raw-material names. Names people type themselves are shown as typed. */
  const NAMES = {
    'Pav Bhaji': 'पाव भाजी', 'Sandwich': 'सैंडविच', 'Vada Pav': 'वड़ा पाव', 'Masala Dosa': 'मसाला डोसा',
    'Paneer Roll': 'पनीर रोल', 'Cold Coffee': 'कोल्ड कॉफ़ी', 'Masala Chai': 'मसाला चाय', 'New item': 'नया आइटम',
    'Butter': 'मक्खन', 'Cheese': 'चीज़', 'Dosa batter': 'डोसा बैटर', 'Milk and coffee': 'दूध और कॉफ़ी', 'Oil': 'तेल',
    'Paneer': 'पनीर', 'Pav (packets)': 'पाव (पैकेट)', 'Pav and bread': 'पाव और ब्रेड', 'Vegetables': 'सब्ज़ियाँ',
    'Onion': 'प्याज़', 'Tomato': 'टमाटर', 'Pav': 'पाव', 'Bill total (check items)': 'बिल का कुल (आइटम जाँचें)',
  };
  const UNITS = { kg: 'किलो', g: 'ग्राम', L: 'लीटर', pkt: 'पैकेट', pcs: 'पीस', dozen: 'दर्जन' };
  const DOW = ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'];
  const MON = ['जन', 'फ़र', 'मार्च', 'अप्रै', 'मई', 'जून', 'जुला', 'अग', 'सित', 'अक्टू', 'नव', 'दिस'];


  /* Names the owner adds later (a new dish, a new raw material) are turned into Hindi script automatically:
     first from a list of common food words, then by sound (spelling to Devanagari). It is a good first try,
     not perfect, so each menu item also has an optional "Name in Hindi" box where the owner can fix it. */
  const WORDS = {
    pav: 'पाव', paav: 'पाव', bhaji: 'भाजी', vada: 'वड़ा', wada: 'वड़ा', dosa: 'डोसा', idli: 'इडली', sambar: 'सांभर', sambhar: 'सांभर', chutney: 'चटनी',
    paneer: 'पनीर', tikka: 'टिक्का', masala: 'मसाला', chai: 'चाय', tea: 'टी', coffee: 'कॉफ़ी', cold: 'कोल्ड', hot: 'हॉट', cheese: 'चीज़', butter: 'बटर',
    sandwich: 'सैंडविच', roll: 'रोल', wrap: 'रैप', burger: 'बर्गर', pizza: 'पिज़्ज़ा', pasta: 'पास्ता', noodles: 'नूडल्स', rice: 'राइस', fried: 'फ्राइड',
    biryani: 'बिरयानी', dal: 'दाल', roti: 'रोटी', naan: 'नान', paratha: 'पराठा', samosa: 'समोसा', kachori: 'कचौरी', poha: 'पोहा', upma: 'उपमा',
    uttapam: 'उत्तपम', thali: 'थाली', lassi: 'लस्सी', juice: 'जूस', shake: 'शेक', milk: 'दूध', sweet: 'मीठा', salt: 'नमक', sugar: 'चीनी', ice: 'आइस',
    cream: 'क्रीम', chocolate: 'चॉकलेट', brownie: 'ब्राउनी', cake: 'केक', cookie: 'कुकी', bread: 'ब्रेड', toast: 'टोस्ट', grilled: 'ग्रिल्ड',
    veg: 'वेज', egg: 'अंडा', chicken: 'चिकन', mutton: 'मटन', fish: 'फिश', manchurian: 'मंचूरियन', momos: 'मोमोज़', soup: 'सूप', salad: 'सलाद',
    fries: 'फ्राइज़', potato: 'आलू', aloo: 'आलू', gobi: 'गोभी', matar: 'मटर', palak: 'पालक', jeera: 'जीरा', special: 'स्पेशल', mini: 'मिनी',
    large: 'बड़ा', small: 'छोटा', medium: 'मीडियम', plain: 'सादा', spicy: 'मसालेदार', double: 'डबल', extra: 'एक्स्ट्रा', mix: 'मिक्स', mixed: 'मिक्स',
    chilli: 'मिर्च', chili: 'मिर्च', garlic: 'लहसुन', onion: 'प्याज़', tomato: 'टमाटर', lemon: 'नींबू', mango: 'आम', banana: 'केला',
    strawberry: 'स्ट्रॉबेरी', vanilla: 'वनीला', mint: 'पुदीना', cutting: 'कटिंग', bun: 'बन', maska: 'मस्का', misal: 'मिसळ', dabeli: 'दाबेली', sev: 'सेव',
    puri: 'पूरी', bhel: 'भेल', pani: 'पानी', ragda: 'रगड़ा', pattice: 'पैटीज़', patties: 'पैटीज़', frankie: 'फ्रैंकी', kulfi: 'कुल्फी', falooda: 'फालूदा',
    jalebi: 'जलेबी', gulab: 'गुलाब', jamun: 'जामुन', halwa: 'हलवा', ladoo: 'लड्डू', barfi: 'बर्फी', kheer: 'खीर', soda: 'सोडा', water: 'पानी',
    tikki: 'टिक्की', kofta: 'कोफ़्ता', curry: 'करी', gravy: 'ग्रेवी', sabzi: 'सब्ज़ी', sabji: 'सब्ज़ी', and: 'और', with: 'विद', of: 'का', the: 'द',
    oil: 'तेल', flour: 'आटा', atta: 'आटा', maida: 'मैदा', besan: 'बेसन', ghee: 'घी', curd: 'दही', dahi: 'दही', green: 'हरी', red: 'लाल', black: 'काली',
    white: 'सफ़ेद', fresh: 'फ्रेश', cheesy: 'चीज़ी', crispy: 'क्रिस्पी', paper: 'पेपर', box: 'बॉक्स', cup: 'कप', plate: 'प्लेट', spoon: 'चम्मच', bag: 'बैग',
    chole: 'छोले', bhature: 'भटूरे', rasmalai: 'रसमलाई', cappuccino: 'कैपुचीनो', latte: 'लैटे', espresso: 'एस्प्रेसो', hakka: 'हक्का', cola: 'कोला', sprite: 'स्प्राइट', pepsi: 'पेप्सी', pulao: 'पुलाव', khichdi: 'खिचड़ी', raita: 'रायता', papad: 'पापड़', pakora: 'पकोड़ा', pakoda: 'पकोड़ा', bhajiya: 'भजिया', dhokla: 'ढोकला', chaat: 'चाट', paratha: 'पराठा', kebab: 'कबाब', tandoori: 'तंदूरी', makhani: 'मखनी', butter: 'बटर', kadhai: 'कढ़ाई', hyderabadi: 'हैदराबादी', schezwan: 'शेज़वान',
    packet: 'पैकेट', packets: 'पैकेट', vegetables: 'सब्ज़ियाँ', vegetable: 'सब्ज़ी', new: 'नया', item: 'आइटम', combo: 'कॉम्बो', meal: 'मील', set: 'सेट',
  };
  const CONS = [['chh', 'छ'], ['ksh', 'क्ष'], ['kh', 'ख'], ['gh', 'घ'], ['ch', 'च'], ['jh', 'झ'], ['th', 'थ'], ['dh', 'ध'], ['ph', 'फ'], ['bh', 'भ'], ['sh', 'श'], ['ck', 'क'], ['ng', 'ंग'], ['qu', 'क्व'],
    ['b', 'ब'], ['c', 'क'], ['d', 'ड'], ['f', 'फ़'], ['g', 'ग'], ['h', 'ह'], ['j', 'ज'], ['k', 'क'], ['l', 'ल'], ['m', 'म'], ['n', 'न'], ['p', 'प'], ['q', 'क'], ['r', 'र'],
    ['s', 'स'], ['t', 'ट'], ['v', 'व'], ['w', 'व'], ['x', 'क्स'], ['y', 'य'], ['z', 'ज़']];
  const VOW = [['aa', 'ा', 'आ'], ['ee', 'ी', 'ई'], ['oo', 'ू', 'ऊ'], ['ai', 'ै', 'ऐ'], ['au', 'ौ', 'औ'], ['ou', 'ाउ', 'आउ'], ['ea', 'ी', 'ई'], ['oa', 'ो', 'ओ'],
    ['a', 'ा', 'अ'], ['e', 'े', 'ए'], ['i', 'ि', 'इ'], ['o', 'ो', 'ओ'], ['u', 'ु', 'उ']];
  function sound(w) {
    let i = 0, out = '', prevCons = false;
    const lw = w.toLowerCase().replace(/[^a-z]/g, '');
    const end = lw.length;
    while (i < end) {
      const rest = lw.slice(i);
      const v = VOW.find(([k]) => rest.startsWith(k));
      if (v && !(rest[0] === 'e' && i === end - 1 && end > 3 && prevCons)) {          // a silent final "e" (cake, mince) is dropped
        out += prevCons ? (i === end - 1 && v[0] === 'a' ? 'ा' : v[1]) : v[2]; i += v[0].length; prevCons = false; continue;
      }
      if (rest[0] === 'e' && i === end - 1 && end > 3 && prevCons) { i++; continue; }
      let c = CONS.find(([k]) => rest.startsWith(k));
      if (!c) { i++; continue; }
      if (c[0] === 'c' && /^c[eiy]/.test(rest)) c = ['c', 'स'];
      if (c[0] === 'g' && /^g[ei]/.test(rest) && end > 4 && false) c = ['g', 'ज'];
      let j = i + c[0].length;
      while (lw[j] === lw[i] && c[0].length === 1) j++;                                // doubled letters: one sound
      if (prevCons) out += '्';                                                         // two consonants in a row: join them
      out += c[1]; prevCons = true; i = j;
      if (c[1] === 'ंग') prevCons = false;
    }
    return out.replace(/न्([कखगघचछजझटठडढतथदधपफबभ])/g, 'ं$1').replace(/म्([पफबभ])/g, 'ं$1');
  }
  const auto = name => String(name || '').split(/(\s+|[()\-\/,&])/).map(t => {
    if (!t || /^[\s()\-\/,&]$/.test(t) || /[ऀ-ॿ]/.test(t) || /^\d/.test(t)) return t;
    const k = t.toLowerCase();
    return WORDS[k] || (k.endsWith('s') && WORDS[k.slice(0, -1)] ? WORDS[k.slice(0, -1)] : sound(t));
  }).join('');
  const NAMES_L = {}; Object.keys(NAMES).forEach(k => { NAMES_L[k.toLowerCase()] = NAMES[k]; });
  const hiName = n => {
    const k = String(n == null ? '' : n).trim().toLowerCase();
    if (NAMES_L[k]) return NAMES_L[k];
    try { const m = Store.d.menu.find(x => x.name.trim().toLowerCase() === k); if (m && m.nameHi) return m.nameHi; } catch (e) { /* store not ready yet */ }
    return auto(n);
  };

  function tx(en, v) {
    let s = en;
    if (lang === 'hi') { if (HI[en] != null) s = HI[en]; else missing.add(en); }
    return v ? s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)) : s;
  }

  function apply() {
    document.documentElement.lang = lang === 'hi' ? 'hi' : 'en';
    document.title = tx('Kitchen Crayons (demo)');
    const b = document.getElementById('lang');
    if (b) {
      b.setAttribute('aria-label', lang === 'hi' ? 'Switch to English' : 'हिंदी में देखें');
      b.querySelectorAll('[data-l]').forEach(s => s.classList.toggle('on', s.dataset.l === lang));
    }
  }
  function set(l) {
    lang = l === 'hi' ? 'hi' : 'en';
    localStorage.setItem(KEY, lang);
    apply();
    if (typeof route === 'function') route(true);
  }
  document.addEventListener('DOMContentLoaded', () => {
    apply();
    const b = document.getElementById('lang');
    if (b) b.onclick = () => set(lang === 'hi' ? 'en' : 'hi');
  });

  return {
    get lang() { return lang; },
    set, tx, missing,
    name: n => (lang === 'hi' ? hiName(n) : n),
    auto,
    unit: u => (lang === 'hi' && UNITS[u]) || u,
    DOW, MON,
  };
})();
const tx = I18N.tx;
const txp = (n, one, many, v) => tx(n === 1 ? one : many, { n, ...(v || {}) });
const txn = I18N.name;
const txu = I18N.unit;
