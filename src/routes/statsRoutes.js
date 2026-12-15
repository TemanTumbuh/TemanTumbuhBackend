import express from "express";
import StatsController from "../controllers/statsController.js";
import authenticate from "../middlewares/authenticate.js";
import authorize from "../middlewares/authorize.js";
import PERMISSIONS from "../constants/permissions.js";

const router = express.Router();

/**
 * @swagger
 * /api/v1/stats/users:
 *   get:
 *     summary: Jumlah user
 *     description: Hanya bisa diakses user yang login dengan permission `stats:read`.
 *     tags: [Stats]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Jumlah user
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: object
 *                   properties:
 *                     total: { type: integer, example: 120 }
 *                     active: { type: integer, example: 110 }
 *                     inactive: { type: integer, example: 10 }
 *       401:
 *         description: Missing token
 *       403:
 *         description: Tidak punya izin, atau permission stats:read tidak dimiliki
 */
router.get("/users", authenticate, authorize(PERMISSIONS.STATS_READ), StatsController.userCount);

/**
 * @swagger
 * /api/v1/stats/overview:
 *   get:
 *     summary: Ringkasan jumlah user, posting, dan komentar (seluruh user)
 *     description: Hanya bisa diakses user yang login dengan permission `stats:read`.
 *     tags: [Stats]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Ringkasan global
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: object
 *                   properties:
 *                     users:
 *                       type: object
 *                       properties:
 *                         total: { type: integer, example: 120 }
 *                         active: { type: integer, example: 110 }
 *                         inactive: { type: integer, example: 10 }
 *                     posts: { type: integer, example: 540 }
 *                     comments: { type: integer, example: 1830 }
 *       401:
 *         description: Missing token
 *       403:
 *         description: Tidak punya izin, atau permission stats:read tidak dimiliki
 */
router.get("/overview", authenticate, authorize(PERMISSIONS.STATS_READ), StatsController.overview);

export default router;