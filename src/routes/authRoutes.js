import express from "express";
import AuthController from "../controllers/authController.js";
import authenticate from "../middlewares/authenticate.js";
import validate from "../middlewares/validate.js";
import {
    registerSchema,
    loginSchema,
    refreshTokenBodySchema,
    googleCallbackQuerySchema,
    exchangeCodeSchema,
    forgotPasswordSchema,
    resetPasswordSchema,
    verifyResetTokenSchema,
} from "../schemas/authSchema.js";
import limiters from "../middlewares/rateLimit.js";

const router = express.Router();

/**
 * @swagger
 * /auth/register:
 *   post:
 *     summary: Register a new user (email/password) and auto-login
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [username, email, password, confirmPassword]
 *             properties:
 *               username: { type: string, minLength: 3, maxLength: 50 }
 *               full_name: { type: string, maxLength: 100, description: "Opsional. Boleh dikosongkan saat register; bisa diisi/diubah lewat edit profil." }
 *               email: { type: string, format: email }
 *               password: { type: string, minLength: 8, maxLength: 72 }
 *               confirmPassword: { type: string, minLength: 8, maxLength: 72 }
 *     responses:
 *       201:
 *         description: Registered and logged in
 *       400:
 *         description: Validation error
 *       409:
 *         description: Email or username already exists
 */
router.post("/register", limiters.register, validate(registerSchema, "body"), AuthController.register);

/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: Login with email and password
 *     description: Satu akun boleh login di banyak perangkat sekaligus; setiap login membuka sesi sendiri (refresh token sendiri). POST /auth/logout hanya mengakhiri sesi perangkat itu, POST /auth/logout-all mengakhiri semua. Rate limit 10 percobaan / 15 menit per IP.
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email: { type: string, format: email }
 *               password: { type: string }
 *     responses:
 *       200:
 *         description: Login success, returns accessToken + refreshToken
 *       400:
 *         description: Validation error
 *       401:
 *         description: Invalid credentials, or account uses another provider
 */
router.post("/login", limiters.login, validate(loginSchema, "body"), AuthController.login);

/**
 * @swagger
 * /auth/refresh:
 *   post:
 *     summary: Exchange a refresh token for a new access + refresh token pair (rotation)
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [refreshToken]
 *             properties:
 *               refreshToken: { type: string }
 *     responses:
 *       200:
 *         description: New access + refresh token
 *       400:
 *         description: Validation error
 *       401:
 *         description: Refresh token invalid, revoked, or expired
 */
router.post("/refresh", limiters.refresh, validate(refreshTokenBodySchema, "body"), AuthController.refresh);

/**
 * @swagger
 * /auth/logout:
 *   post:
 *     summary: Revoke a refresh token
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [refreshToken]
 *             properties:
 *               refreshToken: { type: string }
 *     responses:
 *       200:
 *         description: Logged out
 *       400:
 *         description: Validation error
 */
router.post("/logout", validate(refreshTokenBodySchema, "body"), AuthController.logout);

/**
 * @swagger
 * /auth/me:
 *   get:
 *     summary: Current authenticated user
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Current user
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data: { $ref: '#/components/schemas/User' }
 *       401:
 *         description: Missing or invalid access token
 */
router.get("/me", authenticate, AuthController.me);

/**
 * @swagger
 * /auth/google:
 *   get:
 *     summary: Redirect to Google's OAuth consent screen
 *     tags: [Auth]
 *     responses:
 *       302:
 *         description: Redirect to Google
 */
router.get("/google", AuthController.googleRedirect);

/**
 * @swagger
 * /auth/callback:
 *   get:
 *     summary: Google OAuth callback - verifies state + code, issues a one-time exchange code, redirects to frontend
 *     tags: [Auth]
 *     parameters:
 *       - in: query
 *         name: code
 *         required: true
 *         schema: { type: string }
 *       - in: query
 *         name: state
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       302:
 *         description: Redirect to FRONTEND_REDIRECT_URL with ?code=... (or ?error=... on failure)
 */
router.get("/callback", validate(googleCallbackQuerySchema, "query"), AuthController.googleCallback);

/**
 * @swagger
 * /auth/exchange:
 *   post:
 *     summary: Exchange a one-time OAuth code (from the Google redirect) for real tokens
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [code]
 *             properties:
 *               code: { type: string }
 *     responses:
 *       200:
 *         description: Access + refresh token
 *       401:
 *         description: Code invalid, already used, or expired
 */
router.post("/exchange", limiters.exchange, validate(exchangeCodeSchema, "body"), AuthController.exchange);

/**
 * @swagger
 * /auth/logout-all:
 *   post:
 *     summary: Keluar dari semua perangkat (cabut semua refresh token)
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Semua sesi dicabut
 */
router.post("/logout-all", authenticate, AuthController.logoutAll);

/**
 * @swagger
 * /auth/forgot-password:
 *   post:
 *     summary: Minta tautan reset kata sandi
 *     description: Selalu membalas 200 agar tidak membocorkan apakah email terdaftar. Rate limit 5/jam per IP.
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email: { type: string, format: email }
 *     responses:
 *       200:
 *         description: Permintaan diterima
 *       429:
 *         description: Terlalu banyak percobaan
 */
router.post("/forgot-password", limiters.forgotPassword, validate(forgotPasswordSchema, "body"), AuthController.forgotPassword);

/**
 * @swagger
 * /auth/reset-password/verify:
 *   post:
 *     summary: Cek apakah token reset masih valid
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token]
 *             properties:
 *               token: { type: string }
 *     responses:
 *       200:
 *         description: Token valid
 *       400:
 *         description: Token tidak valid / kedaluwarsa
 */
router.post("/reset-password/verify", limiters.resetPassword, validate(verifyResetTokenSchema, "body"), AuthController.verifyResetToken);

/**
 * @swagger
 * /auth/reset-password:
 *   post:
 *     summary: Set kata sandi baru memakai token reset
 *     description: Token sekali pakai. Semua refresh token user dicabut setelah berhasil.
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token, password]
 *             properties:
 *               token: { type: string }
 *               password: { type: string, minLength: 8, maxLength: 72 }
 *     responses:
 *       200:
 *         description: Kata sandi diubah
 *       400:
 *         description: Token tidak valid / kedaluwarsa
 */
router.post("/reset-password", limiters.resetPassword, validate(resetPasswordSchema, "body"), AuthController.resetPassword);

export default router;