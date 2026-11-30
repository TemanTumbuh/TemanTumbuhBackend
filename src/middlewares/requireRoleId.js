/**
 * Middleware factory: izinkan request hanya jika role user (req.user.roleId) termasuk
 * salah satu id yang diminta. Harus dipasang SETELAH `authenticate`.
 *
 * roleId dibaca dari DB oleh authenticate (bukan dari JWT), jadi perubahan role
 * langsung berlaku tanpa user harus login ulang.
 *
 * Contoh:
 *   router.get("/users", authenticate, requireRoleId(1), handler);
 */
const requireRoleId = (...allowedRoleIds) => (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({
            success: false,
            message: "Token tidak ditemukan. Silakan login terlebih dahulu.",
        });
    }

    if (!allowedRoleIds.includes(req.user.roleId)) {
        return res.status(403).json({
            success: false,
            message: "Anda tidak memiliki izin untuk melakukan aksi ini.",
        });
    }

    return next();
};

export default requireRoleId;