import UserModel from "../models/userModel.js";
import RbacService from "./rbacService.js";
import RefreshTokenModel from "../models/refreshTokenModel.js";
import MediaService from "./mediaService.js";
import crypto from "crypto";
import PERMISSIONS from "../constants/permissions.js";
import { can } from "../utils/rbac.js";

const ALLOWED_SEARCH_BY = ["username", "email"];
const ALLOWED_ORDER_BY = ["created_at", "username", "email", "last_login"];
const SELF_PATCHABLE_FIELDS = ["username", "full_name", "bio", "place_id"];

// Nama lengkap: dipangkas spasinya; kosong ("" / spasi / null) disimpan sebagai null.
function normalizeFullName(value) {
    if (value === undefined) return undefined;
    if (value === null) return null;
    const trimmed = String(value).trim();
    return trimmed === "" ? null : trimmed;
}
// avatar_url sengaja TIDAK di sini: foto profil hanya lewat upload / DELETE avatar.
// is_active butuh permission users:manage_status. role_id TIDAK diubah lewat PATCH ini,
// gunakan PUT /api/users/:id/role (permission users:assign_role).

// Mapping raw DB row -> response JSON (password_hash tidak pernah disertakan).
// email adalah PII: hanya disertakan jika includeEmail (pemilik akun atau admin).
function formatUser(row, { includeEmail = false } = {}) {
    const out = {
        id: row.id,
        username: row.username,
        full_name: row.full_name ?? null,
        bio: row.bio,
        avatar_url: row.avatar_url,
        is_active: row.is_active,
        role_id: row.role_id,
        place_id: row.place_id,
        created_at: row.created_at,
        last_login: row.last_login,
    };
    if (includeEmail) out.email = row.email;
    return out;
}

