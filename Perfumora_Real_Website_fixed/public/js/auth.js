// ============================================================
// Perfumora — Authentication (real, via Supabase Auth)
// Passwords are never handled by our own code — Supabase hashes
// and stores them securely. We only ever hold the session token
// Supabase issues after a successful login.
// ============================================================

function authReady() {
  if (!window.perfumoraSupabase) {
    showToastSafe("Supabase not configured yet — see public/js/config.js");
    return false;
  }
  return true;
}

function showToastSafe(msg) {
  if (typeof showToast === "function") showToast(msg);
  else alert(msg);
}

async function signUpUser(fullName, email, password) {
  if (!authReady()) return { error: { message: "Supabase not configured." } };
  const { data, error } = await window.perfumoraSupabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName }
    }
  });
  return { data, error };
}

async function signInUser(email, password) {
  if (!authReady()) return { error: { message: "Supabase not configured." } };
  const { data, error } = await window.perfumoraSupabase.auth.signInWithPassword({
    email,
    password
  });
  return { data, error };
}

async function signOutUser() {
  if (!authReady()) return;
  await window.perfumoraSupabase.auth.signOut();
  window.location.href = "login.html";
}

async function getCurrentUser() {
  if (!window.perfumoraSupabase) return null;
  const { data } = await window.perfumoraSupabase.auth.getUser();
  return data ? data.user : null;
}

// Redirects to login.html if nobody is signed in.
// Use on pages that require an account: checkout.html, account.html
async function requireLogin(redirectBackTo) {
  const user = await getCurrentUser();
  if (!user) {
    const target = redirectBackTo ? `login.html?next=${encodeURIComponent(redirectBackTo)}` : "login.html";
    window.location.href = target;
    return null;
  }
  return user;
}
