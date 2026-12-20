import UserService from "../services/userService.js";
import PERMISSIONS from "../constants/permissions.js";
import { can } from "../utils/rbac.js";

// Pemegang izin admin boleh melihat PII (email) user lain.
const canSeeAllEmails = (user) =>
    can(user, PERMISSIONS.USERS_READ_INACTIVE) || can(user, PERMISSIONS.USERS_UPDATE_ANY);

const UserController = {
    // GET /api/users (wajib login)
    async getAll(req, res) {
        try {
            const { page, limit, order, orderBy, search, searchBy } = req.query;
            const canSeeInactive = can(req.user, PERMISSIONS.USERS_READ_INACTIVE);
            const result = await UserService.listUsers({
                page,
                limit,
                order,
                orderBy,
                search,
                searchBy,
                includeInactive: canSeeInactive,
                includeEmail: canSeeAllEmails(req.user),
            });
            return res.status(200).json({ success: true, ...result });
        } catch (err) {
            console.error("[UserController.getAll]", err);
            return res.status(err.status ?? 500).json({ success: false, message: err.message ?? "Internal server error" });
        }
    },

    // GET /api/users/:id
    async getById(req, res) {
        try {
            const includeEmail = req.user?.id === req.params.id || canSeeAllEmails(req.user);
            const user = await UserService.getUserById(req.params.id, { includeEmail });
            return res.status(200).json({ success: true, data: user });
        } catch (err) {
            return res.status(err.status ?? 500).json({ success: false, message: err.message ?? "Internal server error" });
        }
    },

    // PATCH /api/users/:id
    async update(req, res) {
        try {
            const user = await UserService.updateUser(req.params.id, req.body, req.user, req.file ?? null);
            return res.status(200).json({ success: true, message: "User berhasil diperbarui.", data: user });
        } catch (err) {
            return res.status(err.status ?? 500).json({ success: false, message: err.message ?? "Internal server error" });
        }
    },

    // POST /api/users/:id/avatar
    async uploadAvatar(req, res) {
        try {
            const user = await UserService.updateAvatar(req.params.id, req.file, req.user);
            return res.status(200).json({ success: true, message: "Foto profil berhasil diperbarui.", data: user });
        } catch (err) {
            if (!err.status) console.error("[UserController.uploadAvatar]", err);
            return res.status(err.status ?? 500).json({ success: false, message: err.message ?? "Internal server error" });
        }
    },

    // DELETE /api/users/:id/avatar
    async removeAvatar(req, res) {
        try {
            const user = await UserService.removeAvatar(req.params.id, req.user);
            return res.status(200).json({ success: true, message: "Foto profil berhasil dihapus.", data: user });
        } catch (err) {
            if (!err.status) console.error("[UserController.removeAvatar]", err);
            return res.status(err.status ?? 500).json({ success: false, message: err.message ?? "Internal server error" });
        }
    },

    // DELETE /api/users/:id
    async remove(req, res) {
        try {
            await UserService.deleteUser(req.params.id, req.user);
            return res.status(200).json({ success: true, message: "User berhasil dihapus." });
        } catch (err) {
            return res.status(err.status ?? 500).json({ success: false, message: err.message ?? "Internal server error" });
        }
    },
};

export default UserController;