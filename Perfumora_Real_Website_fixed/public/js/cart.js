// ============================================================
// Perfumora — Cart (client-side, localStorage based)
// The cart lives in the browser until checkout. At checkout the
// user must be signed in (Supabase Auth) and the cart is sent to
// our serverless payment function, which is the point it becomes
// a real order row in the database.
// ============================================================

const CART_KEY = "perfumora_cart";

function cartGet() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY)) || [];
  } catch {
    return [];
  }
}

function cartSave(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  updateCartCountBadge();
}

function cartAdd(productId, evt) {
  if (evt) evt.preventDefault();
  const product = getProductById(productId);
  if (!product) return;

  const cart = cartGet();
  const existing = cart.find(i => i.id === productId);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      price: product.price,
      image: product.image,
      qty: 1
    });
  }
  cartSave(cart);
  showToast(`${product.name} added to cart`);
}

function cartUpdateQty(productId, qty) {
  qty = Math.max(1, parseInt(qty, 10) || 1);
  const cart = cartGet();
  const item = cart.find(i => i.id === productId);
  if (item) {
    item.qty = qty;
    cartSave(cart);
  }
  if (typeof renderCartPage === "function") renderCartPage();
}

function cartRemove(productId) {
  const cart = cartGet().filter(i => i.id !== productId);
  cartSave(cart);
  if (typeof renderCartPage === "function") renderCartPage();
}

function cartClear() {
  localStorage.removeItem(CART_KEY);
  setAppliedDiscount(null);
  updateCartCountBadge();
}

function cartCount() {
  return cartGet().reduce((sum, i) => sum + i.qty, 0);
}

function cartSubtotal() {
  return cartGet().reduce((sum, i) => sum + i.qty * i.price, 0);
}

const SHIPPING_FEE = 250; // flat rate, editable
const DISCOUNT_KEY = "perfumora_discount";

function cartTotal() {
  const cart = cartGet();
  if (!cart.length) return 0;
  return Math.max(0, cartSubtotal() + SHIPPING_FEE - cartDiscountAmount());
}

// ---------- Discount code (validated live against Supabase) ----------
function getAppliedDiscount() {
  try {
    return JSON.parse(sessionStorage.getItem(DISCOUNT_KEY)) || null;
  } catch {
    return null;
  }
}

function setAppliedDiscount(discount) {
  if (discount) sessionStorage.setItem(DISCOUNT_KEY, JSON.stringify(discount));
  else sessionStorage.removeItem(DISCOUNT_KEY);
}

function cartDiscountAmount() {
  const discount = getAppliedDiscount();
  if (!discount) return 0;
  return Math.round((cartSubtotal() * discount.percent_off) / 100);
}

// Looks up a coupon code in Supabase and applies it if valid.
// Returns { ok: true, discount } or { ok: false, message }
async function applyDiscountCode(code) {
  code = (code || "").trim().toUpperCase();
  if (!code) return { ok: false, message: "Enter a discount code." };
  if (!window.perfumoraSupabase) return { ok: false, message: "Discounts unavailable right now." };

  const { data, error } = await window.perfumoraSupabase
    .from("discount_codes")
    .select("code, percent_off, active, expires_at")
    .eq("code", code)
    .eq("active", true)
    .maybeSingle();

  if (error || !data) {
    setAppliedDiscount(null);
    return { ok: false, message: "Invalid or expired discount code." };
  }
  if (data.expires_at && new Date(data.expires_at) < new Date()) {
    setAppliedDiscount(null);
    return { ok: false, message: "This discount code has expired." };
  }

  setAppliedDiscount({ code: data.code, percent_off: Number(data.percent_off) });
  return { ok: true, discount: data };
}

function updateCartCountBadge() {
  const el = document.getElementById("cartCount");
  if (el) el.textContent = cartCount();
}

// ---------- Toast ----------
function showToast(message, duration = 2200) {
  let toast = document.getElementById("toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "toast";
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => toast.classList.remove("show"), duration);
}

document.addEventListener("DOMContentLoaded", updateCartCountBadge);
