import FaqModel from "../models/faqModel.js";

function httpError(status, message) {
    const err = new Error(message);
    err.status = status;
    return err;
}

function formatFaq(row) {
    return {
        id: row.id,
        question: row.question,
        answer: row.answer,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}

const FaqService = {
    // Mengembalikan daftar + ringkasan untuk kartu "Total Questions" dan "Last Updated".
    async listFaqs() {
        const rows = await FaqModel.getAll();
        const items = rows.map(formatFaq);

        const lastUpdated = items.reduce(
            (latest, item) => (latest === null || item.updatedAt > latest ? item.updatedAt : latest),
            null
        );

        return { items, total: items.length, lastUpdated };
    },

    async createFaq({ question, answer }) {
        const row = await FaqModel.create({ question, answer });
        return formatFaq(row);
    },

    async updateFaq(id, { question, answer }) {
        const fields = {};
        if (question !== undefined) fields.question = question;
        if (answer !== undefined) fields.answer = answer;

        const row = await FaqModel.update(id, fields);
        if (!row) throw httpError(404, "FAQ tidak ditemukan.");
        return formatFaq(row);
    },

    async deleteFaq(id) {
        const deleted = await FaqModel.remove(id);
        if (!deleted) throw httpError(404, "FAQ tidak ditemukan.");
    },
};

export default FaqService;