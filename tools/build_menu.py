"""Builds the real Kitchen Crayons menu (js/realmenu.js and api/_menu.json) from the owner's menu card photos and PDF.
Run from the project folder:  python tools/build_menu.py
Prices are in rupees. A card with two price columns becomes two items (e.g. "X" and "X (with cheese)")."""
import json, re, os

CATS = {}   # id -> [label, photo]
ROWS = []   # [cat, name, price]
def cat(i, label, pic): CATS[i] = [label, pic]
def add(c, name, price): ROWS.append([c, name.strip(), price])
def two(c, name, a, b, lab=' (with cheese)', first=''):
    if a: add(c, name + first, a)
    if b: add(c, name + lab, b)
def sl(c, name, s, l):
    if s: add(c, name + ' (Small)', s)
    if l: add(c, name + ' (Large)', l)

# ---------- from the menu card photos ----------
cat('wraps', 'Tortilla Wraps', 'paneer-roll')
for n, a, b in [('Masala Tortilla', 100, 120), ('Mix Veggie Tortilla', 120, 140), ('Spinach Corn Tortilla', 140, 160), ('Barbed Paneer Tortilla', 160, 180), ('Corn & Peas Tortilla', 160, 180)]: two('wraps', n, a, b)

cat('main', 'Indian Main Course', 'cat-plate')
for n, s, l in [('Plain Dal (Rai / Jeera / Lasun)', 110, 140), ('Dal Fry / Dal Tadka', 130, 170), ('Chhole Masala', 130, 170), ('Aloo Jeera', 0, 140), ('Ratlami Sev Tamatar', 0, 150), ('Dhabewala Aloo Matar', 0, 160), ('Veg Kolhapuri', 180, 220), ('Veg. Korma (white gravy)', 0, 220), ('Rajma Masala', 180, 240), ('Matar Paneer', 180, 240), ('Kadhai Paneer', 180, 240), ('Paneer Tikka Masala', 180, 240), ('Paneer Butter Masala', 180, 240), ('Palak Paneer', 200, 260), ('Spicy Malai Kofta', 0, 260), ('Paneer Kofta', 0, 280), ('Methi Malai Matar (white gravy)', 0, 280), ('Kaju Masala', 0, 280), ('Kaju Paneer Masala', 0, 280), ('Kaju Paneer Butter Masala', 0, 280), ('Paneer Bhurji', 220, 280)]: sl('main', n, s, l)
for n, p in [('Ghee Fulka Roti (2 pcs)', 30), ('Puri Plate (5 pcs)', 40), ('Ghee Paratha (2 pcs)', 50), ('Bhature Plate (2 pcs)', 60)]: add('main', n, p)

cat('chaat', 'Indian Snacks and Chaats', 'vada-pav')
for n, a, b in [('Vada / Samosa Pav', 30, 50), ('Grilled Vada / Samosa Pav', 40, 60), ('Sev Puri', 75, 95), ('Geela Bhel', 80, 100), ('Sukha Bhel', 80, 100), ('Samosa Bhel', 100, 120)]: two('chaat', n, a, b)
for n, p in [('Batata Vada Plate', 50), ('Samosa Plate', 50), ('Dahi Papdi Chat', 90), ('Samosa Chat', 90), ('Ragda Patties', 90), ('Chhole Samosa', 90), ('Aloo Tikki Chhole', 90), ('MP Style Bread Pakora (1 pc)', 60), ('Bread Pakora (2 pcs)', 70), ('Paneer Masala Bread Pakora', 100), ('Cheesy Bread Pakora (2 pcs)', 120), ('Mirchi Pakore', 70), ('Batata Bhajji', 70), ('Kanda Bhajji', 70), ('Moong Dal Bhajji', 90), ('Corn Bhajji', 100), ('Paneer Pakore', 150)]: add('chaat', n, p)

