// ============================================================
// POST /api/jazzcash-initiate
// Body: { accessToken, customer: {name, phone, address, email}, items, amount }
//
// 1. Verifies the user's Supabase session token
// 2. Creates a "pending" order in the database (service_role, so
//    the browser can never write orders directly)
// 3. Builds the JazzCash Hosted Checkout parameters + secure hash
// 4. Returns { action, fields } for the browser to auto-submit as
//    a POST form, which redirects the customer to JazzCash's real
//    payment page.
//
// Required environment variables (set in Vercel/Netlify dashboard,
// never in frontend code):
//   SUPABASE_URL
//   SUPABASE_SERVICE_ROLE_KEY
//   JAZZCASH_MERCHANT_ID
//   JAZZCASH_PASSWORD
//   JAZZCASH_HASH_KEY        (Integrity Salt from JazzCash dashboard)
//   JAZZCASH_MODE            ("sandbox" or "live")
//   PUBLIC_SITE_URL          (e.g. https://your-site.vercel.app)
// ============================================================

const { getSupabaseAdmin, getUserFromToken } = require("./_lib/supabaseAdmin");
const {
  generateTxnRefNo,
  formatJazzCashDateTime,
  generateSecureHash,
  pkrToPaisa,
  createPendingOrder
} = require("./_lib/paymentUtils");

const SANDBOX_URL = "https://sandbox.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform/";
const LIVE_URL = "https://payments.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform/";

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

    const {
      JAZZCASH_MERCHANT_ID,
      JAZZCASH_PASSWORD,
      JAZZCASH_HASH_KEY,
      JAZZCASH_MODE,
      PUBLIC_SITE_URL
    } = process.env;

    if (!JAZZCASH_MERCHANT_ID || !JAZZCASH_PASSWORD || !JAZZCASH_HASH_KEY) {
      res.status(500).json({
        error: "JazzCash is not configured on the server yet (missing env vars)."
      });
      return;
    }

    const txnRef = generateTxnRefNo();
    // The order total is computed server-side from live database
    // prices + a re-validated discount code — the browser's own
    // amount is never trusted for what actually gets charged.
    const order = await createPendingOrder(admin, {
      userId: user.id,
      customer,
      items,
      discountCode,
      method: "jazzcash",
      txnRef
    });

    const now = new Date();
    const expiry = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24h expiry

    const fields = {
      pp_Version: "2.0",
      pp_TxnType: "MWALLET",
      pp_Language: "EN",
      pp_MerchantID: JAZZCASH_MERCHANT_ID,
      pp_SubMerchantID: "",
      pp_Password: JAZZCASH_PASSWORD,
      pp_BankID: "",
      pp_ProductID: "",
      pp_TxnRefNo: txnRef,
      pp_Amount: pkrToPaisa(order.total_amount),
      pp_TxnCurrency: "PKR",
      pp_TxnDateTime: formatJazzCashDateTime(now),
      pp_BillReference: order.id,
      pp_Description: `Perfumora order ${order.id}`,
      pp_TxnExpiryDateTime: formatJazzCashDateTime(expiry),
      pp_ReturnURL: `${PUBLIC_SITE_URL}/api/jazzcash-callback`,
      ppmpf_1: customer.phone,
      ppmpf_2: customer.email || "",
      ppmpf_3: "",
      ppmpf_4: "",
      ppmpf_5: ""
    };

    fields.pp_SecureHash = generateSecureHash(fields, JAZZCASH_HASH_KEY);

    const action = JAZZCASH_MODE === "live" ? LIVE_URL : SANDBOX_URL;

    res.status(200).json({ action, fields, orderId: order.id });
  } catch (err) {
    console.error("jazzcash-initiate error:", err);
    res.status(500).json({ error: err.message || "Could not start JazzCash payment." });
  }
};
