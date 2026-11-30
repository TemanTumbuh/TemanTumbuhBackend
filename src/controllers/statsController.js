import StatsService from "../services/statsService.js";

function handleError(res, err, tag) {
    if (!err.status) console.error(`[${tag}]`, err);
    return res.status(err.status ?? 500).json({ success: false, message: err.message ?? "Internal server error" });
}

const StatsController = {
    // GET /api/v1/stats/users
    async userCount(req, res) {
        try {
            const data = await StatsService.getUserCount();
            return res.status(200).json({ success: true, data });
        } catch (err) {
            return handleError(res, err, "StatsController.userCount");
        }
    },

    // GET /api/v1/stats/overview
    async overview(req, res) {
        try {
            const data = await StatsService.getOverview();
            return res.status(200).json({ success: true, data });
        } catch (err) {
            return handleError(res, err, "StatsController.overview");
        }
    },

    // GET /api/users/:id/stats
    async userStats(req, res) {
        try {
            const data = await StatsService.getUserStats(req.params.id, req.user);
            return res.status(200).json({ success: true, data });
        } catch (err) {
            return handleError(res, err, "StatsController.userStats");
        }
    },
};

export default StatsController;