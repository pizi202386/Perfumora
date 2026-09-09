// ============================================================
// Easypaisa redirects/posts back here after payment.
// CONFIRM WITH EASYPAISA DOCS: exact response field names and hash
// verification formula (this mirrors the JazzCash-style pattern as
// a safe structural default — see easypaisa-initiate.js note).
// ============================================================

const { getSupabaseAdmin } = require("./_lib/supabaseAdmin");
const { generateSecureHash } = require("./_lib/paymentUtils");

module.exports = async (req, res) => {
  try {
    const body = req.body || {};
    const { EASYPAISA_HASH_KEY, PUBLIC_SITE_URL } = process.env;

    const receivedHash = body.merchantHashedReq || body.responseHash;
    const fieldsForHash = { ...body };
    delete fieldsForHash.merchantHashedReq;
    delete fieldsForHash.responseHash;

    const expectedHash = generateSecureHash(fieldsForHash, EASYPAISA_HASH_KEY);
    const hashValid = receivedHash && expectedHash.toLowerCase() === String(receivedHash).toLowerCase();

    const orderId = body.orderRefNum;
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

    // CONFIRM WITH EASYPAISA DOCS: the exact success status value/field
    const isSuccess = body.status === "0000" || body.responseCode === "0000";

    await admin.from("orders").update({
      status: isSuccess ? "paid" : "failed",
      payment_ref: body.transactionId || orderId,
      raw_gateway_response: body
    }).eq("id", orderId);

    if (isSuccess) {
      res.writeHead(302, { Location: `${PUBLIC_SITE_URL}/order-success.html?ref=${encodeURIComponent(body.transactionId || "")}` });
    } else {
      const reason = encodeURIComponent(body.responseDesc || "Payment was not completed");
      res.writeHead(302, { Location: `${PUBLIC_SITE_URL}/order-failed.html?reason=${reason}` });
    }
    res.end();
  } catch (err) {
    console.error("easypaisa-callback error:", err);
    res.writeHead(302, { Location: `${process.env.PUBLIC_SITE_URL}/order-failed.html?reason=Server%20error` });
    res.end();
  }
};
