// ============================================================
// Perfumora — Product Catalog
// Products are loaded live from the Supabase `products` table so
// that changes made in the Admin Panel (admin.html) show up on the
// storefront immediately. A fallback list is used only if Supabase
// isn't configured yet, so the site still previews correctly.
// ============================================================

const FALLBACK_PRODUCTS = [
  { id: "noir-secret", name: "Noir Secret", category: "Woody", price: 6900, oldPrice: 8500, image: "images/noir-secret.jpg", description: "A deep, mysterious blend of dark amber, oud and black pepper. Long-lasting and bold — made for the evening." },
  { id: "ocean-bloom", name: "Ocean Bloom", category: "Fresh", price: 5900, oldPrice: null, image: "images/ocean-bloom.jpeg", description: "Crisp sea-salt and white florals with a hint of citrus. Light, clean and perfect for daily wear." },
  { id: "mystery-mist", name: "Mystery Mist", category: "Oriental", price: 7200, oldPrice: 8900, image: "images/mystery-mist.jpg", description: "Smoky incense wrapped in soft vanilla and musk — an oriental fragrance that lingers beautifully." },
  { id: "universal-scent", name: "Universal Scent", category: "Unisex", price: 6500, oldPrice: null, image: "images/universal-scent.webp", description: "A balanced unisex signature scent — sandalwood, bergamot and a touch of sweetness." },
  { id: "jasmin-noir", name: "Jasmin Noir", category: "Floral", price: 6200, oldPrice: 7500, image: "images/jasmin-noir.png", description: "Rich jasmine petals layered over dark musk. Elegant, feminine and unforgettable." },
  { id: "daisy-black", name: "Daisy Black", category: "Floral", price: 5800, oldPrice: null, image: "images/daisy-black.png", description: "A playful floral bouquet with a bold black-bottle attitude. Sweet, fun and long wearing." },
  { id: "black-elegance", name: "Black Elegance", category: "Woody", price: 8200, oldPrice: 9500, image: "images/black-elegance.png", description: "Our signature luxury blend — leather, cedarwood and a whisper of spice for a powerful presence." },
  { id: "rose-luxe", name: "Rose Luxe", category: "Floral", price: 6700, oldPrice: null, image: "images/rose-luxe.png", description: "Bulgarian rose at its finest, softened with warm amber and a delicate powdery finish." },
  { id: "vintage-reserve", name: "Vintage Reserve", category: "Classic", price: 5400, oldPrice: 6200, image: "images/vintage-fogg.webp", description: "A nostalgic classic fragrance — warm spices and soft woods reminiscent of timeless elegance." },
  { id: "amber-love", name: "Amber Love", category: "Oriental", price: 7500, oldPrice: null, image: "images/amber-love.jpg", description: "Golden amber and warm vanilla wrapped together for a cozy, romantic evening scent." },
  { id: "citrus-splash", name: "Citrus Splash", category: "Fresh", price: 4900, oldPrice: 5900, image: "images/water-splash.jpg", description: "Zesty grapefruit and lemon peel over a clean musk base. Perfect for hot summer days." },
  { id: "velvet-orchid", name: "Velvet Orchid", category: "Floral", price: 7900, oldPrice: 8900, image: "images/pexels-1.jpg", description: "Exotic orchid petals with a creamy sandalwood drydown — soft, luxurious and feminine." },
  { id: "golden-hour", name: "Golden Hour", category: "Oriental", price: 8600, oldPrice: null, image: "images/pexels-2.jpg", description: "Warm honey, saffron and amber captured in one bottle — inspired by sunset in the desert." },
  { id: "midnight-rain", name: "Midnight Rain", category: "Woody", price: 7300, oldPrice: 8200, image: "images/pexels-3.jpg", description: "Cool rain-soaked woods with a hint of dark spice — mysterious and grounding." },
  { id: "crystal-aura", name: "Crystal Aura", category: "Fresh", price: 5200, oldPrice: null, image: "images/pexels-4.jpg", description: "Sparkling aquatic notes with white musk — clean, sheer, and effortlessly modern." },
  { id: "desert-rose", name: "Desert Rose", category: "Floral", price: 6100, oldPrice: 7000, image: "images/pexels-5.jpg", description: "Rose petals dried under desert sun, blended with warm spice and soft leather." },
  { id: "starlight-noir", name: "Starlight Noir", category: "Oriental", price: 9200, oldPrice: null, image: "images/pexels-6.jpg", description: "A statement fragrance — dark vanilla, oud, and a shimmer of citrus at the top." },
  { id: "emerald-forest", name: "Emerald Forest", category: "Woody", price: 6800, oldPrice: 7600, image: "images/pexels-7.jpg", description: "Green fig leaves and cedarwood transport you straight into a quiet forest." },
  { id: "sunlit-amber", name: "Sunlit Amber", category: "Oriental", price: 7100, oldPrice: null, image: "images/stock-4.jpeg", description: "A radiant blend of amber resin and citrus blossom — warm yet uplifting." },
  { id: "pure-elegance", name: "Pure Elegance", category: "Classic", price: 5600, oldPrice: 6400, image: "images/stock-5.jpeg", description: "A timeless powdery floral with soft musk — simple, elegant, unforgettable." },
  { id: "royal-oud", name: "Royal Oud", category: "Woody", price: 9800, oldPrice: 11500, image: "images/warm-colors-1.png", description: "Rich Cambodian oud paired with rose and saffron — our most luxurious fragrance." },
  { id: "sweet-vanilla", name: "Sweet Vanilla Dreams", category: "Oriental", price: 5300, oldPrice: null, image: "images/warm-colors-2.png", description: "Comforting vanilla bean with a touch of caramel and warm musk." },
  { id: "blush-petals", name: "Blush Petals", category: "Floral", price: 5700, oldPrice: 6500, image: "images/warm-colors-3.png", description: "Delicate peony and cherry blossom for a soft, romantic everyday scent." }
];

