import supabase from "../config/supabase.js";

const LikeModel = {
    async findByUserAndPost(userId, postId) {
        const { data, error } = await supabase
            .from("likes")
            .select("*")
            .eq("user_id", userId)
            .eq("post_id", postId)
            .maybeSingle();

        if (error) throw error;
        return data;
    },

    async create(userId, postId) {
        const { data, error } = await supabase
            .from("likes")
            .insert({ user_id: userId, post_id: postId })
            .select("*")
            .single();

        if (error) throw error;
        return data;
    },

    async remove(userId, postId) {
        const { error } = await supabase
            .from("likes")
            .delete()
            .eq("user_id", userId)
            .eq("post_id", postId);

        if (error) throw error;
    },

    // Himpunan post_id (dari daftar postIds) yang di-like userId. Satu query untuk seluruh feed.
    async findLikedPostIds(userId, postIds) {
        if (!userId || !postIds?.length) return new Set();

        const { data, error } = await supabase
            .from("likes")
            .select("post_id")
            .eq("user_id", userId)
            .in("post_id", postIds);

        if (error) throw error;
        return new Set((data ?? []).map((r) => r.post_id));
    },

    async countByPost(postId) {
        const { count, error } = await supabase
            .from("likes")
            .select("*", { count: "exact", head: true })
            .eq("post_id", postId);

        if (error) throw error;
        return count ?? 0;
    },
};

export default LikeModel;
