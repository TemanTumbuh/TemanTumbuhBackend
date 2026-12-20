import { z } from "zod";

const uuidSchema = z.string().uuid();

// categoryId di postService.js (formatCategoryId) menerima "", "null", "undefined"
// sebagai representasi null - direplikasi di sini supaya perilaku persis sama.
const categoryIdInputSchema = z
    .string()
    .optional()
    .refine(
        (val) => {
            if (val === undefined) return true;
            const trimmed = val.trim();
            if (trimmed === "" || trimmed === "null" || trimmed === "undefined") return true;
            return uuidSchema.safeParse(trimmed).success;
        },
        { message: "categoryId harus berupa UUID yang valid." }
    );

// limit: postService.js melakukan Math.min(parseInt(limit) || 20, 50) sendiri -
// jadi apapun yang dikirim (termasuk non-angka) tidak boleh ditolak di sini,
// cukup dipastikan bertipe string supaya parseInt() di service tetap jalan seperti semula.
const limitInputSchema = z.union([z.string(), z.number()]).optional();

// ---- GET /api/v1/posts ----
const listPostsQuerySchema = z.object({
    limit: limitInputSchema,
    cursor: uuidSchema.optional(),
    categoryId: categoryIdInputSchema,
    userId: uuidSchema.optional(), // N7: riwayat post satu user (profil)
});

// ---- GET /api/v1/posts/:id, PATCH /api/v1/posts/:id, DELETE /api/v1/posts/:id ----
const postIdParamSchema = z.object({
    id: uuidSchema,
});

// content: tidak ada batas panjang di postService.js saat ini, jadi tidak ditambahkan
// max() di sini supaya tidak menolak request yang sebelumnya valid.

// ---- POST /api/v1/posts (multipart/form-data - body divalidasi setelah multer parse) ----
const createPostSchema = z.object({
    content: z.string().optional(),
    categoryId: categoryIdInputSchema,
});

// ---- PATCH /api/v1/posts/:id ----
// Form multipart hanya mengirim string: removeMediaIds boleh berupa field berulang
// (removeMediaIds=a&removeMediaIds=b), "a,b", atau JSON '["a","b"]'. Request JSON biasa memakai array.
const idListSchema = z.preprocess((v) => {
    if (v === undefined || v === null || v === "") return undefined;
    if (Array.isArray(v)) return v;
    if (typeof v === "string") {
        const s = v.trim();
        if (s.startsWith("[")) {
            try {
                return JSON.parse(s);
            } catch {
                return v;
            }
        }
        return s.split(",").map((x) => x.trim()).filter(Boolean);
    }
    return v;
}, z.array(uuidSchema).max(3).optional());

const updatePostSchema = z.object({
    content: z.string().nullable().optional(),
    categoryId: categoryIdInputSchema,
    removeMediaIds: idListSchema,
});

// ---- DELETE /api/v1/posts/:id/comments/:commentId ----
// Wajib mencantumkan commentId: validate() mengganti req.params dengan hasil parse Zod, dan Zod
// membuang key yang tidak ada di schema. Dengan schema yang hanya berisi `id`, commentId hilang
// (undefined) dan sampai ke query DB sebagai "undefined".
const commentParamSchema = z.object({
    id: uuidSchema,
    commentId: uuidSchema,
});

// ---- DELETE /api/v1/posts/:id/media/:mediaId ----
const postMediaParamSchema = z.object({
    id: uuidSchema,
    mediaId: uuidSchema,
});

// ---- PUT /api/v1/posts/:id/media/order ----
const reorderMediaSchema = z.object({
    order: z.array(uuidSchema).min(1).max(3),
});

// ---- POST /api/v1/posts/:id/comments ----
const createCommentSchema = z.object({
    content: z.string().min(1, "Komentar tidak boleh kosong.").max(1000, "Komentar maksimal 1000 karakter."),
    // N17: balas komentar. Harus komentar tingkat atas di post yang sama (satu tingkat saja).
    parentId: uuidSchema.nullable().optional(),
});

// ---- GET /api/v1/posts/:id/comments ----
// Tanpa parentId: komentar tingkat atas (dengan repliesCount). Dengan parentId: balasan komentar itu.
const listCommentsQuerySchema = z.object({
    limit: limitInputSchema,
    cursor: uuidSchema.optional(),
    parentId: uuidSchema.optional(),
});

export {
    listPostsQuerySchema,
    postIdParamSchema,
    postMediaParamSchema,
    commentParamSchema,
    createPostSchema,
    updatePostSchema,
    reorderMediaSchema,
    createCommentSchema,
    listCommentsQuerySchema,
};