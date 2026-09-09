// ============================================================
// Server-only Supabase client.
// Uses the SERVICE_ROLE key, which bypasses Row Level Security —
// this file must NEVER be imported into anything served to the
// browser. It only runs inside /api serverless functions.
// ============================================================

const { createClient } = require("@supabase/supabase-js");

function getSupabaseAdmin() {
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set as server " +
      "environment variables (Vercel Project Settings -> Environment Variables). " +
      "Never put the service_role key in frontend code."
    );
  }

  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
}

// Verifies the access token sent by the browser and returns the
// authenticated user, or null if the token is missing/invalid.
async function getUserFromToken(admin, accessToken) {
  if (!accessToken) return null;
  const { data, error } = await admin.auth.getUser(accessToken);
  if (error) return null;
  return data.user;
}

module.exports = { getSupabaseAdmin, getUserFromToken };
