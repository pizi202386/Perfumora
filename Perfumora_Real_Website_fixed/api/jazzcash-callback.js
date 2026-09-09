// ============================================================
// JazzCash redirects the customer's browser here (POST) after
// they complete or cancel payment. We MUST re-verify the secure
// hash ourselves before trusting anything — never trust
// pp_ResponseCode alone, since form fields could be forged.
// ============================================================

const { getSupabaseAdmin } = require("./_lib/supabaseAdmin");
const { generateSecureHash } = require("./_lib/paymentUtils");

module.exports = async (req, res) => {
  try {
    const body = req.body || {};
    const { JAZZCASH_HASH_KEY, PUBLIC_SITE_URL } = process.env;

    const receivedHash = body.pp_SecureHash;
    const fieldsForHash = { ...body };
    delete fieldsForHash.pp_SecureHash;

    const expectedHash = generateSecureHash(fieldsForHash, JAZZCASH_HASH_KEY);
    const hashValid = receivedHash && expectedHash === receivedHash.toLowerCase()
      ? true
      : receivedHash && expectedHash.toLowerCase() === receivedHash.toLowerCase();

    const orderId = body.pp_BillReference;
    const admin = getSupabaseAdmin();

    if (!hashValid) {
      await admin.from("orders").update({
        status: "failed",
        raw_gateway_response: body
      }).eq("id", orderId);

      res.writeHead(302, { Location: `${PUBLIC_SITE_URL}/order-failed.html?reason=Security%20check%20failed` });
      res.end();
      return;
    }

    const isSuccess = body.pp_ResponseCode === "000";

    await admin.from("orders").update({
      status: isSuccess ? "paid" : "failed",
      payment_ref: body.pp_TxnRefNo || orderId,
      raw_gateway_response: body
    }).eq("id", orderId);

    if (isSuccess) {
      res.writeHead(302, { Location: `${PUBLIC_SITE_URL}/order-success.html?ref=${encodeURIComponent(body.pp_TxnRefNo || "")}` });
    } else {
      const reason = encodeURIComponent(body.pp_ResponseMessage || "Payment was not completed");
      res.writeHead(302, { Location: `${PUBLIC_SITE_URL}/order-failed.html?reason=${reason}` });
    }
    res.end();
  } catch (err) {
    console.error("jazzcash-callback error:", err);
    res.writeHead(302, { Location: `${process.env.PUBLIC_SITE_URL}/order-failed.html?reason=Server%20error` });
    res.end();
  }
};
