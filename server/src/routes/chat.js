import express from 'express';
import { prisma } from '../server.js';
import { authenticateToken } from '../middleware/auth.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

// Get chat history for a game/room
router.get('/:gameId', authenticateToken, async (req, res) => {
  try {
    const { gameId } = req.params;
    const { room } = req.query;
    
    logger.info(`Fetching chat history for game: ${gameId}, room: ${room}`);
    
    // Get chat messages for the specific game and room
    const messages = await prisma.chatMessage.findMany({
      where: {
        gameId,
        room: room || `game-${gameId}`
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            avatar: true
          }
        }
      },
      orderBy: {
        createdAt: 'asc'
      },
      take: 50 // Limit to last 50 messages
    });

    res.json({
      success: true,
      messages
    });
  } catch (error) {
    console.error('Error fetching chat history:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch chat history'
    });
  }
});

// Get chat history for a specific match
router.get('/match/:matchId', authenticateToken, async (req, res) => {
  try {
    const { matchId } = req.params;
    
    logger.info(`Fetching match chat history for match: ${matchId}`);
    
    // Get chat messages for the specific match
    const messages = await prisma.chatMessage.findMany({
      where: {
        room: `match-chat-${matchId}`
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            avatar: true
          }
        }
      },
      orderBy: {
        createdAt: 'asc'
      },
      take: 50 // Limit to last 50 messages
    });

    res.json({
      success: true,
      messages
    });
  } catch (error) {
    console.error('Error fetching match chat history:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch match chat history'
    });
  }
});

export default router;
