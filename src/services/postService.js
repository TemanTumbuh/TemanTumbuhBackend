import crypto from "crypto";
import PostModel from "../models/postModel.js";
import LikeModel from "../models/likeModel.js";
import CategoryService from "./categoryService.js";
import MediaService from "./mediaService.js";
import PERMISSIONS from "../constants/permissions.js";
import { can } from "../utils/rbac.js";

// Mapping raw DB row → camelCase JSON
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Validasi dan format categoryId.
// Mengembalikan null jika string kosong atau tidak dikirim.
// Melempar error 400 jika format UUID tidak valid.
function formatCategoryId(val) {
    if (val === undefined || val === null) return null;
    const str = String(val).trim();
    if (str === "" || str === "null" || str === "undefined") return null;
    if (!UUID_REGEX.test(str)) {
        const err = new Error("categoryId harus berupa UUID yang valid.");
        err.status = 400;
        throw err;
    }
    return str;
}

const MAX_MEDIA_PER_POST = 3;

function httpError(status, message) {
    const err = new Error(message);
    err.status = status;
    return err;
}

// Ambil post + pastikan requester pemilik dan punya posts:update:own.
async function loadEditablePost(id, reqUser) {
    const post = await PostModel.getById(id);
    if (!post) throw httpError(404, "Post tidak ditemukan.");
    if (post.user_id !== reqUser.id || !can(reqUser, PERMISSIONS.POSTS_UPDATE_OWN)) {
        throw httpError(403, "Tidak diizinkan mengubah post ini.");
    }
    return post;
}

// Best-effort, tidak ditunggu. URL non-Storage (data lama) dilewati otomatis.
function deleteMediaFiles(urls) {
    for (const url of urls) MediaService.deleteByUrl(url);
}

// Mapping raw DB row → camelCase JSON. likedByMe = status like milik viewer (false jika anonim).
function formatPost(row, likedByMe = false) {
    return {
        id: row.id,
        content: row.content,
        isPinned: row.is_pinned,
        createdAt: row.created_at,
        updatedAt: row.updated_at ?? null,
        category: row.categories
            ? {
                id: row.categories.id,
                name: row.categories.name,
                slug: row.categories.slug,
            }
            : null,
        author: row.users
            ? {
                id: row.users.id,
                username: row.users.username,
                avatarUrl: row.users.avatar_url,
            }
            : null,
        media: (row.post_media ?? [])
            .sort((a, b) => a.sort_order - b.sort_order)
            .map((m) => ({
                id: m.id,
                mediaUrl: m.media_url,
                mediaType: m.media_type,
                sortOrder: m.sort_order,
            })),
        likedByMe,
        likesCount: row.likes?.[0]?.count ?? 0,
        commentsCount: row.comments?.[0]?.count ?? 0,
    };
}

