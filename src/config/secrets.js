// Secret wajib: server menolak start jika tidak diisi (tanpa fallback default yang bisa ditebak).
const JWT_SECRET = process.env.JWT_SECRET;
const OAUTH_STATE_SECRET = process.env.OAUTH_STATE_SECRET;

if (!JWT_SECRET || !OAUTH_STATE_SECRET) {
    console.error("Missing JWT_SECRET or OAUTH_STATE_SECRET in .env");
    process.exit(1);
}

if (process.env.NODE_ENV === "production" && (JWT_SECRET.length < 32 || OAUTH_STATE_SECRET.length < 32)) {
    console.error("JWT_SECRET dan OAUTH_STATE_SECRET minimal 32 karakter di production.");
    process.exit(1);
}

export { JWT_SECRET, OAUTH_STATE_SECRET };
