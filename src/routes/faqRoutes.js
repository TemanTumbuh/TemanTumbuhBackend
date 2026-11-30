import express from "express";
import FaqController from "../controllers/faqController.js";
import authenticate from "../middlewares/authenticate.js";
import requireRoleId from "../middlewares/requireRoleId.js";
import validate from "../middlewares/validate.js";
import { ADMIN_ROLE_ID } from "../constants/roles.js";
import { faqIdParamSchema, createFaqSchema, updateFaqSchema } from "../schemas/faqSchema.js";

const router = express.Router();

// Seluruh endpoint FAQ hanya untuk admin (role id 1).
router.use(authenticate, requireRoleId(ADMIN_ROLE_ID));

/**
 * @swagger
 * /api/v1/faqs:
 *   get:
 *     summary: Daftar FAQ (admin)
 *     description: Hanya bisa diakses user yang login dengan `role_id` = 1. `meta` dipakai untuk kartu Total Questions dan Last Updated.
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
 *         description: Token tidak valid, atau role bukan id 1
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
 *         description: Token tidak valid, atau role bukan id 1
 */
router.post("/", validate(createFaqSchema, "body"), FaqController.create);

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
 *         description: Token tidak valid, atau role bukan id 1
 *       404:
 *         description: FAQ tidak ditemukan
 */
router.patch("/:id", validate(faqIdParamSchema, "params"), validate(updateFaqSchema, "body"), FaqController.update);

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
 *       403:
 *         description: Token tidak valid, atau role bukan id 1
 *       404:
 *         description: FAQ tidak ditemukan
 */
router.delete("/:id", validate(faqIdParamSchema, "params"), FaqController.remove);

export default router;