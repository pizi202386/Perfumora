// ============================================================
// Perfumora — Admin Panel
// All reads/writes here go straight through Supabase using the
// public anon key — what makes this SAFE and not a security hole
// is that the database's Row Level Security policies (see
// supabase/schema.sql) only allow these inserts/updates/deletes
// when the signed-in user's profile has is_admin = true. A
// non-admin calling the exact same code would be rejected by the
// database itself, not just hidden by the UI.
// ============================================================

function switchTab(tab) {
  document.querySelectorAll(".admin-tab").forEach(el => el.classList.toggle("active", el.dataset.tab === tab));
  document.querySelectorAll(".admin-section").forEach(el => el.classList.toggle("active", el.id === `tab-${tab}`));
}

document.addEventListener("click", e => {
  if (e.target.classList && e.target.classList.contains("admin-tab")) {
    switchTab(e.target.dataset.tab);
  }
});

async function checkAdminAccess() {
  const user = await requireLogin("admin.html");
  if (!user) return false;

  const { data: profile, error } = await window.perfumoraSupabase
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .maybeSingle();

  const gate = document.getElementById("adminGate");
  const content = document.getElementById("adminContent");

  if (error || !profile || !profile.is_admin) {
    gate.innerHTML = `
      <div class="empty-msg">
        <h2 style="color:var(--danger);margin-bottom:10px;">Access Denied</h2>
        <p>Your account does not have admin access.</p>
        <p class="muted" style="margin-top:10px;">Ask an existing admin, or set <code>is_admin = true</code> for your row in the Supabase <code>profiles</code> table.</p>
      </div>`;
    return false;
  }

  gate.style.display = "none";
  content.style.display = "block";
  return true;
}

// ---------------- PRODUCTS ----------------

function slugify(name) {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

async function loadAdminProducts() {
  const body = document.getElementById("productsBody");
  const { data, error } = await window.perfumoraSupabase
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    body.innerHTML = `<tr><td colspan="6">Error: ${error.message}</td></tr>`;
    return;
  }
  document.getElementById("statProducts").textContent = data.length;
  if (!data.length) {
    body.innerHTML = `<tr><td colspan="6">No products yet.</td></tr>`;
    return;
  }

  body.innerHTML = data.map(p => `
    <tr>
      <td><img src="${p.image}" alt="${p.name}" /></td>
      <td>${p.name}</td>
      <td>${p.category}</td>
      <td>${formatPrice(p.price)} ${p.old_price ? `<span class="old">${formatPrice(p.old_price)}</span>` : ""}</td>
      <td><span class="toggle-pill ${p.active ? "on" : "off"}">${p.active ? "Active" : "Hidden"}</span></td>
      <td class="inline-actions">
        <button onclick='editProduct(${JSON.stringify(p).replace(/'/g, "&#39;")})'>Edit</button>
        <button onclick="toggleProductActive('${p.id}', ${!p.active})">${p.active ? "Hide" : "Show"}</button>
        <button class="danger" onclick="deleteProduct('${p.id}')">Delete</button>
      </td>
    </tr>
  `).join("");
}

function editProduct(p) {
  document.getElementById("pEditId").value = p.id;
  document.getElementById("pName").value = p.name;
  document.getElementById("pCategory").value = p.category;
  document.getElementById("pPrice").value = p.price;
  document.getElementById("pOldPrice").value = p.old_price || "";
  document.getElementById("pImage").value = p.image;
  document.getElementById("pDescription").value = p.description;
  document.getElementById("pSaveBtn").textContent = "Update Product";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function resetProductForm() {
  document.getElementById("pEditId").value = "";
  ["pName", "pCategory", "pPrice", "pOldPrice", "pImage", "pDescription"].forEach(id => (document.getElementById(id).value = ""));
  document.getElementById("pSaveBtn").textContent = "Save Product";
  document.getElementById("pMsg").textContent = "";
}

async function saveProduct(evt) {
  evt.preventDefault();
  const msg = document.getElementById("pMsg");
  const editId = document.getElementById("pEditId").value;
  const name = document.getElementById("pName").value.trim();

  const payload = {
    name,
    category: document.getElementById("pCategory").value.trim(),
    price: parseFloat(document.getElementById("pPrice").value),
    old_price: document.getElementById("pOldPrice").value ? parseFloat(document.getElementById("pOldPrice").value) : null,
    image: document.getElementById("pImage").value.trim(),
    description: document.getElementById("pDescription").value.trim()
  };

  let error;
  if (editId) {
    ({ error } = await window.perfumoraSupabase.from("products").update(payload).eq("id", editId));
  } else {
    payload.id = slugify(name) + "-" + Date.now().toString(36).slice(-4);
    ({ error } = await window.perfumoraSupabase.from("products").insert(payload));
  }

  if (error) {
    msg.className = "form-msg error";
    msg.textContent = error.message;
    return false;
  }

  msg.className = "form-msg success";
  msg.textContent = editId ? "Product updated!" : "Product added!";
  resetProductForm();
  document.getElementById("pMsg").textContent = msg.textContent;
  loadAdminProducts();
  return false;
}

async function toggleProductActive(id, newState) {
  await window.perfumoraSupabase.from("products").update({ active: newState }).eq("id", id);
  loadAdminProducts();
}

async function deleteProduct(id) {
  if (!confirm("Delete this product permanently?")) return;
  await window.perfumoraSupabase.from("products").delete().eq("id", id);
  loadAdminProducts();
}

// ---------------- DISCOUNT CODES ----------------

async function loadAdminDiscounts() {
  const body = document.getElementById("discountsBody");
  const { data, error } = await window.perfumoraSupabase
    .from("discount_codes")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    body.innerHTML = `<tr><td colspan="5">Error: ${error.message}</td></tr>`;
    return;
  }
  if (!data.length) {
    body.innerHTML = `<tr><td colspan="5">No discount codes yet.</td></tr>`;
    return;
  }

  body.innerHTML = data.map(d => `
    <tr>
      <td><strong>${d.code}</strong></td>
      <td>${d.percent_off}% off</td>
      <td>${d.expires_at ? new Date(d.expires_at).toLocaleDateString() : "Never"}</td>
      <td><span class="toggle-pill ${d.active ? "on" : "off"}">${d.active ? "Active" : "Disabled"}</span></td>
      <td class="inline-actions">
        <button onclick="toggleDiscountActive('${d.code}', ${!d.active})">${d.active ? "Disable" : "Enable"}</button>
        <button class="danger" onclick="deleteDiscount('${d.code}')">Delete</button>
      </td>
    </tr>
  `).join("");
}

