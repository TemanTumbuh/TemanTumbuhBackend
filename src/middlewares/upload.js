import multer from "multer";

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"];
const MAX_FILE_SIZE_MB = 2;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024; // 2 MB per file
const MAX_FILE_COUNT = 3;

const storage = multer.memoryStorage();

// Tolak langsung (413) berdasarkan header Content-Length, SEBELUM file dibaca/ditampung di memori.
// Batas = total ukuran file maksimal + ruang untuk field teks & boundary multipart. Pemeriksaan
// ukuran per file yang presisi tetap dilakukan multer (limits.fileSize) untuk request tanpa
// Content-Length atau yang hanya sedikit melewati batas.
const MULTIPART_OVERHEAD_BYTES = 256 * 1024;
const DRAIN_LIMIT_BYTES = 20 * 1024 * 1024;

const sizeError = (res) =>
    res.status(413).json({ success: false, message: `Ukuran file maksimal ${MAX_FILE_SIZE_MB} MB.` });

const rejectOversizedBody = (maxBytes) => (req, res, next) => {
    const length = Number(req.headers["content-length"]);
    if (!Number.isFinite(length) || length <= maxBytes) return next();

    res.set("Connection", "close");
    // Body kecil-sedang dibuang agar klien sempat membaca respons JSON-nya; yang sangat besar
    // cukup diputus koneksinya setelah respons dikirim.
    if (length <= DRAIN_LIMIT_BYTES) req.resume();
    return sizeError(res);
};

const guardImages = rejectOversizedBody(MAX_FILE_SIZE_BYTES * MAX_FILE_COUNT + MULTIPART_OVERHEAD_BYTES);
const guardAvatar = rejectOversizedBody(MAX_FILE_SIZE_BYTES + MULTIPART_OVERHEAD_BYTES);

const fileFilter = (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error("Format file tidak didukung. Gunakan jpg, png, gif, atau webp."), false);
    }
};

const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: MAX_FILE_SIZE_BYTES,
        files: MAX_FILE_COUNT,
    },
});

// Wrapper untuk route: semua error multer/fileFilter dijawab 400 dengan envelope standar
// (bukan 500 dari global handler).
const uploadImages = (req, res, next) => {
    guardImages(req, res, () => upload.array("images", MAX_FILE_COUNT)(req, res, (err) => {
        if (!err) return next();
        if (err.code === "LIMIT_FILE_SIZE") return sizeError(res);
        if (err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE") {
            return res.status(400).json({ success: false, message: "Maksimal 3 file gambar (field: images)." });
        }
        return res.status(400).json({ success: false, message: err.message });
    }));
};

// Foto profil: 1 file, jpg/png/webp, maks 2 MB (field: avatar).
const AVATAR_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];
const avatarUpload = multer({
    storage,
    fileFilter: (_req, file, cb) =>
        AVATAR_MIME_TYPES.includes(file.mimetype)
            ? cb(null, true)
            : cb(new Error("Format file tidak didukung. Gunakan jpg, png, atau webp."), false),
    limits: { fileSize: MAX_FILE_SIZE_BYTES, files: 1 },
});

const uploadAvatar = (req, res, next) => {
    guardAvatar(req, res, () => avatarUpload.single("avatar")(req, res, (err) => {
        if (!err) return next();
        if (err.code === "LIMIT_FILE_SIZE") return sizeError(res);
        if (err.code === "LIMIT_UNEXPECTED_FILE") {
            return res.status(400).json({ success: false, message: "Kirim satu file pada field 'avatar'." });
        }
        return res.status(400).json({ success: false, message: err.message });
    }));
};

// Upload hanya menerima gambar (maks 2 MB per file) dan disimpan di Supabase Storage. Kolom post_media.media_type di DB mengizinkan
// 'video', tetapi video belum didukung backend sampai ada keputusan scope.
export { uploadImages, uploadAvatar };
export default upload;