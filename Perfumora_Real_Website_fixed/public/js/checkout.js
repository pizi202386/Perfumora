// ============================================================
// Perfumora — Checkout
// Flow:
//  1. User must be signed in (Supabase Auth)
//  2. User fills shipping details + picks JazzCash or Easypaisa
//  3. We call our serverless function (/api/jazzcash-initiate or
//     /api/easypaisa-initiate) which creates a "pending" order in
//     the database (server-side, using the service role key — never
//     exposed to the browser) and returns a signed redirect form.
//  4. We auto-submit that form -> browser goes to the real
//     JazzCash / Easypaisa payment page.
//  5. After paying, the gateway redirects the customer back to
//     order-success.html / order-failed.html via our callback
//     endpoint, which verifies the secure hash server-side and
//     marks the order paid/failed.
// ============================================================

let selectedMethod = null;

function apiUrl(path) {
  const base = (window.PERFUMORA_CONFIG && window.PERFUMORA_CONFIG.API_BASE_URL) || "";
  return `${base}${path}`;
}

function selectPaymentMethod(method) {
  selectedMethod = method;
  document.querySelectorAll(".pay-option").forEach(el => el.classList.remove("selected"));
  const el = document.getElementById(`pay-${method}`);
  if (el) el.classList.add("selected");
}

function renderCheckoutSummary() {
  const cart = cartGet();
  const list = document.getElementById("checkoutItems");
  if (!list) return;

  if (!cart.length) {
    document.getElementById("checkoutContent").innerHTML =
      `<p class="empty-msg">Your cart is empty. <a href="shop.html" style="color:var(--gold)">Go shopping</a></p>`;
    return;
  }

  list.innerHTML = cart.map(i => `
    <div class="summary-row">
      <span>${i.name} &times; ${i.qty}</span>
      <span>${formatPrice(i.price * i.qty)}</span>
    </div>
  `).join("");

  document.getElementById("checkoutSubtotal").textContent = formatPrice(cartSubtotal());
  document.getElementById("checkoutShipping").textContent = formatPrice(SHIPPING_FEE);
  document.getElementById("checkoutTotal").textContent = formatPrice(cartTotal());

  const discount = getAppliedDiscount();
  const discountRow = document.getElementById("checkoutDiscountRow");
  if (discount) {
    discountRow.style.display = "flex";
    document.getElementById("checkoutDiscountLabel").textContent = `Discount (${discount.code} — ${discount.percent_off}%)`;
    document.getElementById("checkoutDiscountAmount").textContent = `- ${formatPrice(cartDiscountAmount())}`;
  } else {
    discountRow.style.display = "none";
  }
}

async function submitCheckout(evt) {
  evt.preventDefault();
  const cart = cartGet();
  if (!cart.length) {
    showToast("Your cart is empty.");
    return false;
  }
  if (!selectedMethod) {
    showToast("Please choose a payment method.");
    return false;
  }

  const user = await getCurrentUser();
  if (!user) {
    window.location.href = "login.html?next=checkout.html";
    return false;
  }

  const name = document.getElementById("shipName").value.trim();
  const phone = document.getElementById("shipPhone").value.trim();
  const address = document.getElementById("shipAddress").value.trim();

  if (!name || !phone || !address) {
    showToast("Please fill in all shipping fields.");
    return false;
  }

  const payBtn = document.getElementById("payBtn");
  payBtn.disabled = true;
  payBtn.textContent = "Redirecting to payment...";

  const { data: sessionData } = await window.perfumoraSupabase.auth.getSession();
  const accessToken = sessionData && sessionData.session ? sessionData.session.access_token : null;

  const discount = getAppliedDiscount();

  const payload = {
    accessToken,
    customer: { name, phone, address, email: user.email },
    items: cart,
    amount: cartTotal(),          // sent for reference/logging only —
    discountCode: discount ? discount.code : null  // the server ALWAYS recalculates
  };                               // the real price from the database, see api/_lib

  const endpoint = selectedMethod === "jazzcash" ? "/api/jazzcash-initiate" : "/api/easypaisa-initiate";

  try {
    const res = await fetch(apiUrl(endpoint), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const result = await res.json();

    if (!res.ok || !result.action || !result.fields) {
      throw new Error(result.error || "Could not start payment.");
    }

    // Build and auto-submit a hidden form to the payment gateway
    const form = document.createElement("form");
    form.method = "POST";
    form.action = result.action;
    Object.entries(result.fields).forEach(([key, value]) => {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = key;
      input.value = value;
      form.appendChild(input);
    });
    document.body.appendChild(form);
    cartClear();
    form.submit();
  } catch (err) {
    console.error(err);
    showToast(err.message || "Payment could not be started.");
    payBtn.disabled = false;
    payBtn.textContent = "Pay Now";
  }
  return false;
}

document.addEventListener("DOMContentLoaded", async () => {
  const user = await requireLogin("checkout.html");
  if (!user) return;
  renderCheckoutSummary();
  if (user.email) {
    const emailField = document.getElementById("shipEmail");
    if (emailField) emailField.value = user.email;
  }
});
