import CommentModel from "../models/commentModel.js";
import PERMISSIONS from "../constants/permissions.js";
import { can } from "../utils/rbac.js";

const CommentService = {
    async getComments(postId, { limit, cursor, parentId } = {}) {
        const parsedLimit = Math.min(parseInt(limit) || 20, 50);
        const comments = await CommentModel.getByPostId(postId, { limit: parsedLimit + 1, cursor, parentId });

        const hasMore = comments.length > parsedLimit;
        const items = hasMore ? comments.slice(0, parsedLimit) : comments;
        const nextCursor = hasMore ? items[items.length - 1].id : null;

        // Komentar tingkat atas membawa repliesCount; balasan selalu 0 (satu tingkat saja).
        const replyCounts = parentId ? new Map() : await CommentModel.countRepliesByParents(items.map((c) => c.id));

        return {
            comments: items.map((c) => ({
                id: c.id,
                content: c.content,
                createdAt: c.created_at,
                parentId: c.parent_id,
                repliesCount: replyCounts.get(c.id) ?? 0,
                author: c.users
                    ? {
                        id: c.users.id,
                        username: c.users.username,
                        avatarUrl: c.users.avatar_url,
                    }
                    : null,
            })),
            nextCursor,
        };
    },

    async createComment(postId, userId, content, parentId = null) {
        if (!content || content.trim() === "") {
            const err = new Error("Komentar tidak boleh kosong.");
            err.status = 400;
            throw err;
        }

        if (parentId) {
            const parent = await CommentModel.getById(parentId);
            if (!parent || parent.post_id !== postId) {
                const err = new Error("Komentar yang dibalas tidak ditemukan di post ini.");
                err.status = 404;
                throw err;
            }
            if (parent.parent_id) {
                const err = new Error("Balasan hanya satu tingkat. Balas komentar tingkat atas.");
                err.status = 400;
                throw err;
            }
        }

        const comment = await CommentModel.create({
            postId,
            userId,
            content: content.trim(),
            parentId,
        });

        const count = await CommentModel.countByPost(postId);

        return {
            comment: {
                id: comment.id,
                content: comment.content,
                createdAt: comment.created_at,
                parentId: comment.parent_id,
                repliesCount: 0,
                author: comment.users
                    ? {
                        id: comment.users.id,
                        username: comment.users.username,
                        avatarUrl: comment.users.avatar_url,
                    }
                    : null,
            },
            commentsCount: count,
        };
    },

    async deleteComment(commentId, postId, reqUser) {
        const comment = await CommentModel.getById(commentId);
        if (!comment) {
            const err = new Error("Komentar tidak ditemukan.");
            err.status = 404;
            throw err;
        }

        if (comment.post_id !== postId) {
            const err = new Error("Komentar tidak ditemukan di post ini.");
            err.status = 404;
            throw err;
        }

        const isOwner = comment.user_id === reqUser.id;
        const allowed =
            (isOwner && can(reqUser, PERMISSIONS.COMMENTS_DELETE_OWN)) || can(reqUser, PERMISSIONS.COMMENTS_DELETE_ANY);

        if (!allowed) {
            const err = new Error("Tidak diizinkan menghapus komentar ini.");
            err.status = 403;
            throw err;
        }

        await CommentModel.remove(commentId);
        const count = await CommentModel.countByPost(postId);
        return { commentsCount: count };
    },
};

export default CommentService;
