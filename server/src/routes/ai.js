import express from 'express';
import { body, validationResult } from 'express-validator';
import { prisma } from '../server.js';
import { authenticateToken } from '../middleware/auth.js';
import aiService from '../services/aiService.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

// Get AI-powered matchmaking suggestions
router.post('/matchmaking', authenticateToken, [
  body('gameId').isString().notEmpty(),
  body('skillLevel').optional().isInt({ min: 1, max: 10 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { gameId, skillLevel = 1 } = req.body;
    const userId = req.user.id;

    // Get user stats
    const userStats = await prisma.gameStat.findUnique({
      where: {
        userId_gameId: {
          userId,
          gameId
        }
      }
    });

    // Get user's general stats
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        level: true,
        xp: true,
        totalGamesPlayed: true,
        totalWins: true
      }
    });

    // Get available players for the game
    const availablePlayers = await prisma.gameStat.findMany({
      where: {
        gameId,
        userId: { not: userId }
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            level: true
          }
        }
      },
      take: 10
    });

    // Prepare stats for AI
    const statsForAI = {
      level: user.level,
      winRate: userStats ? (userStats.wins / userStats.gamesPlayed) * 100 : 0,
      gamesPlayed: userStats?.gamesPlayed || 0,
      averageScore: userStats?.averageScore || 0
    };

    const playersForAI = availablePlayers.map(player => ({
      id: player.user.id,
      level: player.user.level,
      winRate: (player.wins / player.gamesPlayed) * 100,
      gamesPlayed: player.gamesPlayed
    }));

    // Get AI recommendation
    const recommendation = await aiService.findOptimalMatch(
      userId,
      gameId,
      statsForAI,
      playersForAI
    );

    logger.info(`AI matchmaking recommendation for user ${userId}:`, recommendation);

    res.json({
      message: 'Matchmaking recommendation generated',
      recommendation
    });

  } catch (error) {
    logger.error('AI matchmaking error:', error);
    res.status(500).json({
      error: 'Failed to generate matchmaking recommendation',
      message: 'An error occurred while generating AI recommendations'
    });
  }
});

// Generate AI trivia
router.post('/trivia/generate', authenticateToken, [
  body('gameId').isString().notEmpty(),
  body('difficulty').optional().isIn(['easy', 'medium', 'hard'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { gameId, difficulty = 'medium' } = req.body;

    // Check if user is admin
    if (!req.user.isAdmin) {
      return res.status(403).json({
        error: 'Access denied',
        message: 'Only administrators can generate trivia'
      });
    }

    // Generate AI trivia
    const trivia = await aiService.generateTrivia(gameId, difficulty);

    // Save to database
    const savedTrivia = await prisma.trivia.create({
      data: {
        gameId: trivia.gameId,
        question: trivia.question,
        answer: trivia.correctAnswer,
        options: trivia.options,
        difficulty: trivia.difficulty
      }
    });

    logger.info(`AI trivia generated for game ${gameId} by admin ${req.user.username}`);

    res.status(201).json({
      message: 'Trivia generated successfully',
      trivia: {
        ...savedTrivia,
        explanation: trivia.explanation,
        culturalContext: trivia.culturalContext
      }
    });

  } catch (error) {
    logger.error('AI trivia generation error:', error);
    res.status(500).json({
      error: 'Failed to generate trivia',
      message: 'An error occurred while generating AI trivia'
    });
  }
});

// Get personalized learning content
router.post('/learning', authenticateToken, [
  body('gameId').isString().notEmpty(),
  body('learningGoals').optional().isArray()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { gameId, learningGoals = [] } = req.body;
    const userId = req.user.id;

    // Get user stats
    const userStats = await prisma.gameStat.findUnique({
      where: {
        userId_gameId: {
          userId,
          gameId
        }
      }
    });

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { level: true }
    });

    // Generate learning content
    const learningContent = await aiService.generateLearningContent(
      gameId,
      user.level,
      learningGoals
    );

    logger.info(`AI learning content generated for user ${userId} and game ${gameId}`);

    res.json({
      message: 'Learning content generated successfully',
      content: learningContent
    });

  } catch (error) {
    logger.error('AI learning content generation error:', error);
    res.status(500).json({
      error: 'Failed to generate learning content',
      message: 'An error occurred while generating AI learning content'
    });
  }
});

// Get personalized game recommendations
router.get('/recommendations', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    // Get user stats
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        level: true,
        xp: true,
        totalGamesPlayed: true,
        totalWins: true
      }
    });

    // Get user's game history
    const gameHistory = await prisma.gameStat.findMany({
      where: { userId },
      include: {
        game: {
          select: {
            id: true,
            name: true,
            displayName: true
          }
        }
      },
      orderBy: {
        gamesPlayed: 'desc'
      },
      take: 5
    });

    // Prepare data for AI
    const userStats = {
      level: user.level,
      winRate: user.totalGamesPlayed > 0 ? (user.totalWins / user.totalGamesPlayed) * 100 : 0,
      gamesPlayed: user.totalGamesPlayed
    };

    // Generate recommendations
    const recommendations = await aiService.generateGameRecommendations(
      userId,
      userStats,
      gameHistory
    );

    logger.info(`AI game recommendations generated for user ${userId}`);

    res.json({
      message: 'Game recommendations generated successfully',
      recommendations
    });

  } catch (error) {
    logger.error('AI game recommendations error:', error);
    res.status(500).json({
      error: 'Failed to generate game recommendations',
      message: 'An error occurred while generating AI recommendations'
    });
  }
});

// Get AI-powered game analysis
router.post('/analysis', authenticateToken, [
  body('gameId').isString().notEmpty(),
  body('matchData').isObject()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { gameId, matchData } = req.body;
    const userId = req.user.id;

    // This would analyze match performance and provide insights
    // For now, return a basic analysis structure
    const analysis = {
      performance: {
        score: matchData.score || 0,
        accuracy: matchData.accuracy || 0,
        efficiency: matchData.efficiency || 0
      },
      improvements: [
        'Focus on timing your throws better',
        'Practice your aim in different positions',
        'Work on your reaction speed'
      ],
      strengths: [
        'Good strategic thinking',
        'Consistent performance',
        'Quick adaptation'
      ],
      nextSteps: [
        'Try playing against higher-level opponents',
        'Practice the advanced techniques',
        'Join a tournament to test your skills'
      ]
    };

    logger.info(`AI game analysis generated for user ${userId} and game ${gameId}`);

    res.json({
      message: 'Game analysis generated successfully',
      analysis
    });

  } catch (error) {
    logger.error('AI game analysis error:', error);
    res.status(500).json({
      error: 'Failed to generate game analysis',
      message: 'An error occurred while generating AI analysis'
    });
  }
});

export default router;