cat('mini', 'Mini Meals', 'pav-bhaji')
for n, a, b in [('Pav Bhaji', 140, 170), ('Paneer Pav Bhaji', 170, 200), ('Angaara Pav Bhaji', 170, 200)]: two('mini', n, a, b)
for n, p in [('Puri Bhaji', 120), ('Chhole Bhature (small)', 160), ('Chhole Bhature (big)', 200)]: add('mini', n, p)

cat('rice', 'Indian Rice Preparations', 'cat-plate')
for n, p in [('Steamed Rice', 110), ('Jeera Rice', 130), ('Tawa Pulao', 170), ('Veg. Pulao', 180), ('Veg. Biryani', 180), ('Ghee Onion Rice', 180), ('Matar Paneer Pulao', 200), ('Paneer Tawa Pulao', 200), ('Chhole Biryani', 200), ('Rajma Chawal', 200)]: add('rice', n, p)

cat('pasta', 'Pasta Delight', 'cat-pasta')
for n, p in [('Regular Pasta (White / Pink / Red)', 180), ('Mix Veg Pasta (White / Pink / Red)', 210), ('Exotic Pasta (White / Pink / Red)', 240), ('Mac n Cheese (Macaroni)', 250), ('Makhani Macaroni', 250), ('Sweet & Sour Red Pasta', 260), ('Mix Veg Lasagne', 250), ('Exotic Lasagne', 280), ('Indian Twist Lasagne', 280), ('Spinach & Basil Pesto Pasta', 280), ('Spicy Sesame Pasta', 280), ('KC Special Coconut Pasta', 360), ('Cheese Garlic Bread', 150), ('Bruschetta', 180), ('Cheese Dip', 40), ('Barbecue Dip', 40), ('Mustard Dip', 40)]: add('pasta', n, p)

cat('franky', 'Franky Rolls', 'paneer-roll')
for n, a, b in [('Masala Roll', 80, 100), ('Schezwan Roll', 90, 110), ('Corn & Peas Roll', 120, 140), ('Chinese Roll', 120, 150), ('Paneer Roll', 120, 140), ('Paneer Chilli Roll', 130, 150), ('Paneer Tikka Roll', 130, 150), ('Exotic Roll', 150, 170), ('Veggie Delight Roll', 150, 170), ('Veg Kebab Roll', 170, 190)]: two('franky', n, a, b)

cat('sides', 'Sides, Snacks and Desserts', 'vada-pav')
for n, p in [('Cheese Chilli Samosa (1 pc.)', 45), ('Pizza Samosa (1 pc.)', 50), ('Veg. Cutlet (2 pcs.)', 90), ('Corn Cheese Balls (6 pcs.)', 100), ('Pizza Puffs (2 pcs.)', 100), ('Paneer Potato Shots (6 pcs.)', 120), ('Veg. Nuggets (4 pcs.)', 120), ('Cheese Garlic Bread (6 pcs.)', 150), ('Bruschetta (6 pcs.)', 180), ('French Fries', 100), ('Cheesy French Fries', 130), ('Fiery Fries', 130), ('Gulab Jamun (2 pcs.)', 40), ('Ras Gulla (2 pcs.)', 40), ('Rabdi', 100)]: add('sides', n, p)

cat('dry', 'Dry Snacks (pre-orders, per kg)', 'vada-pav')
for n, p in [('Dry Kachori (per kg)', 320), ('Kothambir Vadi (per kg)', 360), ('Mathri (per kg)', 380), ('Saloni (per kg)', 420), ('Poha Chivda (per kg)', 440), ('Besan Laddu / Barfi (per kg)', 680), ('Rabdi (per kg)', 920), ('Dry Fruit Rabdi (per kg)', 1200)]: add('dry', n, p)