const UserService = {
    // Dipakai oleh authService - lookup user by email TERMASUK password_hash/provider.
    // (UserModel.findByEmail sudah select("*"), tapi diekspos ulang di sini secara eksplisit
    // supaya authService tidak perlu import UserModel langsung - satu pintu masuk data user.)
    async findByEmailRaw(email) {
        return UserModel.findByEmail(email);
    },

    // Dipakai oleh authService (Google callback) - lookup by (provider, provider_id).
    async findByProviderAndProviderId(provider, providerId) {
        return UserModel.findByProviderAndProviderId(provider, providerId);
    },

    // Dipakai oleh authService untuk ambil user by id TERMASUK password_hash (mis. saat /auth/me
    // butuh cek provider, atau alur internal lain). Controller publik tetap pakai getUserById().
    async findByIdRaw(id) {
        return UserModel.findById(id);
    },

    // Registrasi user baru (provider='local', dipanggil dari authService.register).
    // Password hashing tetap tanggung jawab authService (User Management tidak tahu soal
    // kata_sandi mentah), tapi UNIQUE-check + insert tetap lewat sini - satu-satunya jalur create.
    async createLocalUser({ username, email, password_hash, full_name }) {
        const existing = await UserModel.findByEmail(email);
        if (existing) {
            const err = new Error("Email sudah terdaftar.");
            err.status = 409;
            throw err;
        }

        try {
            const user = await UserModel.create({
                username,
                // Opsional saat register; kolom hanya dikirim jika diisi.
                ...(normalizeFullName(full_name) ? { full_name: normalizeFullName(full_name) } : {}),
                email,
                password_hash,
                provider: "local",
                role_id: await RbacService.getDefaultRoleId(),
            });
            return user;
        } catch (error) {
            if (error.code === "23505") {
                const err = new Error("username atau email sudah digunakan.");
                err.status = 409;
                throw err;
            }
            throw error;
        }
    },

    // Auto-provisioning untuk Google SSO (dipanggil dari authService saat callback,
    // user belum pernah login dengan provider ini dan emailnya belum terdaftar sama sekali).
    async createGoogleUser({ username, email, providerId, avatarUrl }) {
        try {
            const user = await UserModel.create({
                username,
                email,
                password_hash: null,
                provider: "google",
                provider_id: providerId,
                avatar_url: avatarUrl ?? null,
                role_id: await RbacService.getDefaultRoleId(),
            });
            return user;
        } catch (error) {
            if (error.code === "23505") {
                const err = new Error("username sudah digunakan.");
                err.status = 409;
                throw err;
            }
            throw error;
        }
    },

    // GET /api/users - list dengan pagination, search, sort.
    async listUsers({ page, limit, order, orderBy, search, searchBy, includeInactive, includeEmail }) {
        if (searchBy === "email" && !includeEmail) {
            const err = new Error("Pencarian berdasarkan email hanya untuk admin.");
            err.status = 403;
            throw err;
        }

        const parsedPage = Math.max(parseInt(page) || 0, 0);
        const rawLimit = limit === undefined ? 20 : parseInt(limit);
        const parsedLimit = Number.isNaN(rawLimit) ? 20 : Math.max(rawLimit, 0);

        const cleanOrder = order === "asc" ? "asc" : "desc";
        const cleanOrderBy = ALLOWED_ORDER_BY.includes(orderBy) ? orderBy : "created_at";
        const cleanSearchBy = ALLOWED_SEARCH_BY.includes(searchBy) ? searchBy : "username";

        const { data, total } = await UserModel.getAll({
            page: parsedPage,
            limit: parsedLimit,
            order: cleanOrder,
            orderBy: cleanOrderBy,
            search: search || null,
            searchBy: cleanSearchBy,
            includeInactive: !!includeInactive,
        });

        const totalPages = parsedLimit > 0 ? Math.ceil(total / parsedLimit) : 1;

        return {
            data: data.map((u) => formatUser(u, { includeEmail })),
            meta: { page: parsedPage, limit: parsedLimit, total, totalPages },
        };
    },

    // GET /api/users/:id
    async getUserById(id, { includeEmail = false } = {}) {
        const user = await UserModel.getById(id);
        if (!user) {
            const err = new Error("User tidak ditemukan.");
            err.status = 404;
            throw err;
        }
        return formatUser(user, { includeEmail });
    },

    // PATCH /api/users/:id - partial update, hanya field yang diizinkan.
    // Pemilik akun (users:update:own) atau pemegang users:update:any yang boleh mengubah.
    // Pastikan user ada dan requester boleh mengubahnya (pemilik: users:update:own, atau users:update:any).
    async _loadEditableUser(id, reqUser, forbiddenMessage = "Tidak diizinkan mengubah user ini.") {
        const existing = await UserModel.getById(id);
        if (!existing) {
            const err = new Error("User tidak ditemukan.");
            err.status = 404;
            throw err;
        }

        const isOwner = reqUser?.id === id;
        const allowed =
            (isOwner && can(reqUser, PERMISSIONS.USERS_UPDATE_OWN)) || can(reqUser, PERMISSIONS.USERS_UPDATE_ANY);
        if (!allowed) {
            const err = new Error(forbiddenMessage);
            err.status = 403;
            throw err;
        }
        return existing;
    },

    // PATCH /api/users/:id - ubah profil. `file` (opsional) = foto profil baru dari multipart (field: avatar);
    // teks dan foto disimpan dalam SATU update sehingga tidak ada keadaan setengah jadi.
    async updateUser(id, body, reqUser, file = null) {
        const existing = await this._loadEditableUser(id, reqUser);

        const fields = {};
        for (const key of SELF_PATCHABLE_FIELDS) {
            if (body[key] !== undefined) fields[key] = body[key];
        }
        if (body.is_active !== undefined && can(reqUser, PERMISSIONS.USERS_MANAGE_STATUS)) {
            fields.is_active = body.is_active;
        }

        if (fields.username !== undefined) {
            if (typeof fields.username !== "string" || fields.username.trim() === "") {
                const err = new Error("username tidak boleh kosong.");
                err.status = 400;
                throw err;
            }
            fields.username = fields.username.trim();
        }

        if (fields.full_name !== undefined) fields.full_name = normalizeFullName(fields.full_name);

        if (Object.keys(fields).length === 0 && !file) {
            const err = new Error("Kirim minimal satu field profil atau foto (avatar).");
            err.status = 400;
            throw err;
        }

        // Foto baru: konversi (400 jika bukan gambar valid) lalu upload. Key unik per upload
        // -> URL baru, tidak tertahan cache.
        let uploadedKey = null;
        if (file) {
            const webp = await MediaService.convertToAvatar(file.buffer);
            uploadedKey = `avatars/${id}/${crypto.randomUUID()}.webp`;
            fields.avatar_url = await MediaService.uploadToStorage(webp, uploadedKey);
        }

        try {
            const updated = await UserModel.update(id, fields);
            if (fields.is_active !== undefined) {
                // Status berubah: buang cache RBAC; jika dinonaktifkan, cabut semua sesi.
                RbacService.invalidateUser(id);
                if (fields.is_active === false) await RefreshTokenModel.removeAllForUser(id);
            }
            // Foto lama dihapus hanya jika yang baru sudah tersimpan (avatar Google / URL lama dibiarkan).
            if (uploadedKey) MediaService.deleteByUrl(existing.avatar_url);
            return formatUser(updated, { includeEmail: true });
        } catch (error) {
            if (uploadedKey) MediaService.deleteFromStorage(uploadedKey);
            if (error.code === "23505") {
                const err = new Error("username sudah digunakan.");
                err.status = 409;
                throw err;
            }
            throw error;
        }
    },

    // POST /api/users/:id/avatar - upload foto profil baru. Dipanggil lagi = mengganti foto lama.
    async updateAvatar(id, file, reqUser) {
        await this._loadEditableUser(id, reqUser, "Tidak diizinkan mengubah foto user ini.");
        if (!file) {
            const err = new Error("File avatar harus dikirim (field: avatar).");
            err.status = 400;
            throw err;
        }
        return this.updateUser(id, {}, reqUser, file);
    },

    // DELETE /api/users/:id/avatar - hapus foto profil (kembali ke tanpa foto).
    async removeAvatar(id, reqUser) {
        const existing = await this._loadEditableUser(id, reqUser, "Tidak diizinkan menghapus foto user ini.");
        if (!existing.avatar_url) return formatUser(existing, { includeEmail: true });

        const updated = await UserModel.update(id, { avatar_url: null });
        MediaService.deleteByUrl(existing.avatar_url);
        return formatUser(updated, { includeEmail: true });
    },

    // DELETE /api/users/:id - hard delete, cascade ditangani DB.
    // Pemilik akun (users:delete:own) atau pemegang users:delete:any yang boleh menghapus.
    async deleteUser(id, reqUser) {
        const existing = await UserModel.getById(id);
        if (!existing) {
            const err = new Error("User tidak ditemukan.");
            err.status = 404;
            throw err;
        }

        const isOwner = reqUser?.id === id;
        const allowed =
            (isOwner && can(reqUser, PERMISSIONS.USERS_DELETE_OWN)) || can(reqUser, PERMISSIONS.USERS_DELETE_ANY);
        if (!allowed) {
            const err = new Error("Tidak diizinkan menghapus user ini.");
            err.status = 403;
            throw err;
        }

        await UserModel.remove(id);
    },
};

export default UserService;