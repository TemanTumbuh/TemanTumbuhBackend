// Baca klaim `role` dari JWT Supabase TANPA verifikasi (hanya untuk diagnosa konfigurasi).
function decodeSupabaseKeyRole(key) {
    try {
        const payload = JSON.parse(Buffer.from(String(key).split(".")[1], "base64url").toString("utf8"));
        return payload.role ?? null;
    } catch {
        return null; // bukan JWT (mis. format key baru sb_secret_...)
    }
}

export { decodeSupabaseKeyRole };
