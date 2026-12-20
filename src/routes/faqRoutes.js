import express from "express";
import FaqController from "../controllers/faqController.js";
import authenticate from "../middlewares/authenticate.js";
import authorize from "../middlewares/authorize.js";
import PERMISSIONS from "../constants/permissions.js";
import validate from "../middlewares/validate.js";
import { faqIdParamSchema, createFaqSchema, updateFaqSchema } from "../schemas/faqSchema.js";

const router = express.Router();

// GET publik (FAQ tampil di Beranda untuk pengunjung). Tulis butuh permission faqs:manage.
const manage = [authenticate, authorize(PERMISSIONS.FAQS_MANAGE)];

/**
 * @swagger
 * /api/v1/faqs:
 *   get:
 *     summary: Daftar FAQ (publik)
 *     description: Publik, tanpa login. `meta` dipakai untuk kartu Total Questions dan Last Updated.
 *     tags: [FAQs]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Daftar FAQ
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id: { type: string, format: uuid }
 *                       question: { type: string }
 *                       answer: { type: string }
 *                       createdAt: { type: string, format: date-time }
 *                       updatedAt: { type: string, format: date-time }
 *                 meta:
 *                   type: object
 *                   properties:
 *                     total: { type: integer, example: 2 }
 *                     lastUpdated: { type: string, format: date-time, nullable: true }
 *       401:
 *         description: Missing token
 *       403:
 *         description: Token tidak valid, atau tidak punya permission faqs:manage
 */
router.get("/", FaqController.list);

/**
 * @swagger
 * /api/v1/faqs:
 *   post:
 *     summary: Tambah FAQ (admin)
 *     tags: [FAQs]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [question, answer]
 *             properties:
 *               question: { type: string, minLength: 3, maxLength: 300 }
 *               answer: { type: string, minLength: 3, maxLength: 5000 }
 *     responses:
 *       201:
 *         description: FAQ ditambahkan
 *       400:
 *         description: Validasi gagal
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       401:
 *         description: Missing token
 *       403:
 *         description: Token tidak valid, atau tidak punya permission faqs:manage
 */
router.post("/", ...manage, validate(createFaqSchema, "body"), FaqController.create);

/**
 * @swagger
 * /api/v1/faqs/{id}:
 *   patch:
 *     summary: Ubah FAQ (admin)
 *     description: Untuk tombol Save Changes. Kirim hanya field yang berubah.
 *     tags: [FAQs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               question: { type: string, minLength: 3, maxLength: 300 }
 *               answer: { type: string, minLength: 3, maxLength: 5000 }
 *     responses:
 *       200:
 *         description: FAQ diperbarui
 *       400:
 *         description: Validasi gagal
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       403:
 *         description: Token tidak valid, atau tidak punya permission faqs:manage
 *       404:
 *         description: FAQ tidak ditemukan
 */
router.patch("/:id", ...manage, validate(faqIdParamSchema, "params"), validate(updateFaqSchema, "body"), FaqController.update);

/**
 * @swagger
 * /api/v1/faqs/{id}:
 *   delete:
 *     summary: Hapus FAQ (admin)
 *     tags: [FAQs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: FAQ dihapus
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "FAQ berhasil dihapus." }
 *       403:
 *         description: Token tidak valid, atau tidak punya permission faqs:manage
 *       404:
 *         description: FAQ tidak ditemukan
 */
router.delete("/:id", ...manage, validate(faqIdParamSchema, "params"), FaqController.remove);

export default router;