import StatsModel from "../models/statsModel.js";
import UserModel from "../models/userModel.js";
import PERMISSIONS from "../constants/permissions.js";
import { can } from "../utils/rbac.js";

function httpError(status, message) {
    const err = new Error(message);
    err.status = status;
    return err;
}

const StatsService = {
    async getUserCount() {
        const [total, active] = await Promise.all([StatsModel.countAllUsers(), StatsModel.countActiveUsers()]);

        return {
            total,
            active,
            inactive: total - active,
        };
    },

    // Ringkasan global untuk dashboard admin.
    async getOverview() {
        const [users, posts, comments] = await Promise.all([
            this.getUserCount(),
            StatsModel.countAllPosts(),
            StatsModel.countAllComments(),
        ]);

        return { users, posts, comments };
    },

    // Statistik satu user.
    // - postsCount: publik.
    // - commentsCount: hanya untuk pemilik akun dan admin (permission stats:read); selain itu key-nya dihilangkan.
    async getUserStats(userId, reqUser) {
        const user = await UserModel.getById(userId);
        if (!user) throw httpError(404, "User tidak ditemukan.");

        const isOwner = !!reqUser && reqUser.id === userId;
        const isAdmin = can(reqUser, PERMISSIONS.STATS_READ);
        const canSeeComments = isOwner || isAdmin;

        const [postsCount, commentsCount] = await Promise.all([
            StatsModel.countPostsByUser(userId),
            canSeeComments ? StatsModel.countCommentsByUser(userId) : Promise.resolve(null),
        ]);

        const result = { userId, postsCount };
        if (canSeeComments) result.commentsCount = commentsCount;
        return result;
    },
};

export default StatsService;