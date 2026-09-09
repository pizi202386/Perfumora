// ============================================================
// POST /api/easypaisa-initiate
//
// IMPORTANT: Unlike JazzCash, Easypaisa does not publish one fixed
// public API spec — the exact field names/hash formula are given to
// you directly in the "Easypaisa Merchant Integration Guide" PDF
// once your merchant application is approved (via your Telenor
// Microfinance Bank / Easypaisa business relationship manager).
//
// This file implements the structure used by their commonly-issued
// Hosted Checkout flow (store ID + HMAC hash + redirect form), so
// you mostly just need to fill in the exact field names from YOUR
// integration guide where marked "CONFIRM WITH EASYPAISA DOCS".
//
// Required environment variables:
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
//   EASYPAISA_STORE_ID
//   EASYPAISA_HASH_KEY
//   EASYPAISA_MODE            ("sandbox" or "live")
//   PUBLIC_SITE_URL
// ============================================================

const { getSupabaseAdmin, getUserFromToken } = require("./_lib/supabaseAdmin");
const { generateTxnRefNo, generateSecureHash, createPendingOrder } = require("./_lib/paymentUtils");

// CONFIRM WITH EASYPAISA DOCS: exact sandbox/live hosted-checkout URLs
const SANDBOX_URL = "https://easypay.easypaisa.com.pk/easypay/Index.jsf";
const LIVE_URL = "https://easypay.easypaisa.com.pk/easypay/Index.jsf";

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  try {
    const { accessToken, customer, items, discountCode } = req.body;

    if (!customer || !items || !items.length) {
      res.status(400).json({ error: "Missing customer or items." });
      return;
    }

    const admin = getSupabaseAdmin();
    const user = await getUserFromToken(admin, accessToken);
    if (!user) {
      res.status(401).json({ error: "Please log in again to continue checkout." });
      return;
    }

    const { EASYPAISA_STORE_ID, EASYPAISA_HASH_KEY, EASYPAISA_MODE, PUBLIC_SITE_URL } = process.env;

    if (!EASYPAISA_STORE_ID || !EASYPAISA_HASH_KEY) {
      res.status(500).json({
        error: "Easypaisa is not configured on the server yet (missing env vars)."
      });
      return;
    }

    const txnRef = generateTxnRefNo();
    // Order total is computed server-side from live DB prices + a
    // re-validated discount code, never trusted from the browser.
    const order = await createPendingOrder(admin, {
      userId: user.id,
      customer,
      items,
      discountCode,
      method: "easypaisa",
      txnRef
    });

    const expiry = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const expiryDate = expiry.toISOString().slice(0, 10).replace(/-/g, ""); // yyyyMMdd

    // CONFIRM WITH EASYPAISA DOCS: field names below are indicative —
    // replace with the exact names from your integration guide.
    const fields = {
      storeId: EASYPAISA_STORE_ID,
      orderRefNum: order.id,
      amount: Number(order.total_amount).toFixed(2),
      postBackURL: `${PUBLIC_SITE_URL}/api/easypaisa-callback`,
      expiryDate,
      autoRedirect: "1",
      paymentMethod: "MA_PAYMENT_METHOD",
      emailAddress: customer.email || "",
      mobileNum: customer.phone
    };

    fields.merchantHashedReq = generateSecureHash(fields, EASYPAISA_HASH_KEY);

    const action = EASYPAISA_MODE === "live" ? LIVE_URL : SANDBOX_URL;

    res.status(200).json({ action, fields, orderId: order.id });
  } catch (err) {
    console.error("easypaisa-initiate error:", err);
    res.status(500).json({ error: err.message || "Could not start Easypaisa payment." });
  }
};
