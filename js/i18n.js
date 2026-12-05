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
    'Kitchen & Outlet Control (demo)': 'किचन और आउटलेट कंट्रोल (डेमो)',
    'Kitchen & Outlet Control': 'किचन और आउटलेट कंट्रोल',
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

  function tx(en, v) {
    let s = en;
    if (lang === 'hi') { if (HI[en] != null) s = HI[en]; else missing.add(en); }
    return v ? s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)) : s;
  }

  function apply() {
    document.documentElement.lang = lang === 'hi' ? 'hi' : 'en';
    document.title = tx('Kitchen & Outlet Control (demo)');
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
    if (typeof route === 'function') route();
  }
  document.addEventListener('DOMContentLoaded', () => {
    apply();
    const b = document.getElementById('lang');
    if (b) b.onclick = () => set(lang === 'hi' ? 'en' : 'hi');
  });

  return {
    get lang() { return lang; },
    set, tx, missing,
    name: n => (lang === 'hi' && NAMES[n]) || n,
    unit: u => (lang === 'hi' && UNITS[u]) || u,
    DOW, MON,
  };
})();
const tx = I18N.tx;
const txp = (n, one, many, v) => tx(n === 1 ? one : many, { n, ...(v || {}) });
const txn = I18N.name;
const txu = I18N.unit;