cat('oriental', 'Oriental Flavours', 'cat-maggi')
for n, p in [('Sweet Corn Soup', 120), ('Hot n Sour Soup', 120), ('Lemon Coriander Soup', 120), ('Manchow Soup', 120), ('Tomato n Black Pepper Soup', 120), ('Manchurian Dry / Gravy (6 pcs.)', 150), ('Chilli Paneer Dry / Gravy', 180), ('Paneer Crispy', 180), ('Veg. Hakka Noodles', 160), ('Schezwan Noodles', 180), ('Chilli Garlic Noodles', 180), ('Burnt Garlic Noodles', 180), ('Sesame & Black Pepper Noodles', 220), ('Mix Veg Tofu Noodles', 240), ('Veg. Fried Rice', 180), ('Schezwan Fried Rice', 180), ('Burnt Garlic Rice', 200), ('Pot Rice', 200), ('Oriental Tofu Delight', 240)]: add('oriental', n, p)

cat('bread', 'Sandwiches (Between the Breads)', 'sandwich')
for n, a, b in [('Veg. Sandwich', 50, 70), ('Veg. Toast', 60, 80), ('Masala Toast', 70, 90), ('Garlic Cheese Toast', 0, 80), ('Chocolate Toast', 70, 90), ('Jam Toast', 70, 90), ('Cheese Chilli Toast', 0, 95), ('Paneer Masala Toast', 90, 110), ('Barbed Paneer Toast', 0, 110), ('Samosa Toast', 90, 110), ('Paneer Cheese Chilli Toast', 0, 110), ('Dragon Paneer Toast', 0, 110), ('Corn Spinach Mini Grill', 115, 135), ('Italian Open Sandwich', 0, 160), ('Indian Open Sandwich', 0, 160), ('Veg. Grilled', 120, 150), ('Masala Grilled', 120, 150), ('Cheese Chilli Grilled', 0, 160), ('Samosa Cheese Chilli Grilled', 0, 180), ('Crayons Exotic Grilled', 0, 180), ('Paneer Masala Grilled', 160, 190), ('Barbed Paneer Grilled', 180, 210), ("Rock n' Roll in Hell's Fire", 0, 210), ('Club Sandwich', 180, 210), ('Coleslaw Grilled', 180, 210)]: two('bread', n, a, b)

