import AgendaService from "../services/agendaService.js";

function handleError(res, err, tag) {
    if (!err.status) console.error(`[${tag}]`, err);
    return res.status(err.status ?? 500).json({ success: false, message: err.message ?? "Internal server error" });
}

const AgendaController = {
    // GET /api/v1/agendas
    async list(req, res) {
        try {
            const data = await AgendaService.listAgendas(req.query, req.user);
            return res.status(200).json({ success: true, data });
        } catch (err) {
            return handleError(res, err, "AgendaController.list");
        }
    },

    // GET /api/v1/agendas/:id
    async getById(req, res) {
        try {
            const data = await AgendaService.getAgenda(req.params.id, req.user);
            return res.status(200).json({ success: true, data });
        } catch (err) {
            return handleError(res, err, "AgendaController.getById");
        }
    },

    // POST /api/v1/agendas
    async create(req, res) {
        try {
            const data = await AgendaService.createAgenda(req.body, req.user);
            return res.status(201).json({ success: true, message: "Agenda berhasil dibuat.", data });
        } catch (err) {
            return handleError(res, err, "AgendaController.create");
        }
    },

    // PATCH /api/v1/agendas/:id
    async update(req, res) {
        try {
            const data = await AgendaService.updateAgenda(req.params.id, req.body);
            return res.status(200).json({ success: true, message: "Agenda berhasil diperbarui.", data });
        } catch (err) {
            return handleError(res, err, "AgendaController.update");
        }
    },

    // DELETE /api/v1/agendas/:id
    async remove(req, res) {
        try {
            await AgendaService.deleteAgenda(req.params.id);
            return res.status(200).json({ success: true, message: "Agenda berhasil dihapus." });
        } catch (err) {
            return handleError(res, err, "AgendaController.remove");
        }
    },
};

export default AgendaController;