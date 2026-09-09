# Perfumora — Real E-commerce Website

Ye aapke `Filza_Store.zip` ke design se banaya gaya **fully functional** perfume
store hai:

- ✅ Real **Sign Up / Login / Logout** — Supabase Auth ke zariye (passwords securely hash hote hain)
- ✅ Real **product catalog (24 perfumes), cart, checkout** — products database se live aate hain
- ✅ Real **order history** har user ke apne account mein (database mein, Row Level Security ke saath — koi doosre ka order nahi dekh sakta)
- ✅ **JazzCash** aur **Easypaisa** se real online payment (Hosted Checkout redirect + server-side secure hash verification)
- ✅ **Discount / coupon codes** — cart page par apply karein, checkout tak carry hota hai, aur **price hamesha server par dobara calculate hoti hai** (koi bhi browser se fake discount ya fake price nahi bhej sakta)
- ✅ **Admin Panel** (`admin.html`) — products add/edit/delete/hide, discount codes banana, aur saare orders dekhna

---

## 1. Project structure

```
perfumora/
  public/          <- ye poori website hai (HTML/CSS/JS) — static hosting
  api/              <- serverless backend functions (payment + secure order creation)
  supabase/schema.sql  <- database schema (products/orders tables)
  package.json
  vercel.json
  .env.example
```

## 2. Supabase setup (Database + Login/Signup) — 5 minutes

1. https://supabase.com par free account banayein aur **New Project** banayein.
2. Project ke andar **SQL Editor** kholein, `supabase/schema.sql` file ka pura content paste karein aur **Run** karein. Isse `orders` aur `order_items` tables ban jayengi (with security rules).
3. **Project Settings → API** mein jayein aur ye 2 cheezein copy karein:
   - `Project URL`
   - `anon public` key
4. `public/js/config.js` file kholein aur inhein yahan paste karein:
   ```js
   SUPABASE_URL: "https://xxxx.supabase.co",
   SUPABASE_ANON_KEY: "eyJhbGciOi....",
   ```
5. Usi API page se **`service_role`** key bhi copy karein (⚠️ ye secret hai, kabhi bhi `public/` folder mein na daalein) — ye Vercel environment variable mein jayegi (Step 4).
6. (Optional but recommended) **Authentication → Providers → Email** mein "Confirm email" ko off kar dein testing ke liye, warna naya user signup ke baad email confirm kiye bina login nahi ho payega.

## 2.1 Apne aap ko Admin banayein (Admin Panel access ke liye)

**Admin Dashboard yahan hai:** apni site kholein aur `/admin.html` par jayein (jaise `http://localhost:3000/admin.html` ya `https://your-site.vercel.app/admin.html`). Ye link **footer** mein bhi hamesha "Admin Dashboard" ke naam se milega, aur agar aap admin ho to header (top bar) mein bhi "Admin" link dikhega.

1. Pehle website par jaa kar khud ek account **Sign Up** karein.
2. Supabase Dashboard → **Table Editor → profiles** table kholein.
3. Apni row dhundein (email se match karein — `auth.users` table mein email dikhega, wahi `id` yahan use hoga) aur `is_admin` column ko `true` kar dein, phir Save.
4. Ab website par login karke `admin.html` par jayein — Products, Discount Codes, aur Orders manage kar sakte hain, aur upar stat cards mein total products/orders/revenue dikhega.

