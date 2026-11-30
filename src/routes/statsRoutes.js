import express from "express";
import StatsController from "../controllers/statsController.js";
import authenticate from "../middlewares/authenticate.js";
import requireRoleId from "../middlewares/requireRoleId.js";
import { ADMIN_ROLE_ID } from "../constants/roles.js";

const router = express.Router();

/**
 * @swagger
 * /api/v1/stats/users:
 *   get:
 *     summary: Jumlah user
 *     description: Hanya bisa diakses user yang login dengan `role_id` = 1.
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
 *         description: Token tidak valid, atau role bukan id 1
 */
router.get("/users", authenticate, requireRoleId(ADMIN_ROLE_ID), StatsController.userCount);

/**
 * @swagger
 * /api/v1/stats/overview:
 *   get:
 *     summary: Ringkasan jumlah user, posting, dan komentar (seluruh user)
 *     description: Hanya bisa diakses user yang login dengan `role_id` = 1.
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
 *         description: Token tidak valid, atau role bukan id 1
 */
router.get("/overview", authenticate, requireRoleId(ADMIN_ROLE_ID), StatsController.overview);

export default router;