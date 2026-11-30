import supabase from "../config/supabase.js";

// Hitung baris tanpa mengambil datanya (head: true), jadi ringan walau data banyak.
async function countRows(table, applyFilter) {
    let query = supabase.from(table).select("id", { count: "exact", head: true });
    if (applyFilter) query = applyFilter(query);

    const { count, error } = await query;
    if (error) throw error;
    return count ?? 0;
}

const StatsModel = {
    // ---- Global ----
    countAllUsers() {
        return countRows("users");
    },

    countActiveUsers() {
        return countRows("users", (q) => q.eq("is_active", true));
    },

    countAllPosts() {
        return countRows("posts");
    },

    countAllComments() {
        return countRows("comments");
    },

    // ---- Per user ----
    countPostsByUser(userId) {
        return countRows("posts", (q) => q.eq("user_id", userId));
    },

    // Termasuk balasan (parent_id tidak null).
    countCommentsByUser(userId) {
        return countRows("comments", (q) => q.eq("user_id", userId));
    },
};

export default StatsModel;