Naye products add karne ke liye image ka URL/path chahiye hoga — ya to `public/images/` folder mein khud koi image daal kar us ka path likhein (jaise `images/mera-perfume.jpg`), ya kisi bhi online image ka poora URL (https://...) paste kar dein.

Home page par jo banner dikhta hai ("Use code WELCOME10") wo tab hi kaam karega jab aap Admin Panel → Discount Codes mein `WELCOME10` naam ka code khud bana dein.

## 2.2 Login/Signup kaam nahi kar raha? — Yahan check karein

Agar Sign Up ya Login button dabane par kuch nahi ho raha ya error aa raha hai, ye cheezein order mein check karein:

1. **Sabse common wajah:** `public/js/config.js` mein abhi bhi placeholder values hain (`YOUR-PROJECT-REF`, `YOUR-SUPABASE-ANON-PUBLIC-KEY`). Jab tak asli Supabase URL/key na daalein, site khud ek warning banner top par dikha degi — usko follow karein.
2. Supabase Dashboard → **Authentication → Providers → Email** mein dekhein ke "Confirm email" **ON** to nahi hai. Agar ON hai, to Sign Up karne ke baad user ko email confirm kiye bina Login nahi karne dega (error: "Email not confirmed"). Testing ke liye isse **OFF** kar dein.
3. Password kam se kam **6 characters** ka hona chahiye — Supabase ka default rule hai.
4. Browser console (F12 → Console tab) kholein aur dekhein koi red error to nahi — agar `Failed to fetch` jaisa error ho to internet/Supabase URL galat ho sakta hai.
5. Agar `supabase/schema.sql` (v2 wala, jisme `profiles` table hai) run nahi kiya to signup theek se ho jayega lekin admin panel/orders access nahi karega — schema zaroor run karein.

## 3. JazzCash setup

1. JazzCash Merchant account ke liye apply karein: https://www.jazzcash.com.pk/business/ (ya apne JazzCash business relationship manager se contact karein).
2. Approval ke baad aapko milega: **Merchant ID**, **Password**, aur **Integrity Salt (Hash Key)**, plus Sandbox testing credentials.
3. Ye values Vercel environment variables mein daalni hain (Step 5 dekhein): `JAZZCASH_MERCHANT_ID`, `JAZZCASH_PASSWORD`, `JAZZCASH_HASH_KEY`.
4. Pehle `JAZZCASH_MODE=sandbox` rakh kar test karein, phir approval ke baad `live` kar dein.

## 4. Easypaisa setup

Easypaisa ka exact API JazzCash jitna publicly standard nahi hai — aapko apne
Easypaisa/Telenor Microfinance Bank merchant relationship manager se
**"Easypaisa Merchant Integration Guide"** PDF milegi jisme exact field names
aur hash formula diya hota hai.

`api/easypaisa-initiate.js` aur `api/easypaisa-callback.js` files mein
`CONFIRM WITH EASYPAISA DOCS` likha hua hai un jagahon par jahan aapko apni
official guide se exact field names match karni hongi (structure/logic sahi
hai, sirf field names confirm karni hain). Jab tak ye na ho, JazzCash wala
option use karte rahein — wo fully ready hai.

## 5. Deploy to Vercel (aapne khud host karna hai)

1. Is `perfumora/` folder ko GitHub repo mein push karein.
2. https://vercel.com par login karein → **Add New Project** → apna repo select karein.
3. Deploy karne se pehle **Environment Variables** add karein (Project Settings → Environment Variables):
   ```
   SUPABASE_URL=...
   SUPABASE_SERVICE_ROLE_KEY=...
   PUBLIC_SITE_URL=https://your-project.vercel.app
   JAZZCASH_MERCHANT_ID=...
   JAZZCASH_PASSWORD=...
   JAZZCASH_HASH_KEY=...
   JAZZCASH_MODE=sandbox
   EASYPAISA_STORE_ID=...
   EASYPAISA_HASH_KEY=...
   EASYPAISA_MODE=sandbox
   ```
4. Deploy dabayein. Vercel khud `vercel.json` padh kar `/public` ko site aur `/api` ko backend functions bana dega.
5. Deploy hone ke baad, `PUBLIC_SITE_URL` ko apne asli Vercel URL se update karein aur redeploy karein (JazzCash/Easypaisa isi URL par wapis redirect karte hain).

### Netlify use karna hai?
Netlify bhi chalega — bas `api/*.js` files ko Netlify Functions ke format
(`exports.handler = async (event) => {...}`) mein thoda convert karna hoga
(logic same rahega, sirf request/response ka shape badalta hai), aur
`vercel.json` ki jagah `netlify.toml` banana hoga jo `public/` ko publish
directory banaye. Agar chahein to bata dein, main Netlify version bhi bana
deta hoon.

## 6. Local testing

Static frontend kisi bhi simple server se dekh sakte hain, e.g.:
```
npx serve public
```
Lekin **payment aur login/signup sirf tab kaam karenge jab Supabase configure
ho** (Step 2) — kyunki wo real backend calls hain.

## 7. Important notes

- Cart abhi browser (`localStorage`) mein rehta hai jab tak checkout na ho — checkout par order database mein real save hota hai.
- Order sirf server-side (`service_role` key se) banta hai — koi bhi browser se fake "paid" order nahi bana sakta.
- JazzCash/Easypaisa se aane wale callback ka **secure hash hamesha server par verify hota hai** — isliye koi bhi payment result ko forge nahi kar sakta.
- Products ab `public/js/products.js` mein sirf **fallback** ke tor par hain (agar Supabase configure na ho to bhi site chal sake) — asal products database ki `products` table se live load hote hain, aur Admin Panel se turant update ho jate hain.
- Discount code checkout par jo bhi total dikhta hai wo sirf preview hai — **real total hamesha server (`/api/jazzcash-initiate` ya `/api/easypaisa-initiate`) khud database se calculate karta hai**, is liye koi bhi price/discount manipulate nahi kar sakta.
- Customer ko discount code batana ho to bas Admin Panel se code bana kar unhe bata dein (jaise `EID20` = 20% off) — wo cart page par "Discount code" box mein daal kar Apply karenge.
