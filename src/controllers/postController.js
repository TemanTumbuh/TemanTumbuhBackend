import PostService from "../services/postService.js";

const PostController = {
    // GET /api/v1/posts
    async getAll(req, res) {
        try {
            const { limit, cursor, categoryId, userId } = req.query;
            const result = await PostService.getAllPosts({ limit, cursor, categoryId, userId, viewerId: req.user?.id });

            return res.status(200).json({ success: true, data: result });
        } catch (err) {
            console.error("[PostController.getAll]", err);
            return res.status(err.status ?? 500).json({ success: false, message: err.message });
        }
    },

    // GET /api/v1/posts/:id
    async getById(req, res) {
        try {
            const post = await PostService.getPostById(req.params.id, req.user?.id);
            return res.status(200).json({ success: true, data: post });
        } catch (err) {
            return res.status(err.status ?? 500).json({ success: false, message: err.message });
        }
    },


    // DELETE /api/v1/posts/:id
    async remove(req, res) {
        try {
            await PostService.deletePost(req.params.id, req.user);
            return res.status(200).json({ success: true, message: "Post berhasil dihapus." });
        } catch (err) {
            return res.status(err.status ?? 500).json({ success: false, message: err.message });
        }
    },


    // PATCH /api/v1/posts/:id
    async update(req, res) {
        try {
            const { content, categoryId, removeMediaIds } = req.body;
            const post = await PostService.updatePost(
                req.params.id,
                { content, categoryId, removeMediaIds, files: req.files ?? [] },
                req.user
            );
            return res.status(200).json({ success: true, message: "Post berhasil diperbarui.", data: post });
        } catch (err) {
            return res.status(err.status ?? 500).json({ success: false, message: err.message });
        }
    },

    // POST /api/v1/posts/:id/media
    async addMedia(req, res) {
        try {
            const post = await PostService.addMedia(req.params.id, req.files ?? [], req.user);
            return res.status(201).json({ success: true, message: "Gambar berhasil ditambahkan.", data: post });
        } catch (err) {
            return res.status(err.status ?? 500).json({ success: false, message: err.message });
        }
    },

    // DELETE /api/v1/posts/:id/media/:mediaId
    async removeMedia(req, res) {
        try {
            const post = await PostService.removeMedia(req.params.id, req.params.mediaId, req.user);
            return res.status(200).json({ success: true, message: "Gambar berhasil dihapus.", data: post });
        } catch (err) {
            return res.status(err.status ?? 500).json({ success: false, message: err.message });
        }
    },

    // PUT /api/v1/posts/:id/media/order
    async reorderMedia(req, res) {
        try {
            const post = await PostService.reorderMedia(req.params.id, req.body.order, req.user);
            return res.status(200).json({ success: true, message: "Urutan gambar diperbarui.", data: post });
        } catch (err) {
            return res.status(err.status ?? 500).json({ success: false, message: err.message });
        }
    },

    // POST /api/v1/posts — buat posting (teks saja, teks + gambar, atau gambar saja)
    // Menerima multipart/form-data. req.files = [] jika tidak ada gambar.
    async create(req, res) {
        try {
            const { content, categoryId } = req.body;
            const files = req.files ?? [];

            const post = await PostService.createPostWithMedia({
                userId: req.user.id,
                content,
                categoryId,
                files,
            });

            return res.status(201).json({ success: true, message: "Post berhasil dibuat.", data: post });
        } catch (err) {
            return res.status(err.status ?? 500).json({ success: false, message: err.message });
        }
    },
};


export default PostController;