// Cached product list — populated once by loadProducts(). Rendered
// synchronously via cartAdd()/getProductById() after that.
let PRODUCTS = [...FALLBACK_PRODUCTS];
let _productsLoaded = false;
let _productsLoadingPromise = null;

// Fetches the live product list from Supabase (if configured) and
// caches it in PRODUCTS. Safe to call multiple times — only fetches
// once. Returns the product array.
async function loadProducts() {
  if (_productsLoaded) return PRODUCTS;
  if (_productsLoadingPromise) return _productsLoadingPromise;

  _productsLoadingPromise = (async () => {
    if (window.perfumoraSupabase) {
      try {
        const { data, error } = await window.perfumoraSupabase
          .from("products")
          .select("id, name, category, price, old_price, image, description")
          .eq("active", true)
          .order("created_at", { ascending: true });

        if (!error && data && data.length) {
          PRODUCTS = data.map(p => ({
            id: p.id,
            name: p.name,
            category: p.category,
            price: Number(p.price),
            oldPrice: p.old_price ? Number(p.old_price) : null,
            image: p.image,
            description: p.description
          }));
        }
      } catch (err) {
        console.warn("[Perfumora] Could not load products from Supabase, using fallback list.", err);
      }
    }
    _productsLoaded = true;
    return PRODUCTS;
  })();

  return _productsLoadingPromise;
}

function formatPrice(amount) {
  const currency = (window.PERFUMORA_CONFIG && window.PERFUMORA_CONFIG.CURRENCY) || "PKR";
  return `Rs. ${Number(amount).toLocaleString("en-PK")} ${currency === "PKR" ? "" : currency}`.trim();
}

function getProductById(id) {
  return PRODUCTS.find(p => p.id === id);
}

function renderProductCard(p) {
  const discountPct = p.oldPrice ? Math.round(((p.oldPrice - p.price) / p.oldPrice) * 100) : 0;
  return `
    <div class="card">
      <div class="img-wrap">
        ${discountPct > 0 ? `<span class="sale-badge">-${discountPct}%</span>` : ""}
        <a href="product.html?id=${p.id}">
          <img src="${p.image}" alt="${p.name}" loading="lazy" />
        </a>
      </div>
      <div class="card-body">
        <a href="product.html?id=${p.id}"><h3>${p.name}</h3></a>
        <div class="muted">${p.category}</div>
        <div class="price">${formatPrice(p.price)} ${p.oldPrice ? `<span class="old">${formatPrice(p.oldPrice)}</span>` : ""}</div>
        <div class="card-actions">
          <button class="btn btn-gold" onclick="cartAdd('${p.id}', event)">Add to Cart</button>
          <a class="btn btn-outline" href="product.html?id=${p.id}">View</a>
        </div>
      </div>
    </div>
  `;
}

function renderProductGrid(containerId, list) {
  const el = document.getElementById(containerId);
  if (!el) return;
  if (!list.length) {
    el.innerHTML = `<p class="empty-msg">No products found.</p>`;
    return;
  }
  el.innerHTML = list.map(renderProductCard).join("");
}
