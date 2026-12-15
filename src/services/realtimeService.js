import { decodeSupabaseKeyRole } from "../utils/jwtDecode.js";
const RealtimeService = {
    // Hanya mengirim ANON key ke client (SUPABASE_ANON_KEY). Key backend (DATABASE_KEY, biasanya
    // service_role) TIDAK PERNAH dikirim. Tanpa env ini endpoint menjawab 503 supaya tidak diam-diam
    // jatuh ke key backend.
    getChannelConfig() {
        const anonKey = process.env.SUPABASE_ANON_KEY;
        if (!anonKey) {
            const err = new Error("Realtime belum dikonfigurasi (SUPABASE_ANON_KEY kosong).");
            err.status = 503;
            throw err;
        }
        if (decodeSupabaseKeyRole(anonKey) === "service_role") {
            // Jangan pernah kirim service_role ke client.
            console.error("[Realtime] SUPABASE_ANON_KEY berisi service_role key. Endpoint dimatikan.");
            const err = new Error("Realtime salah konfigurasi.");
            err.status = 503;
            throw err;
        }

        return {
            supabaseUrl: process.env.DATABASE_URL,
            supabaseKey: anonKey,
            channels: {
                likes: {
                    table: "likes",
                    events: ["INSERT", "DELETE"],
                    broadcast: true,
                },
                comments: {
                    table: "comments",
                    events: ["INSERT", "DELETE"],
                    broadcast: true,
                },
            },
        };
    },
};

export default RealtimeService;
