import express from "express";
import AgendaController from "../controllers/agendaController.js";
import authenticate, { optionalAuthenticate } from "../middlewares/authenticate.js";
import authorize from "../middlewares/authorize.js";
import validate from "../middlewares/validate.js";
import PERMISSIONS from "../constants/permissions.js";
import {
    agendaIdParamSchema,
    listAgendasQuerySchema,
    createAgendaSchema,
    updateAgendaSchema,
} from "../schemas/agendaSchema.js";

const router = express.Router();

/**
 * @swagger
 * /api/v1/agendas:
 *   get:
 *     summary: Daftar agenda
 *     description: |
 *       Publik, hanya mengembalikan agenda `published`, diurutkan menurut hari (senin..minggu) lalu jam.
 *       `status=draft` atau `status=all` hanya berlaku jika user login dan punya salah satu permission `agendas:*`;
 *       selain itu diabaikan dan hasilnya tetap `published`.
 *     tags: [Agendas]
 *     parameters:
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [published, draft, all], default: published }
 *     responses:
 *       200:
 *         description: Daftar agenda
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
 *                       title: { type: string, example: Green Living Workshop }
 *                       day: { type: string, enum: [senin, selasa, rabu, kamis, jumat, sabtu, minggu], example: kamis }
 *                       time: { type: string, description: Satu jam saja (HH:MM 24 jam), example: "10:00" }
 *                       location: { type: string, example: Zoom Meeting }
 *                       status: { type: string, enum: [draft, published] }
 *                       createdAt: { type: string, format: date-time }
 *                       updatedAt: { type: string, format: date-time }
 */
router.get("/", optionalAuthenticate, validate(listAgendasQuerySchema, "query"), AgendaController.list);

/**
 * @swagger
 * /api/v1/agendas/{id}:
 *   get:
 *     summary: Detail satu agenda
 *     description: Agenda draft hanya terlihat oleh user dengan permission `agendas:*`; selain itu 404.
 *     tags: [Agendas]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Agenda ditemukan
 *       404:
 *         description: Agenda tidak ditemukan
 */
router.get("/:id", optionalAuthenticate, validate(agendaIdParamSchema, "params"), AgendaController.getById);

/**
 * @swagger
 * /api/v1/agendas:
 *   post:
 *     summary: Buat agenda
 *     description: Butuh permission `agendas:create`.
 *     tags: [Agendas]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title, day, time, location]
 *             properties:
 *               title: { type: string, example: Green Living Workshop }
 *               day: { type: string, enum: [senin, selasa, rabu, kamis, jumat, sabtu, minggu], example: kamis }
 *               time: { type: string, description: Satu jam saja, format 24 jam HH:MM, example: "10:00" }
 *               location: { type: string, example: Zoom Meeting }
 *               status: { type: string, enum: [draft, published], default: draft }
 *     responses:
 *       201:
 *         description: Agenda dibuat
 *       400:
 *         description: Validasi gagal
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       401:
 *         description: Missing token
 *       403:
 *         description: Tidak punya permission agendas:create
 */
router.post(
    "/",
    authenticate,
    authorize(PERMISSIONS.AGENDAS_CREATE),
    validate(createAgendaSchema, "body"),
    AgendaController.create
);

/**
 * @swagger
 * /api/v1/agendas/{id}:
 *   patch:
 *     summary: Ubah agenda (termasuk publish / unpublish lewat status)
 *     description: Butuh permission `agendas:update`. Kirim hanya field yang berubah.
 *     tags: [Agendas]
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
 *               title: { type: string }
 *               day: { type: string, enum: [senin, selasa, rabu, kamis, jumat, sabtu, minggu] }
 *               time: { type: string, example: "10:00" }
 *               location: { type: string }
 *               status: { type: string, enum: [draft, published] }
 *     responses:
 *       200:
 *         description: Agenda diperbarui
 *       400:
 *         description: Validasi gagal
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       403:
 *         description: Tidak punya permission agendas:update
 *       404:
 *         description: Agenda tidak ditemukan
 */
router.patch(
    "/:id",
    authenticate,
    authorize(PERMISSIONS.AGENDAS_UPDATE),
    validate(agendaIdParamSchema, "params"),
    validate(updateAgendaSchema, "body"),
    AgendaController.update
);

/**
 * @swagger
 * /api/v1/agendas/{id}:
 *   delete:
 *     summary: Hapus agenda
 *     description: Butuh permission `agendas:delete`.
 *     tags: [Agendas]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Agenda dihapus
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "Agenda berhasil dihapus." }
 *       403:
 *         description: Tidak punya permission agendas:delete
 *       404:
 *         description: Agenda tidak ditemukan
 */
router.delete(
    "/:id",
    authenticate,
    authorize(PERMISSIONS.AGENDAS_DELETE),
    validate(agendaIdParamSchema, "params"),
    AgendaController.remove
);

export default router;