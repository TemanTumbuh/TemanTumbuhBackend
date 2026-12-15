import supabase from "../config/supabase.js";

class PasswordResetTokenModel {
    static async create({ userId, tokenHash, expiresAt }) {
        const { error } = await supabase
            .from("password_reset_tokens")
            .insert({ user_id: userId, token_hash: tokenHash, expires_at: expiresAt });
        if (error) throw error;
    }

    static async findByTokenHash(tokenHash) {
        const { data, error } = await supabase
            .from("password_reset_tokens")
            .select("*")
            .eq("token_hash", tokenHash)
            .maybeSingle();
        if (error) throw error;
        return data ?? null;
    }

    static async removeByTokenHash(tokenHash) {
        const { error } = await supabase.from("password_reset_tokens").delete().eq("token_hash", tokenHash);
        if (error) throw error;
    }

    static async removeAllForUser(userId) {
        const { error } = await supabase.from("password_reset_tokens").delete().eq("user_id", userId);
        if (error) throw error;
    }
}

export default PasswordResetTokenModel;
