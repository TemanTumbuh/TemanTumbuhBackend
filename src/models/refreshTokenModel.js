import supabase from "../config/supabase.js";

class RefreshTokenModel {
    // SATU PERANGKAT PER USER: tabel punya unique index pada user_id, jadi upsert mengganti
    // refresh token lama (perangkat lama otomatis tidak bisa refresh lagi). Atomik di level DB,
    // sehingga login paralel tidak menyisakan lebih dari satu baris.
    static async replaceForUser({ userId, tokenHash, expiresAt }) {
        const { error } = await supabase
            .from("refresh_tokens")
            .upsert({ user_id: userId, token_hash: tokenHash, expires_at: expiresAt }, { onConflict: "user_id" });

        if (error) throw error;
    }

    // Rotasi atomik (compare-and-swap): ganti hash hanya jika hash lama MASIH yang tersimpan.
    // Mengembalikan true jika berhasil, false jika token lama sudah dipakai / digantikan.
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