# ---------- from the PDF booklet (pages 2, 5, 6, 7, 9, 12, 13, 14) ----------
cat('snacks', 'Snacks', 'cat-maggi')
for n, p in [('Bun Maska (with a cup of chai)', 140), ('Peri Peri Fries', 200), ('Pizza Puri Shots', 200), ('Garlic Bread with Cheese', 200), ('Cheese Chilli Toastie', 220), ('Chilli Garlic Balls', 220), ('Bruschetta Balls', 240), ('Bruschetta with Cheese', 240), ('Honey Chilli Potato', 240), ('Paneer Pakoda', 240), ('Cheese Pakoda', 280), ('Nachos with Beans and Dips', 280)]: add('snacks', n, p)
cat('maggi', 'Maggi', 'cat-maggi')
for n, p in [('Plain Maggi', 100), ('Mix Veg Maggi', 130), ('Chilli Garlic Maggi', 160), ('Fun with Fungi', 180), ('Peri Peri Paneer Maggi', 200)]: add('maggi', n, p)
cat('burgers', 'Burgers', 'cat-burger')
for n, p in [('Aloo Tikki Burger', 90), ('Schezwan Aloo Tikki Burger', 110), ('Indo-Chinese Burger', 140), ('Farm Field Burger', 140), ('Desi Masala Burger', 140), ('Creamy Potato Burger', 150), ('Spinach Corn Burger', 160), ('Smoky Potato Burger', 180), ('Malai Paneer Burger', 220), ('Fiery Dragon Burger', 220), ('French Kiss Burger', 240), ('American Cheese Chilli Burger', 240), ('The Ghostrider Burger', 260), ('Peri Peri Paneer Burger', 260), ('Smoky Cottage Burger', 280), ('Thecha Paneer Burger', 300), ('BJ on the Go (premium burger)', 340), ('Mouth Wide Shut (premium burger)', 360), ('Lick the Mess (premium burger)', 380), ('Overload (premium burger)', 400)]: add('burgers', n, p)
cat('meals', 'Filling Meals', 'cat-bowl')
for n, p in [('Bowl of Chilli Paneer', 220), ('Bowl of Chilli Paneer with Burnt Garlic Rice', 300), ('Bowl of Chilli Paneer with Veg Fried Rice', 300), ('Bowl of Green Thai Curry', 280), ('Bowl of Green Thai Curry with Steamed Rice', 340), ('Bowl of Soupy Oriental Gravy', 280), ('Bowl of Soupy Oriental Gravy with Steamed Rice', 340), ('Bowl of Creamy Mushrooms', 340), ('Bowl of Creamy Mushrooms with Herb Rice', 400), ('Continental Rice with Chilli Garlic Gravy', 340), ('Grilled Paneer and Mashed Potato with Steamed Rice', 400)]: add('meals', n, p)
cat('pastas', 'Pastas', 'cat-pasta')
for n, p in [('Pasta Alfredo', 260), ('Pasta Parmarosa', 280), ('Pasta Arrabiatta', 280), ('Mushroom Stroganoff Pasta', 320), ('Creamy Pesto Pasta', 340), ('Coastal Pasta', 360), ('Aglio-E-Olio', 320), ('Spaghetti Alfredo', 320), ('Spicy Creamy Spaghetti', 340), ('Green Gold', 420), ('Earthy Bliss', 420), ('Blue Sapphire', 420)]: add('pastas', n, p)
cat('bowls', 'Healthy Bowls and Salads', 'cat-bowl')
for n, p in [('Refreshing Cucumber Salad', 220), ('Loaded Hummus Salad Bowl', 260), ('Sweet n Sour Sprouts', 280), ('Sauteed Vegetables', 320), ('Peri Peri Paneer Bowl', 340), ('Veggies and Hummus', 360), ('Rice and Creamy Veggies', 400), ('Super Food Bowl', 420)]: add('bowls', n, p)
cat('tea', 'Hot Teas and Chocolate', 'cat-tea')
for n, a, b in [('Green Tea', 100, 180), ('Chamomile Green Tea', 120, 200), ('Earl Grey Tea', 120, 200), ('African Rooibos Tea', 120, 200), ('Oolong Tea', 120, 200), ('Chamomile Oolong Tea', 120, 200), ('Rose Oolong Tea', 120, 200)]:
    add('tea', n + ' (Cup)', a); add('tea', n + ' (Kettle)', b)
