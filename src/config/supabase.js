import { createClient } from "@supabase/supabase-js";
import { decodeSupabaseKeyRole } from "../utils/jwtDecode.js";

// Validasi env variables
if (!process.env.DATABASE_URL || !process.env.DATABASE_KEY) {
  console.error("Missing DATABASE_URL or DATABASE_KEY in .env");
  process.exit(1);
}

// N16: backend HARUS memakai service_role key. Key ber-role anon tidak punya hak EXECUTE
// pada fungsi RPC (set_role_permissions, set_default_role) dan terkena RLS.
// Setelah RLS diaktifkan (migrasi 20261218) key anon tidak bisa membaca/menulis tabel apa pun, jadi
// di production backend menolak start daripada berjalan setengah rusak.
if (decodeSupabaseKeyRole(process.env.DATABASE_KEY) === "anon") {
  const message =
    "[Supabase] DATABASE_KEY ber-role 'anon'. Backend wajib memakai SERVICE_ROLE_KEY " +
    "(jangan dikirim ke klien).";
  if (process.env.NODE_ENV === "production") {
    console.error(message);
    process.exit(1);
  }
  console.warn(message + " Request yang menulis ke tabel ber-RLS akan gagal.");
}

const supabase = createClient(
  process.env.DATABASE_URL,
  process.env.DATABASE_KEY
);

export default supabase;