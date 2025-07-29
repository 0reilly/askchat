import express from 'express';
import { protect, requireAuth } from '../middleware/auth';
import { IUser } from '../models/User';
import { agentService } from '../services/agentService';
import dotenv from 'dotenv';

dotenv.config();

const router = express.Router();

// Health check for internal agent service
router.get('/health', async (req, res) => {
  try {
    const sessions = await agentService.listSessions();
    res.json({ 
      success: true, 
      agentStatus: {
        status: 'healthy',
        service: 'internal-agent-service',
        activeSessions: sessions.length
      }
    });
  } catch (error: any) {
    console.error('Internal agent service health check failed:', error.message);
    res.status(503).json({ 
      success: false, 
      error: 'Internal agent service not available'
    });
  }
});

// Get agent sessions
router.get('/sessions', protect, requireAuth, async (req, res) => {
  try {
    const sessions = await agentService.listSessions();
    
    res.json({
      success: true,
      sessions: sessions
    });
  } catch (error: any) {
    console.error('Failed to get agent sessions:', error.message);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to retrieve agent sessions' 
    });
  }
});

// Get specific agent session info
router.get('/sessions/:sessionId', protect, requireAuth, async (req, res) => {
  const { sessionId } = req.params;

  try {
    const sessionInfo = await agentService.getSessionInfo(sessionId);
    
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
  } catch (error: any) {
    console.error('Failed to get agent session info:', error.message);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to retrieve agent session info' 
    });
  }
});

// Delete agent session
router.delete('/sessions/:sessionId', protect, requireAuth, async (req, res) => {
  const { sessionId } = req.params;

  try {
    const deleted = agentService.deleteSession(sessionId);
    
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
  } catch (error: any) {
    console.error('Failed to delete agent session:', error.message);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to delete agent session' 
    });
  }
});

// Get todos for a specific session
router.get('/sessions/:sessionId/todos', protect, requireAuth, async (req, res) => {
  const { sessionId } = req.params;
  const { status_filter } = req.query;

  try {
    const session = agentService.getOrCreateSession(sessionId);
    const result = await agentService.listTodos(session, { status_filter });
    
    res.json(JSON.parse(result));
  } catch (error: any) {
    console.error('Failed to get session todos:', error.message);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to retrieve session todos' 
    });
  }
});

export default router; 