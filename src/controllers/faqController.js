import FaqService from "../services/faqService.js";

function handleError(res, err, tag) {
    if (!err.status) console.error(`[${tag}]`, err);
    return res.status(err.status ?? 500).json({ success: false, message: err.message ?? "Internal server error" });
}

const FaqController = {
    // GET /api/v1/faqs
    async list(req, res) {
        try {
            const { items, total, lastUpdated } = await FaqService.listFaqs();
            return res.status(200).json({ success: true, data: items, meta: { total, lastUpdated } });
        } catch (err) {
            return handleError(res, err, "FaqController.list");
        }
    },

    // POST /api/v1/faqs
    async create(req, res) {
        try {
            const data = await FaqService.createFaq(req.body);
            return res.status(201).json({ success: true, message: "FAQ berhasil ditambahkan.", data });
        } catch (err) {
            return handleError(res, err, "FaqController.create");
        }
    },

    // PATCH /api/v1/faqs/:id
    async update(req, res) {
        try {
            const data = await FaqService.updateFaq(req.params.id, req.body);
            return res.status(200).json({ success: true, message: "FAQ berhasil diperbarui.", data });
        } catch (err) {
            return handleError(res, err, "FaqController.update");
        }
    },

    // DELETE /api/v1/faqs/:id
    async remove(req, res) {
        try {
            await FaqService.deleteFaq(req.params.id);
            return res.status(200).json({ success: true, message: "FAQ berhasil dihapus." });
        } catch (err) {
            return handleError(res, err, "FaqController.remove");
        }
    },
};

export default FaqController;