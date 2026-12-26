import express from "express";
import UserController from "../controllers/userController.js";
import authenticate, { optionalAuthenticate } from "../middlewares/authenticate.js";
import authorize from "../middlewares/authorize.js";
import RoleController from "../controllers/roleController.js";
import PERMISSIONS from "../constants/permissions.js";
import validate from "../middlewares/validate.js";
import { uploadAvatar } from "../middlewares/upload.js";
import { updateUserSchema, userIdParamSchema, getUsersQuerySchema } from "../schemas/userSchema.js";
import { assignRoleSchema } from "../schemas/roleSchema.js";

const router = express.Router();

// ── Publik ────────────────────────────────────────────────────────────────────

/**
 * @swagger
 * /api/users:
 *   get:
 *     summary: List / search users (wajib login)
 *     description: Email hanya tampil untuk pemegang izin admin; searchBy=email khusus admin (403 untuk lainnya).
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 0 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 20, maximum: 100 }
 *       - in: query
 *         name: order
 *         schema: { type: string, enum: [asc, desc], default: desc }
 *       - in: query
 *         name: orderBy
 *         schema: { type: string, enum: [created_at, username, last_login], default: created_at }
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *       - in: query
 *         name: searchBy
 *         schema: { type: string, enum: [username, email], default: username }
 *     responses:
 *       200:
 *         description: Paginated list of users
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/PaginatedUsersResponse' }
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
// GET /api/users
// optionalAuthenticate: tetap publik, tapi pemegang users:read:inactive ikut melihat user non-aktif.
// Wajib login (G7): daftar user tidak lagi publik. Email hanya terlihat oleh admin.
router.get("/", authenticate, validate(getUsersQuerySchema, "query"), UserController.getAll);

/**
 * @swagger
 * /api/users/{id}:
 *   get:
 *     summary: Get a user by ID
 *     tags: [Users]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: User found
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/User' }
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       404:
 *         description: User not found
 */
// GET /api/users/:id
// optionalAuthenticate: profil tetap publik; email hanya untuk pemilik akun / admin.
router.get("/:id", optionalAuthenticate, validate(userIdParamSchema, "params"), UserController.getById);

// ── Butuh JWT (self atau admin, dicek di service) ────────────────────────────

/**
 * @swagger
 * /api/users/{id}:
 *   patch:
 *     summary: Update a user
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     description: |
 *       Kirim JSON (tanpa foto) ATAU multipart/form-data (bisa sekaligus ganti foto lewat field `avatar`).
 *       Foto profil tidak bisa diubah lewat `avatar_url`; pakai upload atau DELETE /api/users/{id}/avatar.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/UpdateUserInput' }
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               username: { type: string }
 *               full_name: { type: string, maxLength: 100, description: "Nama lengkap; kosongkan untuk menghapus" }
 *               bio: { type: string }
 *               place_id: { type: string }
 *               avatar: { type: string, format: binary, description: "jpg/png/webp, maks 2 MB" }
 *     responses:
 *       200:
 *         description: Updated user
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/User' }
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Not allowed to update this user
 *       404:
 *         description: User not found
 *       409:
 *         description: username conflict
 */
// PATCH /api/users/:id
router.patch(
    "/:id",
    authenticate,
    validate(userIdParamSchema, "params"),
    uploadAvatar, // opsional: JSON biasa tetap diterima; multipart + field `avatar` sekaligus ganti foto
    validate(updateUserSchema, "body"),
    UserController.update
);

/**
 * @swagger
 * /api/users/{id}/avatar:
 *   post:
 *     summary: Upload / ganti foto profil (pemilik akun atau admin)
 *     description: Panggil lagi untuk mengganti foto. Gambar di-crop persegi 512x512, dikonversi WebP, disimpan di Supabase Storage; foto lama dihapus. File di atas 2 MB ditolak langsung (413) sebelum diproses.
 *     tags: [Users]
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
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [avatar]
 *             properties:
 *               avatar: { type: string, format: binary, description: "jpg/png/webp, maks 2 MB" }
 *     responses:
 *       200:
 *         description: User terbaru dengan avatar_url baru
 *       400:
 *         description: File tidak ada / format salah / bukan gambar valid
 *       403:
 *         description: Bukan pemilik akun
 *       413:
 *         description: Ukuran file lebih dari 2 MB
 */
router.post("/:id/avatar", authenticate, validate(userIdParamSchema, "params"), uploadAvatar, UserController.uploadAvatar);

/**
 * @swagger
 * /api/users/{id}/avatar:
 *   delete:
 *     summary: Hapus foto profil (pemilik akun atau admin)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Foto dihapus; mengembalikan user dengan avatar_url null
 *       403:
 *         description: Bukan pemilik akun
 */
router.delete("/:id/avatar", authenticate, validate(userIdParamSchema, "params"), UserController.removeAvatar);

/**
 * @swagger
 * /api/users/{id}:
 *   delete:
 *     summary: Delete a user (hard delete, cascades to related rows)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: User deleted
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "User berhasil dihapus." }
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Not allowed to delete this user
 *       404:
 *         description: User not found
 */
// DELETE /api/users/:id
router.delete("/:id", authenticate, validate(userIdParamSchema, "params"), UserController.remove);

/**
 * @swagger
 * /api/users/{id}/role:
 *   put:
 *     summary: Ubah role seorang user
 *     description: Butuh permission `users:assign_role`. Superadmin terakhir tidak dapat diturunkan.
 *     tags: [Users]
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
 *             required: [role_id]
 *             properties:
 *               role_id: { type: integer, example: 2 }
 *     responses:
 *       200:
 *         description: Role user diubah
 *       401:
 *         description: Missing or invalid token
 *       403:
 *         description: Tidak punya permission users:assign_role
 *       404:
 *         description: User atau role tidak ditemukan
 *       409:
 *         description: Tidak dapat menurunkan superadmin terakhir
 */
// PUT /api/users/:id/role
router.put(
    "/:id/role",
    authenticate,
    authorize(PERMISSIONS.USERS_ASSIGN_ROLE),
    validate(userIdParamSchema, "params"),
    validate(assignRoleSchema, "body"),
    RoleController.assignToUser
);

export default router;