import { createClient } from "@supabase/supabase-js";
import { decodeSupabaseKeyRole } from "../utils/jwtDecode.js";

// Validasi env variables
if (!process.env.DATABASE_URL || !process.env.DATABASE_KEY) {
  console.error("Missing DATABASE_URL or DATABASE_KEY in .env");
  process.exit(1);
}

// N16: backend HARUS memakai service_role key. Key ber-role anon tidak punya hak EXECUTE
// pada fungsi RPC (set_role_permissions, set_default_role) dan terkena RLS.
if (decodeSupabaseKeyRole(process.env.DATABASE_KEY) === "anon") {
  console.warn(
    "[Supabase] DATABASE_KEY ber-role 'anon'. Gunakan service_role key untuk backend " +
      "(jangan dikirim ke klien), atau beberapa endpoint (mis. atur izin role) akan gagal 500."
  );
}

const supabase = createClient(
  process.env.DATABASE_URL,
  process.env.DATABASE_KEY
);

export default supabase;
