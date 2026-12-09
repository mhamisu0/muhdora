
const SUPABASE_URL = "https://prqdxrkrguqvwukexdvw.supabase.co";

const SUPABASE_PUBLIC_KEY = "sb_publishable_zO-50_ZUfxGjE84xrDttqQ_ML-UAyDg";

window.muhdoraSupabase = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLIC_KEY
);
