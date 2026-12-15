/**
 * Rate limiter sederhana in-memory (fixed window, per IP + nama limiter).
 * Cukup untuk 1 instance. Jika backend di-scale ke beberapa instance, ganti store ke Redis
 * (atau pakai express-rate-limit + store terpusat).
 *
 * Respons saat terlewati: 429 { success:false, message, retryAfter } + header Retry-After.
 */
const buckets = new Map(); // key -> { count, resetAt }

const sweeper = setInterval(() => {
    const now = Date.now();
    for (const [key, b] of buckets) if (b.resetAt <= now) buckets.delete(key);
}, 60_000);
sweeper.unref();

const rateLimit = ({ name, windowMs, max, message }) => (req, res, next) => {
    const key = `${name}:${req.ip}`;
    const now = Date.now();
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
        bucket = { count: 0, resetAt: now + windowMs };
        buckets.set(key, bucket);
    }
    bucket.count += 1;

    if (bucket.count > max) {
        const retryAfter = Math.ceil((bucket.resetAt - now) / 1000);
        res.set("Retry-After", String(retryAfter));
        return res.status(429).json({
            success: false,
            message: message ?? "Terlalu banyak percobaan. Coba lagi nanti.",
            retryAfter,
        });
    }
    return next();
};

const MIN = 60_000;
const HOUR = 60 * MIN;

const limiters = {
    login: rateLimit({ name: "login", windowMs: 15 * MIN, max: 10 }),
    register: rateLimit({ name: "register", windowMs: HOUR, max: 5 }),
    refresh: rateLimit({ name: "refresh", windowMs: 15 * MIN, max: 30 }),
    exchange: rateLimit({ name: "exchange", windowMs: 15 * MIN, max: 20 }),
    forgotPassword: rateLimit({ name: "forgot", windowMs: HOUR, max: 5 }),
    resetPassword: rateLimit({ name: "reset", windowMs: HOUR, max: 10 }),
};

export { rateLimit };
export default limiters;
