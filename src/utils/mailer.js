/**
 * Pengirim email. Provider dipilih lewat MAIL_PROVIDER:
 *   - "console" (default) : cetak ke log server. HANYA untuk dev.
 *   - "resend"            : kirim via Resend REST API (butuh RESEND_API_KEY + MAIL_FROM).
 * Provider final belum diputuskan tim (lihat G4); tambah provider baru di objek `providers`.
 */
const providers = {
    async console({ to, subject, text }) {
        if (process.env.NODE_ENV === "production") {
            throw new Error("MAIL_PROVIDER belum dikonfigurasi untuk production.");
        }
        console.log(`[Mailer:console] to=${to} subject="${subject}"\n${text}`);
    },

    async resend({ to, subject, text }) {
        const { RESEND_API_KEY, MAIL_FROM } = process.env;
        if (!RESEND_API_KEY || !MAIL_FROM) throw new Error("RESEND_API_KEY / MAIL_FROM belum diisi.");

        const res = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
            body: JSON.stringify({ from: MAIL_FROM, to, subject, text }),
        });
        if (!res.ok) throw new Error(`Resend gagal (${res.status}).`);
    },
};

async function sendMail(message) {
    const name = process.env.MAIL_PROVIDER || "console";
    const send = providers[name];
    if (!send) throw new Error(`MAIL_PROVIDER tidak dikenal: ${name}`);
    return send(message);
}

async function sendPasswordResetEmail({ to, resetUrl, ttlMinutes }) {
    return sendMail({
        to,
        subject: "Reset kata sandi Teman Tumbuh",
        text:
            `Kami menerima permintaan reset kata sandi untuk akun Anda.\n\n` +
            `Buka tautan berikut (berlaku ${ttlMinutes} menit):\n${resetUrl}\n\n` +
            `Jika bukan Anda yang meminta, abaikan email ini.`,
    });
}

export { sendMail, sendPasswordResetEmail };
