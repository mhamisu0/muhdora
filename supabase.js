const SUPABASE_URL = "https://prqdxrkrguqvwukexdvw.supabase.co";
const SUPABASE_PUBLIC_KEY = "sb_publishable_zO-50_ZUfxGjE84xrDttqQ_ML-UAyDg";

// Passkeys use the device authenticator (fingerprint, face unlock, PIN or a
// security key). MUHDORA never receives or stores biometric templates.
window.muhdoraSupabase = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLIC_KEY,
  { auth: { experimental: { passkey: true } } }
);