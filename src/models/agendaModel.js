import supabase from "../config/supabase.js";

const COLUMNS =
    "id, title, day, event_time, end_time, location, description, join_url, status, created_by, created_at, updated_at";

const AgendaModel = {
    // status: "published" | "draft" | "all". Urutan hari/jam diatur di service.
    async getAll({ status = "published" } = {}) {
        let query = supabase.from("agendas").select(COLUMNS).order("created_at", { ascending: true });
        if (status !== "all") query = query.eq("status", status);

        const { data, error } = await query;
        if (error) throw error;
        return data ?? [];
    },

    async getById(id) {
        const { data, error } = await supabase.from("agendas").select(COLUMNS).eq("id", id).maybeSingle();
        if (error) throw error;
        return data;
    },

    async create({ title, day, time, endTime, location, description, joinUrl, status, createdBy }) {
        const { data, error } = await supabase
            .from("agendas")
            .insert({
                title,
                day,
                event_time: time,
                end_time: endTime ?? null,
                location,
                description: description ?? null,
                join_url: joinUrl ?? null,
                status,
                created_by: createdBy ?? null,
            })
            .select(COLUMNS)
            .single();
        if (error) throw error;
        return data;
    },

    async update(id, fields) {
        const { data, error } = await supabase
            .from("agendas")
            .update({ ...fields, updated_at: new Date().toISOString() })
            .eq("id", id)
            .select(COLUMNS)
            .maybeSingle();
        if (error) throw error;
        return data; // null jika id tidak ada
    },

    async remove(id) {
        const { data, error } = await supabase.from("agendas").delete().eq("id", id).select("id");
        if (error) throw error;
        return (data ?? []).length > 0;
    },
};

export default AgendaModel;