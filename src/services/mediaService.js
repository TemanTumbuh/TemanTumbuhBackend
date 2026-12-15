import sharp from "sharp";
import supabase from "../config/supabase.js";

// Penyimpanan media = Supabase Storage (bucket PUBLIK). Hanya gambar, dikonversi ke WebP.
// Bucket dibuat lewat migrasi 20261215_supabase_storage.sql (batas 2 MB + hanya image/webp).
function getBucket() {
    return process.env.SUPABASE_STORAGE_BUCKET || "media";
}

function bucketApi() {
    return supabase.storage.from(getBucket());
}

// Prefix URL publik bucket, mis. "https://xxx.supabase.co/storage/v1/object/public/media/"
function publicPrefix() {
    return bucketApi().getPublicUrl("_").data.publicUrl.slice(0, -1);
}

function badImage() {
    const err = new Error("File bukan gambar yang valid.");
    err.status = 400;
    return err;
}

// Decode dengan sharp = validasi isi file yang sebenarnya (header mimetype dari client bisa dipalsukan).
async function toWebp(pipeline) {
    try {
        return await pipeline.toBuffer();
    } catch {
        throw badImage();
    }
}

const MediaService = {
    // Konversi buffer gambar → WebP (quality 80). Bukan gambar valid → 400.
    async convertToWebp(buffer) {
        return toWebp(sharp(buffer).rotate().webp({ quality: 80 }));
    },

    // Foto profil: crop persegi 512x512 (fokus tengah) → WebP.
    async convertToAvatar(buffer) {
        return toWebp(sharp(buffer).rotate().resize(512, 512, { fit: "cover", position: "centre" }).webp({ quality: 80 }));
    },

    // true jika URL berada di bucket Supabase Storage kita (aman dihapus).
    // URL lama (mis. dari R2 sebelum migrasi) dan avatar Google mengembalikan false.
    isOwnUrl(url) {
        return typeof url === "string" && url.startsWith(publicPrefix());
    },

    // Upload buffer WebP ke Supabase Storage.
    // key     - path di bucket, e.g. "posts/<uuid>/0.webp"
    // returns - URL publik file
    async uploadToStorage(buffer, key) {
        const { error } = await bucketApi().upload(key, buffer, {
            contentType: "image/webp",
            cacheControl: "31536000", // key unik per upload -> aman di-cache lama
            upsert: false,
        });
        if (error) {
            console.error(`[Storage] Gagal upload "${key}":`, error.message);
            throw new Error("Gagal mengunggah gambar. Silakan coba lagi.");
        }
        return bucketApi().getPublicUrl(key).data.publicUrl;
    },

    // Hapus file dari Supabase Storage (best-effort, tidak throw jika gagal).
    async deleteFromStorage(key) {
        try {
            const { error } = await bucketApi().remove([key]);
            if (error) throw error;
        } catch (err) {
            console.error(`[Storage] Gagal hapus key "${key}":`, err.message);
        }
    },

    // Hapus berdasarkan URL; URL yang bukan milik bucket kita diabaikan.
    async deleteByUrl(url) {
        if (!this.isOwnUrl(url)) return;
        await this.deleteFromStorage(this.extractKeyFromUrl(url));
    },

    // "https://.../storage/v1/object/public/media/posts/uuid/0.webp" → "posts/uuid/0.webp"
    extractKeyFromUrl(url) {
        return decodeURIComponent(url.slice(publicPrefix().length));
    },
};

export default MediaService;
