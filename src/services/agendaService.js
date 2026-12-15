import AgendaModel from "../models/agendaModel.js";
import PERMISSIONS from "../constants/permissions.js";
import { can } from "../utils/rbac.js";
import { DAYS } from "../schemas/agendaSchema.js";

function httpError(status, message) {
    const err = new Error(message);
    err.status = status;
    return err;
}

// Postgres mengembalikan TIME sebagai "10:00:00" -> dipotong jadi "10:00".
const toHHMM = (value) => String(value).slice(0, 5);

function formatAgenda(row) {
    return {
        id: row.id,
        title: row.title,
        day: row.day,
        time: toHHMM(row.event_time),
        endTime: row.end_time ? toHHMM(row.end_time) : null,
        location: row.location,
        description: row.description ?? null,
        joinUrl: row.join_url ?? null,
        status: row.status,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}

// Urut: hari (senin..minggu), lalu jam, lalu waktu dibuat.
function compareAgenda(a, b) {
    return (
        DAYS.indexOf(a.day) - DAYS.indexOf(b.day) ||
        a.time.localeCompare(b.time) ||
        a.createdAt.localeCompare(b.createdAt)
    );
}

// Pengelola agenda = punya salah satu permission agendas:*. Hanya mereka yang boleh melihat draft.
function canManage(user) {
    return (
        can(user, PERMISSIONS.AGENDAS_CREATE) ||
        can(user, PERMISSIONS.AGENDAS_UPDATE) ||
        can(user, PERMISSIONS.AGENDAS_DELETE)
    );
}

const AgendaService = {
    // Publik hanya melihat agenda published. Pengelola bisa meminta status=draft atau status=all.
    async listAgendas({ status = "published" } = {}, reqUser = null) {
        const effectiveStatus = canManage(reqUser) ? status : "published";
        const rows = await AgendaModel.getAll({ status: effectiveStatus });
        return rows.map(formatAgenda).sort(compareAgenda);
    },

    async getAgenda(id, reqUser = null) {
        const row = await AgendaModel.getById(id);
        // Draft disembunyikan dari publik dengan 404 (bukan 403) agar keberadaannya tidak bocor.
        if (!row || (row.status !== "published" && !canManage(reqUser))) {
            throw httpError(404, "Agenda tidak ditemukan.");
        }
        return formatAgenda(row);
    },

    async createAgenda({ title, day, time, endTime, location, description, joinUrl, status }, reqUser) {
        const row = await AgendaModel.create({
            title, day, time, endTime, location, description, joinUrl, status, createdBy: reqUser.id,
        });
        return formatAgenda(row);
    },

    async updateAgenda(id, body) {
        const fields = {};
        if (body.title !== undefined) fields.title = body.title;
        if (body.day !== undefined) fields.day = body.day;
        if (body.time !== undefined) fields.event_time = body.time;
        if (body.endTime !== undefined) fields.end_time = body.endTime;
        if (body.location !== undefined) fields.location = body.location;
        if (body.description !== undefined) fields.description = body.description;
        if (body.joinUrl !== undefined) fields.join_url = body.joinUrl;
        if (body.status !== undefined) fields.status = body.status;

        if (fields.end_time || fields.event_time) {
            const current = await AgendaModel.getById(id);
            if (!current) throw httpError(404, "Agenda tidak ditemukan.");
            const start = fields.event_time ?? toHHMM(current.event_time);
            const end = fields.end_time === undefined ? (current.end_time ? toHHMM(current.end_time) : null) : fields.end_time;
            if (end && end <= start) throw httpError(400, "endTime harus lebih besar dari time.");
        }

        const row = await AgendaModel.update(id, fields);
        if (!row) throw httpError(404, "Agenda tidak ditemukan.");
        return formatAgenda(row);
    },

    async deleteAgenda(id) {
        const deleted = await AgendaModel.remove(id);
        if (!deleted) throw httpError(404, "Agenda tidak ditemukan.");
    },
};

export default AgendaService;