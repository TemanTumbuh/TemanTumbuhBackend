import express from "express";
import StatsController from "../controllers/statsController.js";
import { optionalAuthenticate } from "../middlewares/authenticate.js";
import validate from "../middlewares/validate.js";
import { userIdParamSchema } from "../schemas/userSchema.js";

const router = express.Router();

/**
 * @swagger
 * /api/users/{id}/stats:
 *   get:
 *     summary: Jumlah posting (dan komentar) milik satu user
 *     description: |
 *       Publik untuk `postsCount`.
 *       `commentsCount` hanya muncul jika yang mengakses adalah pemilik akun atau user dengan `role_id` = 1;
 *       selain itu key `commentsCount` tidak dikirim. Kirim token jika ingin dikenali sebagai pemilik/admin.
 *     tags: [Users]
 *     security:
 *       - {}
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Statistik user
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: object
 *                   properties:
 *                     userId: { type: string, format: uuid }
 *                     postsCount: { type: integer, example: 12 }
 *                     commentsCount: { type: integer, example: 40, description: Hanya untuk pemilik akun / admin }
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       404:
 *         description: User tidak ditemukan
 */
router.get("/:id/stats", optionalAuthenticate, validate(userIdParamSchema, "params"), StatsController.userStats);

export default router;