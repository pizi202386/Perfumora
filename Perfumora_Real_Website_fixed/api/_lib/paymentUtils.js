const crypto = require("crypto");

// Unique reference for each transaction, e.g. T20260903153245123
function generateTxnRefNo() {
  const now = new Date();
  const pad = n => String(n).padStart(2, "0");
  const stamp =
    now.getFullYear().toString() +
    pad(now.getMonth() + 1) +
    pad(now.getDate()) +
    pad(now.getHours()) +
    pad(now.getMinutes()) +
    pad(now.getSeconds());
  const rand = Math.floor(Math.random() * 900 + 100);
  return `T${stamp}${rand}`;
}

// yyyyMMddHHmmss format required by JazzCash
function formatJazzCashDateTime(date) {
  const pad = n => String(n).padStart(2, "0");
  return (
    date.getFullYear().toString() +
    pad(date.getMonth() + 1) +
    pad(date.getDate()) +
    pad(date.getHours()) +
    pad(date.getMinutes()) +
    pad(date.getSeconds())
  );
}

// Generic HMAC-SHA256 secure-hash generator used by JazzCash
// (and structurally similar for many PK payment aggregators):
//  1. Take all fields except the hash field itself, drop empties
//  2. Sort keys alphabetically
//  3. Join values with '&'
//  4. Prepend the integrity salt / hash key + '&'
//  5. HMAC-SHA256 the result, keyed with the same hash key
function generateSecureHash(fields, hashKey) {
  const sortedKeys = Object.keys(fields)
    .filter(k => fields[k] !== undefined && fields[k] !== null && fields[k] !== "")
    .sort();

  const valueString = sortedKeys.map(k => fields[k]).join("&");
  const stringToHash = `${hashKey}&${valueString}`;

  return crypto.createHmac("sha256", hashKey).update(stringToHash).digest("hex");
}

function pkrToPaisa(amount) {
  return Math.round(Number(amount) * 100).toString();
}

const SHIPPING_FEE = 250; // must match public/js/cart.js SHIPPING_FEE

// SECURITY: never trust a price or total sent by the browser. This
// recomputes the real subtotal from the current database prices for
// each item id, re-validates any discount code server-side, and
// returns the authoritative total. This is what actually gets
// charged and stored — the amount the client sends is informational
// only and is ignored here.
async function computeOrderPricing(admin, items, discountCode) {
  const ids = items.map(i => i.id);
  const { data: products, error } = await admin
    .from("products")
    .select("id, price")
    .in("id", ids)
    .eq("active", true);

  if (error) throw error;

  const priceMap = {};
  products.forEach(p => (priceMap[p.id] = Number(p.price)));

  let subtotal = 0;
  const validatedItems = items.map(i => {
    if (!(i.id in priceMap)) {
      throw new Error(`Product "${i.name || i.id}" is no longer available.`);
    }
    const price = priceMap[i.id];
    const qty = Math.max(1, parseInt(i.qty, 10) || 1);
    subtotal += price * qty;
    return { id: i.id, name: i.name, price, qty };
  });

  let discountAmount = 0;
  let validDiscountCode = null;

  if (discountCode) {
    const { data: discount } = await admin
      .from("discount_codes")
      .select("code, percent_off, active, expires_at")
      .eq("code", String(discountCode).toUpperCase())
      .eq("active", true)
      .maybeSingle();

    if (discount && (!discount.expires_at || new Date(discount.expires_at) > new Date())) {
      discountAmount = Math.round((subtotal * Number(discount.percent_off)) / 100);
      validDiscountCode = discount.code;
    }
  }

  const total = Math.max(0, subtotal + SHIPPING_FEE - discountAmount);

  return { subtotal, shippingFee: SHIPPING_FEE, discountAmount, discountCode: validDiscountCode, total, validatedItems };
}

// Creates a "pending" order + its line items using the admin
// (service_role) client — this is the only place an order is ever
// written, so a browser can never fake a paid order or its price.
async function createPendingOrder(admin, { userId, customer, items, discountCode, method, txnRef }) {
  const pricing = await computeOrderPricing(admin, items, discountCode);

  const { data: order, error: orderErr } = await admin
    .from("orders")
    .insert({
      user_id: userId,
      customer_name: customer.name,
      customer_phone: customer.phone,
      customer_address: customer.address,
      subtotal: pricing.subtotal,
      discount_code: pricing.discountCode,
      discount_amount: pricing.discountAmount,
      shipping_fee: pricing.shippingFee,
      total_amount: pricing.total,
      currency: "PKR",
      payment_method: method,
      payment_ref: txnRef,
      status: "pending"
    })
    .select()
    .single();

  if (orderErr) throw orderErr;

  const itemRows = pricing.validatedItems.map(i => ({
    order_id: order.id,
    product_id: i.id,
    name: i.name,
    price: i.price,
    qty: i.qty
  }));

  const { error: itemsErr } = await admin.from("order_items").insert(itemRows);
  if (itemsErr) throw itemsErr;

  return order;
}

module.exports = {
  generateTxnRefNo,
  formatJazzCashDateTime,
  generateSecureHash,
  pkrToPaisa,
  createPendingOrder,
  computeOrderPricing,
  SHIPPING_FEE
};