const PostService = {
    // TEMAN-31: GET semua post (feed publik, cursor-based).
    async getAllPosts({ limit, cursor, categoryId, userId, viewerId } = {}) {
        const parsedLimit = Math.min(parseInt(limit) || 20, 50);
        const cleanCategoryId = categoryId ? formatCategoryId(categoryId) : null;
        const posts = await PostModel.getAll({ limit: parsedLimit + 1, cursor, categoryId: cleanCategoryId, userId });

        const hasMore = posts.length > parsedLimit;
        const items = hasMore ? posts.slice(0, parsedLimit) : posts;
        const nextCursor = hasMore ? items[items.length - 1].id : null;

        const liked = await LikeModel.findLikedPostIds(viewerId, items.map((p) => p.id));

        return {
            posts: items.map((p) => formatPost(p, liked.has(p.id))),
            nextCursor,
        };
    },

    // TEMAN-31: GET satu post by ID.
    async getPostById(id, viewerId) {
        const post = await PostModel.getById(id);
        if (!post) {
            const err = new Error("Post tidak ditemukan.");
            err.status = 404;
            throw err;
        }
        const liked = await LikeModel.findLikedPostIds(viewerId, [post.id]);
        return formatPost(post, liked.has(post.id));
    },

    // TEMAN-31: DELETE post.
    // - Owner bisa hapus miliknya sendiri (posts:delete:own).
    // - Pemegang posts:delete:any bisa hapus semua.
    async deletePost(id, reqUser) {
        const post = await PostModel.getById(id);
        if (!post) {
            const err = new Error("Post tidak ditemukan.");
            err.status = 404;
            throw err;
        }

        const isOwner = post.user_id === reqUser.id;
        const allowed =
            (isOwner && can(reqUser, PERMISSIONS.POSTS_DELETE_OWN)) || can(reqUser, PERMISSIONS.POSTS_DELETE_ANY);

        if (!allowed) {
            const err = new Error("Tidak diizinkan menghapus post ini.");
            err.status = 403;
            throw err;
        }

        // Ambil media URLs sebelum delete dari DB
        const mediaList = await PostModel.getMediaByPostId(id);

        // Hapus dari DB (cascade ke post_media)
        await PostModel.remove(id);

        // Hapus dari Storage (async best-effort, tidak perlu ditunggu)
        deleteMediaFiles(mediaList.map((m) => m.media_url));
    },


    // PATCH update post (hanya owner): teks, kategori, DAN gambar dalam satu request.
    //   content / categoryId : opsional (tidak dikirim = tidak berubah)
    //   removeMediaIds       : id gambar lama yang dibuang
    //   files                : gambar baru (diupload, ditambahkan di akhir urutan)
    // Hasil akhir maksimal 3 gambar, dan post harus punya teks atau minimal satu gambar.
    // Urutan operasi dirancang agar kegagalan di tengah tidak menghilangkan gambar lama:
    // upload baru -> insert baris baru -> update teks/kategori -> baru hapus gambar lama.
    async updatePost(id, { content, categoryId, removeMediaIds = [], files = [] }, reqUser) {
        const post = await loadEditablePost(id, reqUser);

        const existing = [...(post.post_media ?? [])].sort((a, b) => a.sort_order - b.sort_order);
        const removeIds = [...new Set(removeMediaIds)];
        const removed = existing.filter((m) => removeIds.includes(m.id));
        if (removed.length !== removeIds.length) {
            throw httpError(400, "removeMediaIds memuat media yang bukan milik post ini.");
        }
        const remaining = existing.filter((m) => !removeIds.includes(m.id));

        if (remaining.length + files.length > MAX_MEDIA_PER_POST) {
            throw httpError(
                400,
                `Maksimal ${MAX_MEDIA_PER_POST} gambar per post (tersisa ${remaining.length}, ditambah ${files.length}).`
            );
        }

        // "" / spasi saja diperlakukan sebagai kosong (disimpan null, sama seperti saat membuat post).
        const nextContent = content === undefined ? undefined : content === null || content.trim() === "" ? null : content.trim();
        const finalHasText = (nextContent === undefined ? post.content : nextContent)?.trim?.() ? true : false;
        if (!finalHasText && remaining.length + files.length === 0) {
            throw httpError(400, "Post harus punya teks atau minimal satu gambar.");
        }

        const cleanCategoryId = categoryId !== undefined ? formatCategoryId(categoryId) : undefined;
        if (cleanCategoryId) await CategoryService.assertUsable(cleanCategoryId);

        const mediaChanged = removed.length > 0 || files.length > 0;
        const uploaded = []; // { key, url }
        const addedIds = [];
        try {
            // 1) Konversi semua dulu (file rusak ketahuan sebelum ada yang di-upload), lalu upload.
            if (files.length) {
                const webps = [];
                for (const file of files) webps.push(await MediaService.convertToWebp(file.buffer));
                for (const webp of webps) {
                    const key = `posts/${id}/${crypto.randomUUID()}.webp`;
                    uploaded.push({ key, url: await MediaService.uploadToStorage(webp, key) });
                }
            }

            // 2) Insert baris gambar baru (urutan setelah gambar yang tersisa).
            for (let i = 0; i < uploaded.length; i++) {
                const row = await PostModel.addMedia({
                    postId: id,
                    mediaUrl: uploaded[i].url,
                    mediaType: "image",
                    sortOrder: remaining.length + i,
                });
                addedIds.push(row.id);
            }

            // 3) Teks / kategori (+ updated_at). Langkah terakhir yang masih bisa di-rollback bersih.
            await PostModel.update(id, { content: nextContent, categoryId: cleanCategoryId, touch: mediaChanged });
        } catch (err) {
            for (const mediaId of addedIds) await PostModel.removeMedia(mediaId).catch(() => {});
            for (const { key } of uploaded) MediaService.deleteFromStorage(key);
            if (!err.status) console.error("[PostService.updatePost]", err);
            throw err;
        }

        // 4) Hapus gambar lama + rapikan urutan. Dilakukan setelah semuanya sukses.
        for (const m of removed) await PostModel.removeMedia(m.id);
        for (let i = 0; i < remaining.length; i++) {
            if (remaining[i].sort_order !== i) await PostModel.updateMediaOrder(remaining[i].id, i);
        }
        deleteMediaFiles(removed.map((m) => m.media_url));

        return this.getPostById(id, reqUser.id);
    },

    // G8: tambah gambar ke post yang sudah ada (maks 3 total).
    async addMedia(id, files, reqUser) {
        const post = await loadEditablePost(id, reqUser);
        if (!files?.length) throw httpError(400, "Minimal satu gambar harus dikirim.");

        const existing = post.post_media ?? [];
        if (existing.length + files.length > MAX_MEDIA_PER_POST) {
            throw httpError(400, `Maksimal ${MAX_MEDIA_PER_POST} gambar per post (sudah ada ${existing.length}).`);
        }

        let sortOrder = existing.length ? Math.max(...existing.map((m) => m.sort_order)) + 1 : 0;
        const uploadedKeys = [];
        const addedIds = [];
        try {
            for (const file of files) {
                const webpBuffer = await MediaService.convertToWebp(file.buffer);
                const key = `posts/${id}/${crypto.randomUUID()}.webp`;
                const mediaUrl = await MediaService.uploadToStorage(webpBuffer, key);
                uploadedKeys.push(key);

                const row = await PostModel.addMedia({ postId: id, mediaUrl, mediaType: "image", sortOrder });
                addedIds.push(row.id);
                sortOrder += 1;
            }
        } catch (err) {
            // Rollback best-effort supaya tidak ada file/baris yatim.
            for (const mediaId of addedIds) await PostModel.removeMedia(mediaId).catch(() => {});
            for (const key of uploadedKeys) MediaService.deleteFromStorage(key);
            throw err;
        }

        return this.getPostById(id, reqUser.id);
    },

    // G8: hapus satu gambar dari post.
    async removeMedia(id, mediaId, reqUser) {
        const post = await loadEditablePost(id, reqUser);
        const media = (post.post_media ?? []).find((m) => m.id === mediaId);
        if (!media) throw httpError(404, "Media tidak ditemukan di post ini.");

        const hasContent = post.content && post.content.trim() !== "";
        if (!hasContent && (post.post_media ?? []).length === 1) {
            throw httpError(400, "Post tanpa teks harus punya minimal satu gambar. Hapus post jika tidak diperlukan.");
        }

        await PostModel.removeMedia(mediaId);
        deleteMediaFiles([media.media_url]);
        return this.getPostById(id, reqUser.id);
    },

    // G8: urutkan ulang gambar. `order` harus memuat semua id media post, tepat sekali.
    async reorderMedia(id, order, reqUser) {
        const post = await loadEditablePost(id, reqUser);
        const currentIds = (post.post_media ?? []).map((m) => m.id);

        const sameSet =
            order.length === currentIds.length &&
            new Set(order).size === order.length &&
            order.every((mid) => currentIds.includes(mid));
        if (!sameSet) throw httpError(400, "order harus memuat semua id media post ini, masing-masing tepat sekali.");

        for (let i = 0; i < order.length; i++) {
            await PostModel.updateMediaOrder(order[i], i);
        }
        return this.getPostById(id, reqUser.id);
    },

    // POST /api/v1/posts — unified endpoint.
    // Menangani semua kasus: teks saja, gambar saja, atau teks + gambar.
    // files = array dari multer (req.files), bisa [] jika tidak ada gambar.
    async createPostWithMedia({ userId, content, categoryId, files }) {
        const hasContent = content && content.trim() !== "";
        const hasFiles = files && files.length > 0;

        if (!hasContent && !hasFiles) {
            const err = new Error("Minimal satu dari content atau images harus ada.");
            err.status = 400;
            throw err;
        }
        const cleanCategoryId = formatCategoryId(categoryId);
        if (cleanCategoryId) await CategoryService.assertUsable(cleanCategoryId);

        // N12: urutan baru - proses & upload gambar SEBELUM post dibuat.
        // Jika langkah mana pun gagal, objek Storage yang sudah ter-upload dibersihkan dan
        // tidak ada baris post yatim di database.
        const uploaded = []; // { key, url }
        let newPost = null;
        try {
            if (hasFiles) {
                const webpBuffers = [];
                for (const file of files) webpBuffers.push(await MediaService.convertToWebp(file.buffer));

                const batchId = crypto.randomUUID();
                for (let i = 0; i < webpBuffers.length; i++) {
                    const key = `posts/${batchId}/${i}.webp`;
                    const url = await MediaService.uploadToStorage(webpBuffers[i], key);
                    uploaded.push({ key, url });
                }
            }

            newPost = await PostModel.create({
                userId,
                content: hasContent ? content.trim() : null,
                categoryId: cleanCategoryId,
            });

            for (let i = 0; i < uploaded.length; i++) {
                await PostModel.addMedia({
                    postId: newPost.id,
                    mediaUrl: uploaded[i].url,
                    mediaType: "image",
                    sortOrder: i,
                });
            }
        } catch (err) {
            if (newPost) await PostModel.remove(newPost.id).catch(() => {}); // cascade ke post_media
            for (const { key } of uploaded) MediaService.deleteFromStorage(key);
            console.error("[PostService.createPostWithMedia]", err);
            if (err.status) throw err;
            const wrapped = new Error("Gagal menyimpan post. Tidak ada data yang tersimpan, silakan coba lagi.");
            wrapped.status = 500;
            throw wrapped;
        }

        return this.getPostById(newPost.id, userId);
    },
};

export default PostService;