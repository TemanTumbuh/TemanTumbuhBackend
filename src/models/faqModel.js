import supabase from "../config/supabase.js";

const COLUMNS = "id, question, answer, created_at, updated_at";

const FaqModel = {
    async getAll() {
        const { data, error } = await supabase
            .from("faqs")
            .select(COLUMNS)
            .order("created_at", { ascending: true })
            .order("id", { ascending: true });
        if (error) throw error;
        return data ?? [];
    },

    async create({ question, answer }) {
        const { data, error } = await supabase.from("faqs").insert({ question, answer }).select(COLUMNS).single();
        if (error) throw error;
        return data;
    },

    async update(id, fields) {
        const { data, error } = await supabase
            .from("faqs")
            .update({ ...fields, updated_at: new Date().toISOString() })
            .eq("id", id)
            .select(COLUMNS)
            .maybeSingle();
        if (error) throw error;
        return data; // null jika id tidak ada
    },

    async remove(id) {
        const { data, error } = await supabase.from("faqs").delete().eq("id", id).select("id");
        if (error) throw error;
        return (data ?? []).length > 0;
    },
};

export default FaqModel;