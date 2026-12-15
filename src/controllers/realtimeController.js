import RealtimeService from "../services/realtimeService.js";

const RealtimeController = {
    getConfig(req, res) {
        try {
            const config = RealtimeService.getChannelConfig();
            return res.status(200).json({ success: true, data: config });
        } catch (err) {
            return res.status(err.status ?? 500).json({ success: false, message: err.message });
        }
    },
};

export default RealtimeController;
