import express from 'express';
import { body, validationResult } from 'express-validator';
import { prisma } from '../server.js';
import { authenticateToken, optionalAuth } from '../middleware/auth.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

// Get trivia for a specific game
router.get('/game/:gameId', optionalAuth, async (req, res) => {
  try {
    const { gameId } = req.params;
    const { difficulty, limit = 10 } = req.query;

    const where = {
      gameId,
      isActive: true,
      ...(difficulty && { difficulty: difficulty.toUpperCase() })
    };

    const trivia = await prisma.trivia.findMany({
      where,
      select: {
        id: true,
        question: true,
        options: true,
        difficulty: true,
        game: {
          select: {
            id: true,
            displayName: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      },
      take: parseInt(limit)
    });

    res.json({ trivia });

  } catch (error) {
    logger.error('Get trivia error:', error);
    res.status(500).json({
      error: 'Failed to get trivia',
      message: 'An error occurred while fetching trivia'
    });
  }
});

// Get random trivia
router.get('/random', optionalAuth, async (req, res) => {
  try {
    const { gameId, difficulty, count = 5 } = req.query;

    const where = {
      isActive: true,
      ...(gameId && { gameId }),
      ...(difficulty && { difficulty: difficulty.toUpperCase() })
    };

    // Get total count for random selection
    const totalCount = await prisma.trivia.count({ where });

    if (totalCount === 0) {
      return res.json({ trivia: [] });
    }

    // Get random trivia
    const trivia = await prisma.trivia.findMany({
      where,
      select: {
        id: true,
        question: true,
        options: true,
        difficulty: true,
        game: {
          select: {
            id: true,
            displayName: true
          }
        }
      },
      take: Math.min(parseInt(count), totalCount),
      skip: Math.floor(Math.random() * Math.max(0, totalCount - parseInt(count)))
    });

    res.json({ trivia });

  } catch (error) {
    logger.error('Get random trivia error:', error);
    res.status(500).json({
      error: 'Failed to get random trivia',
      message: 'An error occurred while fetching random trivia'
    });
  }
});

// Submit trivia answer
router.post('/:id/answer', authenticateToken, [
  body('answer').isString().notEmpty()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { id } = req.params;
    const { answer } = req.body;

    // Get trivia
    const trivia = await prisma.trivia.findUnique({
      where: { id }
    });

    if (!trivia || !trivia.isActive) {
      return res.status(404).json({
        error: 'Trivia not found',
        message: 'The requested trivia does not exist or is not active'
      });
    }

    // Check if user already answered this trivia
    const existingAnswer = await prisma.triviaAnswer.findUnique({
      where: {
        userId_triviaId: {
          userId: req.user.id,
          triviaId: id
        }
      }
    });

    if (existingAnswer) {
      return res.status(400).json({
        error: 'Already answered',
        message: 'You have already answered this trivia question'
      });
    }

    // Check if answer is correct
    const isCorrect = answer.toLowerCase().trim() === trivia.answer.toLowerCase().trim();

    // Save answer
    const triviaAnswer = await prisma.triviaAnswer.create({
      data: {
        userId: req.user.id,
        triviaId: id,
        answer,
        isCorrect
      }
    });

    // Award XP for correct answers
    let xpAwarded = 0;
    if (isCorrect) {
      const xpRewards = {
        EASY: 10,
        MEDIUM: 20,
        HARD: 30
      };
      xpAwarded = xpRewards[trivia.difficulty] || 10;

      // Update user XP
      await prisma.user.update({
        where: { id: req.user.id },
        data: {
          xp: { increment: xpAwarded }
        }
      });
    }

    logger.info(`User ${req.user.username} answered trivia ${id}: ${isCorrect ? 'correct' : 'incorrect'}`);

    res.json({
      message: 'Answer submitted successfully',
      isCorrect,
      correctAnswer: trivia.answer,
      xpAwarded
    });

  } catch (error) {
    logger.error('Submit trivia answer error:', error);
    res.status(500).json({
      error: 'Failed to submit answer',
      message: 'An error occurred while submitting your answer'
    });
  }
});

// Get user's trivia statistics
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const { gameId } = req.query;

    const where = {
      userId: req.user.id,
      ...(gameId && {
        trivia: {
          gameId
        }
      })
    };

    const [
      totalAnswers,
      correctAnswers,
      triviaStats
    ] = await Promise.all([
      prisma.triviaAnswer.count({ where }),
      prisma.triviaAnswer.count({
        where: {
          ...where,
          isCorrect: true
        }
      }),
      prisma.triviaAnswer.groupBy({
        by: ['isCorrect'],
        where,
        _count: {
          isCorrect: true
        }
      })
    ]);

    const accuracy = totalAnswers > 0 ? (correctAnswers / totalAnswers) * 100 : 0;

    res.json({
      statistics: {
        totalAnswers,
        correctAnswers,
        incorrectAnswers: totalAnswers - correctAnswers,
        accuracy: Math.round(accuracy * 100) / 100
      }
    });

  } catch (error) {
    logger.error('Get trivia stats error:', error);
    res.status(500).json({
      error: 'Failed to get trivia statistics',
      message: 'An error occurred while fetching trivia statistics'
    });
  }
});

// Get trivia leaderboard
router.get('/leaderboard', async (req, res) => {
  try {
    const { gameId, limit = 50 } = req.query;

    const where = {
      ...(gameId && {
        trivia: {
          gameId
        }
      })
    };

    const leaderboard = await prisma.triviaAnswer.groupBy({
      by: ['userId'],
      where: {
        ...where,
        isCorrect: true
      },
      _count: {
        isCorrect: true
      },
      orderBy: {
        _count: {
          isCorrect: 'desc'
        }
      },
      take: parseInt(limit)
    });

    // Get user details for leaderboard
    const userIds = leaderboard.map(item => item.userId);
    const users = await prisma.user.findMany({
      where: {
        id: { in: userIds }
      },
      select: {
        id: true,
        username: true,
        avatar: true,
        level: true
      }
    });

    const leaderboardWithUsers = leaderboard.map(item => {
      const user = users.find(u => u.id === item.userId);
      return {
        user,
        correctAnswers: item._count.isCorrect
      };
    });

    res.json({
      leaderboard: leaderboardWithUsers
    });

  } catch (error) {
    logger.error('Get trivia leaderboard error:', error);
    res.status(500).json({
      error: 'Failed to get trivia leaderboard',
      message: 'An error occurred while fetching trivia leaderboard'
    });
  }
});

export default router;
