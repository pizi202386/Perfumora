// ============================================================
// Perfumora — Supabase Client
// Requires the Supabase JS SDK to be loaded before this file:
// <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
// ============================================================

const { SUPABASE_URL, SUPABASE_ANON_KEY } = window.PERFUMORA_CONFIG;

let supabaseClient = null;

if (
  SUPABASE_URL &&
  SUPABASE_ANON_KEY &&
  !SUPABASE_URL.includes("YOUR-PROJECT-REF") &&
  !SUPABASE_ANON_KEY.includes("YOUR-SUPABASE")
) {
  supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  });
} else {
  console.warn(
    "[Perfumora] Supabase is not configured yet. " +
    "Open public/js/config.js and add your Supabase URL + anon key. " +
    "Sign up / login / orders will not work until you do."
  );
}

window.perfumoraSupabase = supabaseClient;
