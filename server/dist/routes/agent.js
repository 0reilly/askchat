"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const auth_1 = require("../middleware/auth");
const agentService_1 = require("../services/agentService");
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const router = express_1.default.Router();
// Health check for internal agent service
router.get('/health', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const sessions = yield agentService_1.agentService.listSessions();
        res.json({
            success: true,
            agentStatus: {
                status: 'healthy',
                service: 'internal-agent-service',
                activeSessions: sessions.length
            }
        });
    }
    catch (error) {
        console.error('Internal agent service health check failed:', error.message);
        res.status(503).json({
            success: false,
            error: 'Internal agent service not available'
        });
    }
}));
// Get agent sessions
router.get('/sessions', auth_1.protect, auth_1.requireAuth, (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const sessions = yield agentService_1.agentService.listSessions();
        res.json({
            success: true,
            sessions: sessions
        });
    }
    catch (error) {
        console.error('Failed to get agent sessions:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to retrieve agent sessions'
        });
    }
}));
// Get specific agent session info
router.get('/sessions/:sessionId', auth_1.protect, auth_1.requireAuth, (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { sessionId } = req.params;
    try {
        const sessionInfo = yield agentService_1.agentService.getSessionInfo(sessionId);
        if (!sessionInfo) {
            return res.status(404).json({
                success: false,
                message: 'Session not found'
            });
        }
        res.json({
            success: true,
            session: sessionInfo
        });
    }
    catch (error) {
        console.error('Failed to get agent session info:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to retrieve agent session info'
        });
    }
}));
// Delete agent session
router.delete('/sessions/:sessionId', auth_1.protect, auth_1.requireAuth, (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { sessionId } = req.params;
    try {
        const deleted = agentService_1.agentService.deleteSession(sessionId);
        if (!deleted) {
            return res.status(404).json({
                success: false,
                message: 'Session not found'
            });
        }
        res.json({
            success: true,
            message: 'Session deleted successfully'
        });
    }
    catch (error) {
        console.error('Failed to delete agent session:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to delete agent session'
        });
    }
}));
// Get todos for a specific session
router.get('/sessions/:sessionId/todos', auth_1.protect, auth_1.requireAuth, (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { sessionId } = req.params;
    const { status_filter } = req.query;
    try {
        const session = agentService_1.agentService.getOrCreateSession(sessionId);
        const result = yield agentService_1.agentService.listTodos(session, { status_filter });
        res.json(JSON.parse(result));
    }
    catch (error) {
        console.error('Failed to get session todos:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to retrieve session todos'
        });
    }
}));
exports.default = router;