for n, p in [('Blooming Magic Tea (Kettle)', 240), ('Butterfly Blue Pea Tea (Kettle)', 240), ('Masala Tea (Kettle)', 240), ('Masala Ginger Tea', 70), ('Lemon Tea', 100), ('Classic Hot Chocolate', 220), ('Hot White Chocolate', 240)]: add('tea', n, p)
cat('hotcoffee', 'Hot Coffees', 'cat-latte')
for n, p in [('Espresso', 120), ('Doppio', 160), ('Americano', 160), ('Just Coffee', 160), ('Cortado', 190), ('Cafe Latte', 200), ('Cappuccino', 200), ('Cafe Mocha', 220), ('Hazelnut Latte', 240)]: add('hotcoffee', n, p)
cat('cold', 'Iced Coffees', 'cat-latte')
for n, p in [('Iced Americano', 180), ('Just Cold Coffee', 200), ('Affogato', 220), ('The Sunset', 220), ('Iced Coconut Long Black', 240), ('Iced Cafe Latte', 240), ('Iced Cappuccino', 240), ('Iced Cafe Mocha', 260), ('Vietnamese Coffee', 260), ('Biscoff Cafe Latte', 280), ('Spanish Coffee', 280), ('Iced Hazelnut Latte', 280), ('Iced Salted Caramel Latte', 280), ('Strawberry Cafe Latte', 300), ('Espresso Mocha Crunch', 320), ('Peanut Butter Latte', 320)]: add('cold', n, p)
cat('coolers', 'Coolers and Shakes', 'cold-coffee')
for n, p in [('Nimbu Nirvana', 100), ('Nimbu Fizz', 120), ('Iced Lemon Tea', 140), ('Iced Peach Tea', 140), ('Mint Mojito', 160), ('Blue Lagoon', 160), ('Oreo Milkshake', 200), ('Rooh Afza Shake', 200), ('Chocolate Milkshake', 200), ('Strawberry Milkshake', 220), ('Nutella Milkshake', 240), ('Lotus Biscoff Shake', 260)]: add('coolers', n, p)
cat('matcha', 'Matcha, Ube and Turmeric', 'cat-latte')
for n, p in [('Hot Matcha Honey & Lemon', 180), ('Hot Matcha Latte', 200), ('Hot Vanilla Matcha Latte', 220), ('Iced Matcha Honey & Lemon', 220), ('Iced Vanilla Matcha Latte', 280), ('Iced Butterscotch Matcha Latte', 280), ('Iced Strawberry Matcha Latte', 300), ('Hot Ube Vanilla Latte', 240), ('Iced Ube Honey & Lemon', 240), ('Iced Vanilla Ube Latte', 320), ('Iced Butterscotch Ube Latte', 320), ('Iced Strawberry Ube Latte', 320), ('Iced Ube Mont Blanc', 360), ('Ube Affogato', 360), ('Hot Turmeric Latte', 180), ('Iced Turmeric Latte', 200), ('Iced Turmeric Vanilla Latte', 220)]: add('matcha', n, p)

# ---------- remove repeats (the first one seen is kept; the menu card photos come first) ----------
ALIAS = {'garlicbreadwithcheese': 'cheesegarlicbread', 'paneerpakoda': 'paneerpakore', 'cafelatte': 'cafelatte', 'cheesechillitoastie': 'cheesechillitoast'}
norm = lambda s: ALIAS.get(re.sub(r'[^a-z0-9]', '', s.lower()), re.sub(r'[^a-z0-9]', '', s.lower()))
seen, out, removed = {}, [], []
for c, n, p in ROWS:
    k = norm(re.sub(r'\(.*?\)', '', n)) if c in ('snacks',) else norm(n)
    if k in seen:
        removed.append((n, p, seen[k])); continue
    seen[k] = (n, p); out.append([c, n, p])

items = []
for i, (c, n, p) in enumerate(out, 1):
    items.append({'id': 'k%03d' % i, 'name': n, 'price': p, 'cat': c, 'pic': 'assets/photos/%s.webp' % CATS[c][1]})
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.dirname(here)
cats = [{'id': k, 'label': v[0]} for k, v in CATS.items()]
js = '/* The real Kitchen Crayons menu: written by tools/build_menu.py from the menu card photos and the PDF booklet. Do not edit by hand. */\nconst REAL_MENU = {\n  cats: ' + json.dumps(cats, ensure_ascii=False) + ',\n  items: [\n' + ',\n'.join('    ' + json.dumps([x['id'], x['name'], x['price'], x['cat'], x['pic'].split('/')[-1][:-5]], ensure_ascii=False) for x in items) + '\n  ]\n};\n'
open(os.path.join(root, 'js', 'realmenu.js'), 'w', encoding='utf-8', newline='\n').write(js)
os.makedirs(os.path.join(root, 'api'), exist_ok=True)
open(os.path.join(root, 'api', '_menu.json'), 'w', encoding='utf-8', newline='\n').write(json.dumps({'cats': cats, 'items': items}, ensure_ascii=False))
print(len(items), 'items;', len(removed), 'repeats removed')
for r in removed: print('  removed', r)

# NOTE: the Swamy outlet's own 18-item menu (swamy in js/realmenu.js and api/_menu.json) was added by hand from its menu card photos.
# SWAMY: re-run tools/swamy_menu.py after this script if you rebuild.
