import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import swaggerUi from "swagger-ui-express";
import swaggerSpec from "./docs/swagger.js";
import authRoutes from "./routes/authRoutes.js";
import postRoutes from "./routes/postRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import statsRoutes from "./routes/statsRoutes.js";
import userStatsRoutes from "./routes/userStatsRoutes.js";
import faqRoutes from "./routes/faqRoutes.js";
import agendaRoutes from "./routes/agendaRoutes.js";
import roleRoutes from "./routes/roleRoutes.js";
import realtimeRoutes from "./routes/realtimeRoutes.js";

const app = express();

// Di belakang reverse proxy (Nginx/Cloudflare/dll) set TRUST_PROXY=1 agar req.ip (dipakai rate limit)
// adalah IP client asli, bukan IP proxy.
if (process.env.TRUST_PROXY) {
    const v = process.env.TRUST_PROXY;
    app.set("trust proxy", /^\d+$/.test(v) ? Number(v) : v === "true");
}

// ---------- CORS ----------
// CORS_ORIGINS di .env:
//   "*"                           -> semua situs boleh mengakses
//   "https://a.com,https://b.com" -> hanya situs yang di-whitelist
const allowedOrigins = (process.env.CORS_ORIGINS || "*")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

const allowAll = allowedOrigins.includes("*");

app.use(
    cors({
        origin: allowAll
            ? "*"
            : (origin, callback) => {
                  // !origin = request tanpa header Origin (Postman, curl, server-to-server)
                  if (!origin || allowedOrigins.includes(origin)) {
                      return callback(null, true);
                  }
                  // Tidak diberi header CORS -> diblokir oleh browser
                  return callback(null, false);
              },
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
        maxAge: 86400, // cache preflight selama 24 jam
    })
);

// Middleware
app.use(express.json());
app.use(cookieParser());

// Root route
app.get("/", (_, res) => res.json({ success: true, info: "TemanTumbuh Backend API" }));

// API docs
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Routes
app.use("/auth", authRoutes);
app.use("/api/v1/posts", postRoutes);
app.use("/api/v1/categories", categoryRoutes);
app.use("/api/v1/stats", statsRoutes);
app.use("/api/v1/faqs", faqRoutes);
app.use("/api/v1/agendas", agendaRoutes);
app.use("/api/users", userStatsRoutes);
app.use("/api/users", userRoutes);
app.use("/api/roles", roleRoutes);
app.use("/api/realtime", realtimeRoutes);

// 404 untuk route yang tidak dikenal (envelope standar, bukan HTML bawaan Express)
app.use((req, res) => {
    res.status(404).json({ success: false, message: "Endpoint tidak ditemukan." });
});

// Global error handler (harus 4 argumen)
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
    console.error("[GlobalError]", err);
    res.status(err.status ?? 500).json({ success: false, message: err.message ?? "Internal server error" });
});

export default app;