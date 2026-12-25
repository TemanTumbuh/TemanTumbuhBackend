import supabase from "../config/supabase.js";

class RefreshTokenModel {
    // MULTI PERANGKAT: satu baris per sesi (perangkat). Satu user boleh punya banyak baris;
    // token_hash tetap unik karena tiap refresh token membawa jwtid acak.
    static async create({ userId, tokenHash, expiresAt }) {
        const { error } = await supabase
            .from("refresh_tokens")
            .insert({ user_id: userId, token_hash: tokenHash, expires_at: expiresAt });

        if (error) throw error;
    }

    // Rotasi atomik (compare-and-swap) pada SATU sesi: ganti hash hanya jika hash lama MASIH
    // yang tersimpan. Sesi perangkat lain tidak tersentuh. Mengembalikan false jika token lama
    // sudah dipakai (mis. refresh paralel dengan token yang sama) atau sudah dicabut.
    static async rotateHash({ userId, oldTokenHash, newTokenHash, expiresAt }) {
        const { data, error } = await supabase
            .from("refresh_tokens")
            .update({ token_hash: newTokenHash, expires_at: expiresAt })
            .eq("user_id", userId)
            .eq("token_hash", oldTokenHash)
            .select("id");

        if (error) throw error;
        return (data?.length ?? 0) === 1;
    }

    // Cari row berdasarkan hash token (dipakai saat verifikasi refresh/logout).
    static async findByTokenHash(tokenHash) {
        const { data, error } = await supabase
            .from("refresh_tokens")
            .select("*")
            .eq("token_hash", tokenHash)
            .single();

        if (error && error.code !== "PGRST116") throw error;
        return data ?? null;
    }

    // Hapus satu row berdasarkan hash (rotation: buang token lama, atau logout).
    static async removeByTokenHash(tokenHash) {
        const { error } = await supabase.from("refresh_tokens").delete().eq("token_hash", tokenHash);
        if (error) throw error;
    }

    // Hapus semua refresh token milik user (mis. saat suspend/hapus akun).
    static async removeAllForUser(userId) {
        const { error } = await supabase.from("refresh_tokens").delete().eq("user_id", userId);
        if (error) throw error;
    }
}

export default RefreshTokenModel;