async function saveDiscount(evt) {
  evt.preventDefault();
  const msg = document.getElementById("dMsg");
  const code = document.getElementById("dCode").value.trim().toUpperCase();
  const percent = parseFloat(document.getElementById("dPercent").value);
  const expiryVal = document.getElementById("dExpiry").value;

  const { error } = await window.perfumoraSupabase.from("discount_codes").upsert({
    code,
    percent_off: percent,
    active: true,
    expires_at: expiryVal ? new Date(expiryVal).toISOString() : null
  });

  if (error) {
    msg.className = "form-msg error";
    msg.textContent = error.message;
    return false;
  }

  msg.className = "form-msg success";
  msg.textContent = `Code "${code}" saved!`;
  document.getElementById("dCode").value = "";
  document.getElementById("dPercent").value = "";
  document.getElementById("dExpiry").value = "";
  loadAdminDiscounts();
  return false;
}

async function toggleDiscountActive(code, newState) {
  await window.perfumoraSupabase.from("discount_codes").update({ active: newState }).eq("code", code);
  loadAdminDiscounts();
}

async function deleteDiscount(code) {
  if (!confirm(`Delete discount code "${code}"?`)) return;
  await window.perfumoraSupabase.from("discount_codes").delete().eq("code", code);
  loadAdminDiscounts();
}

// ---------------- ORDERS (view all — admin RLS policy) ----------------

async function loadAdminOrders() {
  const body = document.getElementById("ordersBody");
  const { data, error } = await window.perfumoraSupabase
    .from("orders")
    .select("id, customer_name, customer_phone, total_amount, payment_method, status, created_at, order_items(name, qty)")
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    body.innerHTML = `<tr><td colspan="7">Error: ${error.message}</td></tr>`;
    return;
  }
  if (!data.length) {
    body.innerHTML = `<tr><td colspan="7">No orders yet.</td></tr>`;
    return;
  }

  body.innerHTML = data.map(o => `
    <tr>
      <td>#${o.id.slice(0, 8)}</td>
      <td>${o.customer_name}<br/><span class="muted">${o.customer_phone}</span></td>
      <td>${(o.order_items || []).map(i => `${i.name} ×${i.qty}`).join(", ")}</td>
      <td>${formatPrice(o.total_amount)}</td>
      <td>${o.payment_method}</td>
      <td><span class="status-badge status-${o.status}">${o.status}</span></td>
      <td>${new Date(o.created_at).toLocaleDateString()}</td>
    </tr>
  `).join("");

  // ---- Stat cards ----
  const paidOrders = data.filter(o => o.status === "paid");
  const revenue = paidOrders.reduce((sum, o) => sum + Number(o.total_amount), 0);
  document.getElementById("statOrders").textContent = data.length;
  document.getElementById("statPaid").textContent = paidOrders.length;
  document.getElementById("statRevenue").textContent = formatPrice(revenue);
}

document.addEventListener("DOMContentLoaded", async () => {
  const ok = await checkAdminAccess();
  if (!ok) return;
  loadAdminProducts();
  loadAdminDiscounts();
  loadAdminOrders();
});
