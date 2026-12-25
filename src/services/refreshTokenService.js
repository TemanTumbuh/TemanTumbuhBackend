import crypto from "crypto";
import RefreshTokenModel from "../models/refreshTokenModel.js";
import { signRefreshToken, verifyRefreshToken, expiresInToDate, REFRESH_TOKEN_EXPIRES_IN } from "../utils/jwt.js";

// Hash refresh token sebelum disimpan (never simpan plaintext di DB).
function hashToken(token) {
    return crypto.createHash("sha256").update(token).digest("hex");
}

const RefreshTokenService = {
    // Dipanggil saat login / register / exchange Google: buka SESI BARU untuk perangkat ini.
    // Sesi di perangkat lain tidak diganggu; satu akun boleh aktif di banyak perangkat.
    async issue(userId) {
        const token = signRefreshToken({ id: userId, type: "refresh" });
        await RefreshTokenModel.create({
            userId,
            tokenHash: hashToken(token),
            expiresAt: expiresInToDate(REFRESH_TOKEN_EXPIRES_IN),
        });
        return token;
    },

    // Verifikasi refresh token: signature valid, ada di DB, belum expired.
    // Mengembalikan { userId, tokenHash } jika valid, melempar error 401 jika tidak.
    async verify(token) {
        let decoded;
        try {
            decoded = verifyRefreshToken(token);
        } catch {
            const err = new Error("Refresh token tidak valid atau sudah kedaluwarsa.");
            err.status = 401;
            throw err;
        }

        const tokenHash = hashToken(token);
        const stored = await RefreshTokenModel.findByTokenHash(tokenHash);
        if (!stored) {
            const err = new Error("Refresh token tidak dikenali atau sudah dicabut.");
            err.status = 401;
            throw err;
        }

        if (new Date(stored.expires_at) < new Date()) {
            await RefreshTokenModel.removeByTokenHash(tokenHash);
            const err = new Error("Refresh token sudah kedaluwarsa.");
            err.status = 401;
            throw err;
        }

        return { userId: decoded.id, tokenHash };
    },

    // Rotasi atomik: token lama ditukar token baru dalam SATU UPDATE bersyarat. Hanya sesi
    // perangkat ini yang berubah. Jika token lama sudah dipakai (refresh paralel) atau sudah
    // dicabut (logout), ditolak 401.
    // Jika update gagal karena error server, token lama tetap valid (user tidak ter-logout).
    async rotate(oldToken) {
        const { userId, tokenHash } = await this.verify(oldToken);
        const newToken = signRefreshToken({ id: userId, type: "refresh" });

        const swapped = await RefreshTokenModel.rotateHash({
            userId,
            oldTokenHash: tokenHash,
            newTokenHash: hashToken(newToken),
            expiresAt: expiresInToDate(REFRESH_TOKEN_EXPIRES_IN),
        });
        if (!swapped) {
            const err = new Error("Sesi sudah berakhir atau token sudah dipakai. Silakan login ulang.");
            err.status = 401;
            throw err;
        }
        return newToken;
    },

    // Logout: cabut satu refresh token (device saat ini).
    async revoke(token) {
        await RefreshTokenModel.removeByTokenHash(hashToken(token));
    },
};

export default RefreshTokenService;