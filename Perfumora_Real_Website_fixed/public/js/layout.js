// ============================================================
// Perfumora — Shared Header / Footer
// Injected into any page containing <div id="siteHeader"></div>
// and <div id="siteFooter"></div>. Keeps nav/auth state consistent
// across every page without copy-pasting markup.
// ============================================================

function headerHTML() {
  return `
    <div id="setupBanner" style="display:none;background:#3a1f00;color:#ffcf7a;text-align:center;padding:10px 16px;font-size:13.5px;border-bottom:1px solid #5c3a00;">
      ⚠️ Supabase is not connected yet — Login, Sign Up and Payments will not work until you add your keys in
      <code style="background:#000;padding:2px 6px;border-radius:4px;">public/js/config.js</code>. See README.md Step 2.
    </div>
    <div class="container" style="display:flex;align-items:center;justify-content:space-between;width:100%;">
      <a href="index.html" class="logo">Perfumora</a>
      <button class="hamburger" id="hamburgerBtn" aria-label="Menu">&#9776;</button>
      <nav class="navbar" id="navbar">
        <a href="index.html">Home</a>
        <a href="shop.html">Shop</a>
        <a href="about.html">About</a>
        <a href="contact.html">Contact</a>
        <a href="faq.html">FAQs</a>
        <span id="authNavSlot"></span>
      </nav>
      <div class="nav-actions">
        <a href="cart.html" class="icon-btn" title="Cart">
          &#128722;<span class="cart-count" id="cartCount">0</span>
        </a>
      </div>
    </div>
  `;
}

function footerHTML() {
  const year = new Date().getFullYear();
  const site = (window.PERFUMORA_CONFIG && window.PERFUMORA_CONFIG.SITE_NAME) || "Perfumora";
  return `
    <div class="container">
      <div class="footer-grid">
        <div>
          <h4>${site}</h4>
          <p>Signature fragrances crafted for every mood and moment.</p>
        </div>
        <div>
          <h4>Shop</h4>
          <a href="shop.html">All Perfumes</a>
          <a href="shop.html">Best Sellers</a>
        </div>
        <div>
          <h4>Support</h4>
          <a href="contact.html">Contact Us</a>
          <a href="faq.html">FAQs</a>
          <a href="terms.html">Terms &amp; Conditions</a>
        </div>
        <div>
          <h4>Account</h4>
          <a href="account.html">My Orders</a>
          <a href="login.html">Login</a>
          <a href="signup.html">Sign Up</a>
          <a href="admin.html">Admin Dashboard</a>
        </div>
      </div>
      <div class="footer-bottom">&copy; ${year} ${site}. All rights reserved.</div>
    </div>
  `;
}

async function mountLayout() {
  const header = document.getElementById("siteHeader");
  const footer = document.getElementById("siteFooter");
  if (header) { header.innerHTML = headerHTML(); header.classList.add("site-header"); }
  if (footer) { footer.innerHTML = footerHTML(); footer.classList.add("site-footer"); }

  updateCartCountBadge();

  const banner = document.getElementById("setupBanner");
  if (banner && !window.perfumoraSupabase) {
    banner.style.display = "block";
  }

  const hamburger = document.getElementById("hamburgerBtn");
  const navbar = document.getElementById("navbar");
  if (hamburger && navbar) {
    hamburger.addEventListener("click", () => navbar.classList.toggle("open"));
  }

  // Auth-aware nav slot: shows Login/Sign Up, or My Account + Logout
  const slot = document.getElementById("authNavSlot");
  if (slot && window.perfumoraSupabase) {
    const user = await getCurrentUser();
    renderAuthSlot(slot, user);
    window.perfumoraSupabase.auth.onAuthStateChange((_event, session) => {
      renderAuthSlot(slot, session ? session.user : null);
    });
  } else if (slot) {
    slot.innerHTML = `<a href="login.html">Login</a>`;
  }
}

async function renderAuthSlot(slot, user) {
  if (user) {
    const name = (user.user_metadata && user.user_metadata.full_name) || user.email.split("@")[0];
    let adminLink = "";
    try {
      const { data: profile } = await window.perfumoraSupabase
        .from("profiles")
        .select("is_admin")
        .eq("id", user.id)
        .maybeSingle();
      if (profile && profile.is_admin) {
        adminLink = `<a href="admin.html" style="color:var(--gold);">Admin</a>`;
      }
    } catch { /* not fatal — just skip showing the admin link */ }

    slot.innerHTML = `
      <a href="account.html">${name}</a>
      ${adminLink}
      <a href="#" onclick="signOutUser(); return false;" style="color:var(--gold);">Logout</a>
    `;
  } else {
    slot.innerHTML = `<a href="login.html">Login</a>`;
  }
}

document.addEventListener("DOMContentLoaded", mountLayout);
