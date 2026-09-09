// ============================================================
// Perfumora — Site Configuration
// ============================================================
// 1) Create a free project at https://supabase.com
// 2) Go to Project Settings -> API and copy the "Project URL"
//    and the "anon public" key (NOT the service_role key) below.
//    The anon key is SAFE to put in frontend code — that's how
//    Supabase is designed to be used. Never put the service_role
//    key here or in any file inside /public.
// ============================================================

window.PERFUMORA_CONFIG = {
  SUPABASE_URL: "https://xzymhlaczabllnmlzssr.supabase.co",
SUPABASE_ANON_KEY: "sb_publishable_PpaoM-HbenkFHIAQ2uoZgw_gAR8LCX8",
  // Currency shown on the site (payments are settled in PKR via
  // JazzCash / Easypaisa regardless of this label)
  CURRENCY: "PKR",

  // Site name shown in header/footer/emails
  SITE_NAME: "Perfumora",

  // Where your deployed API (Vercel/Netlify) lives.
  // Leave empty string "" if the API is on the SAME domain as the
  // site (default when you deploy the whole /perfumora folder to
  // one Vercel or Netlify project — recommended).
  API_BASE_URL: ""
};
