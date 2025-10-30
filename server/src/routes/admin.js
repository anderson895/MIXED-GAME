import express from 'express';
import { body, validationResult } from 'express-validator';
import { prisma } from '../server.js';
import { authenticateToken, requireAdmin } from '../middleware/auth.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

// Apply admin middleware to all routes
router.use(authenticateToken);
router.use(requireAdmin);

// Get dashboard statistics
router.get('/dashboard', async (req, res) => {
  try {
    const [
      totalUsers,
      activeUsers,
      totalGames,
      activeGames,
      totalMatches,
      todayMatches,
      totalTrivia,
      activeTrivia
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { isActive: true } }),
      prisma.game.count(),
      prisma.game.count({ where: { isActive: true } }),
      prisma.match.count(),
      prisma.match.count({
        where: {
          createdAt: {
            gte: new Date(new Date().setHours(0, 0, 0, 0))
          }
        }
      }),
      prisma.trivia.count(),
      prisma.trivia.count({ where: { isActive: true } })
    ]);

    // Get user registration data for last 7 days
    const userRegistrations = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);

      const count = await prisma.user.count({
        where: {
          createdAt: {
            gte: date,
            lt: nextDate
          }
        }
      });

      userRegistrations.push({
        date: date.toISOString().split('T')[0],
        count
      });
    }

    // Get matches played data for last 7 days
    const matchesPlayed = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);

      const count = await prisma.match.count({
        where: {
          createdAt: {
            gte: date,
            lt: nextDate
          }
        }
      });

      matchesPlayed.push({
        date: date.toISOString().split('T')[0],
        count
      });
    }

    // Get game popularity stats
    const allGames = await prisma.game.findMany({
      select: {
        id: true,
        displayName: true,
        isActive: true
      }
    });

    // Get match counts for each game
    const gameStatsWithMatches = await Promise.all(
      allGames.map(async (game) => {
        const matchCount = await prisma.match.count({
          where: { gameId: game.id }
        });
        return {
          ...game,
          matchCount
        };
      })
    );

    // Sort by match count and take top 5
    const gameStats = gameStatsWithMatches
      .sort((a, b) => b.matchCount - a.matchCount)
      .slice(0, 5);

    // Get user activity stats
    const userStats = await prisma.user.findMany({
      select: {
        level: true,
        totalGamesPlayed: true,
        totalWins: true
      },
      where: {
        totalGamesPlayed: { gt: 0 }
      },
      orderBy: { totalGamesPlayed: 'desc' },
      take: 100
    });

    const avgGamesPerUser = userStats.length > 0
      ? userStats.reduce((sum, u) => sum + u.totalGamesPlayed, 0) / userStats.length
      : 0;

    const avgWinsPerUser = userStats.length > 0
      ? userStats.reduce((sum, u) => sum + u.totalWins, 0) / userStats.length
      : 0;

    // Get recent activity
    const recentUsers = await prisma.user.findMany({
      select: {
        id: true,
        username: true,
        email: true,
        createdAt: true,
        isActive: true
      },
      orderBy: { createdAt: 'desc' },
      take: 10
    });

    const recentMatches = await prisma.match.findMany({
      include: {
        game: {
          select: {
            id: true,
            displayName: true
          }
        },
        participants: {
          include: {
            user: {
              select: {
                id: true,
                username: true
              }
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' },
      take: 10
    });

    res.json({
      statistics: {
        users: { total: totalUsers, active: activeUsers },
        games: { total: totalGames, active: activeGames },
        matches: { total: totalMatches, today: todayMatches },
        trivia: { total: totalTrivia, active: activeTrivia },
        avgGamesPerUser: Math.round(avgGamesPerUser * 10) / 10,
        avgWinsPerUser: Math.round(avgWinsPerUser * 10) / 10
      },
      chartData: {
        userRegistrations,
        matchesPlayed,
        gamePopularity: gameStats.map(g => ({
          name: g.displayName,
          matches: g.matchCount || 0
        }))
      },
      recentActivity: {
        users: recentUsers,
        matches: recentMatches
      }
    });

  } catch (error) {
    logger.error('Get dashboard statistics error:', error);
    res.status(500).json({
      error: 'Failed to get dashboard statistics',
      message: 'An error occurred while fetching dashboard data'
    });
  }
});

// User management
router.get('/users', async (req, res) => {
  try {
    const { page = 1, limit = 20, search = '', status = 'all' } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const where = {
      ...(search && {
        OR: [
          { username: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { firstName: { contains: search, mode: 'insensitive' } },
          { lastName: { contains: search, mode: 'insensitive' } }
        ]
      }),
      ...(status !== 'all' && { isActive: status === 'active' })
    };

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          username: true,
          email: true,
          firstName: true,
          lastName: true,
          avatar: true,
          isActive: true,
          isAdmin: true,
          isFamilyMode: true,
          xp: true,
          level: true,
          totalGamesPlayed: true,
          totalWins: true,
          totalLosses: true,
          createdAt: true
        },
        orderBy: { createdAt: 'desc' },
        take: parseInt(limit),
        skip: offset
      }),
      prisma.user.count({ where })
    ]);

    res.json({
      users,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });

  } catch (error) {
    logger.error('Get users error:', error);
    res.status(500).json({
      error: 'Failed to get users',
      message: 'An error occurred while fetching users'
    });
  }
});

// Update user status
router.put('/users/:id/status', [
  body('isActive').isBoolean(),
  body('isAdmin').optional().isBoolean()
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
    const { isActive, isAdmin } = req.body;

    const updatedUser = await prisma.user.update({
      where: { id },
      data: {
        isActive,
        ...(isAdmin !== undefined && { isAdmin })
      },
      select: {
        id: true,
        username: true,
        email: true,
        isActive: true,
        isAdmin: true,
        updatedAt: true
      }
    });

    logger.info(`User ${id} status updated by admin ${req.user.username}`);

    res.json({
      message: 'User status updated successfully',
      user: updatedUser
    });

  } catch (error) {
    logger.error('Update user status error:', error);
    res.status(500).json({
      error: 'Failed to update user status',
      message: 'An error occurred while updating user status'
    });
  }
});

// Game management
router.get('/games', async (req, res) => {
  try {
    const games = await prisma.game.findMany({
      include: {
        _count: {
          select: {
            matches: true,
            gameStats: true
          }
        }
      },
      orderBy: { displayName: 'asc' }
    });

    res.json({ games });

  } catch (error) {
    logger.error('Get games error:', error);
    res.status(500).json({
      error: 'Failed to get games',
      message: 'An error occurred while fetching games'
    });
  }
});

// Toggle game status
router.put('/games/:id/toggle', async (req, res) => {
  try {
    const { id } = req.params;

    const game = await prisma.game.findUnique({
      where: { id }
    });

    if (!game) {
      return res.status(404).json({
        error: 'Game not found',
        message: 'The requested game does not exist'
      });
    }

    const updatedGame = await prisma.game.update({
      where: { id },
      data: {
        isActive: !game.isActive
      }
    });

    logger.info(`Game ${id} status toggled by admin ${req.user.username}`);

    res.json({
      message: 'Game status updated successfully',
      game: updatedGame
    });

  } catch (error) {
    logger.error('Toggle game status error:', error);
    res.status(500).json({
      error: 'Failed to toggle game status',
      message: 'An error occurred while updating game status'
    });
  }
});

// Trivia management
router.get('/trivia', async (req, res) => {
  try {
    const { gameId, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const where = {
      ...(gameId && { gameId })
    };

    const [trivia, total] = await Promise.all([
      prisma.trivia.findMany({
        where,
        include: {
          game: {
            select: {
              id: true,
              displayName: true
            }
          },
          _count: {
            select: {
              answers: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        take: parseInt(limit),
        skip: offset
      }),
      prisma.trivia.count({ where })
    ]);

    res.json({
      trivia,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });

  } catch (error) {
    logger.error('Get trivia error:', error);
    res.status(500).json({
      error: 'Failed to get trivia',
      message: 'An error occurred while fetching trivia'
    });
  }
});

// Events management
router.get('/events', async (req, res) => {
  try {
    const { gameId, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const where = {
      ...(gameId && { gameId })
    };

    const [events, total] = await Promise.all([
      prisma.event.findMany({
        where,
        include: {
          game: {
            select: {
              id: true,
              displayName: true
            }
          },
          participants: true
        },
        orderBy: { startDate: 'desc' },
        take: parseInt(limit),
        skip: offset
      }),
      prisma.event.count({ where })
    ]);

    res.json({
      events,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    logger.error('Get events error:', error);
    res.status(500).json({
      error: 'Failed to get events',
      message: 'An error occurred while fetching events'
    });
  }
});

router.post('/events', [
  body('name').isString().notEmpty(),
  body('description').optional().isString(),
  body('type').isIn(['COMMUNITY','TOURNAMENT','BAYANIHAN_CHALLENGE','SPECIAL']),
  body('startDate').isISO8601(),
  body('endDate').isISO8601(),
  body('gameId').optional().isString(),
  body('maxParticipants').optional().isInt({ min: 1 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { gameId, name, description, type, startDate, endDate, maxParticipants } = req.body;

    if (gameId) {
      const game = await prisma.game.findUnique({ where: { id: gameId } });
      if (!game) {
        return res.status(404).json({ error: 'Game not found', message: 'The specified game does not exist' });
      }
    }

    const event = await prisma.event.create({
      data: {
        gameId: gameId || null,
        name,
        description,
        type,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        isActive: true,
        ...(maxParticipants && { maxParticipants })
      }
    });

    logger.info(`Event created by admin ${req.user.username}: ${event.id}`);
    res.status(201).json({ message: 'Event created successfully', event });
  } catch (error) {
    logger.error('Create event error:', error);
    res.status(500).json({
      error: 'Failed to create event',
      message: 'An error occurred while creating event'
    });
  }
});

router.put('/events/:id/toggle', async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await prisma.event.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: 'Event not found', message: 'The requested event does not exist' });
    }

    const updated = await prisma.event.update({
      where: { id },
      data: { isActive: !existing.isActive }
    });

    logger.info(`Event ${id} status toggled by admin ${req.user.username}`);
    res.json({ message: 'Event status updated successfully', event: updated });
  } catch (error) {
    logger.error('Toggle event status error:', error);
    res.status(500).json({ error: 'Failed to toggle event status', message: 'An error occurred while updating event status' });
  }
});

// Create trivia
router.post('/trivia', [
  body('gameId').isString().notEmpty(),
  body('question').isString().notEmpty(),
  body('answer').isString().notEmpty(),
  body('options').isArray({ min: 2 }),
  body('difficulty').isIn(['EASY', 'MEDIUM', 'HARD'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { gameId, question, answer, options, difficulty } = req.body;

    // Verify game exists
    const game = await prisma.game.findUnique({
      where: { id: gameId }
    });

    if (!game) {
      return res.status(404).json({
        error: 'Game not found',
        message: 'The specified game does not exist'
      });
    }

    const trivia = await prisma.trivia.create({
      data: {
        gameId,
        question,
        answer,
        options,
        difficulty
      },
      include: {
        game: {
          select: {
            id: true,
            displayName: true
          }
        }
      }
    });

    logger.info(`Trivia created by admin ${req.user.username}: ${trivia.id}`);

    res.status(201).json({
      message: 'Trivia created successfully',
      trivia
    });

  } catch (error) {
    logger.error('Create trivia error:', error);
    res.status(500).json({
      error: 'Failed to create trivia',
      message: 'An error occurred while creating trivia'
    });
  }
});

// Toggle trivia status
router.put('/trivia/:id/toggle', async (req, res) => {
  try {
    const { id } = req.params;

    const trivia = await prisma.trivia.findUnique({
      where: { id }
    });

    if (!trivia) {
      return res.status(404).json({
        error: 'Trivia not found',
        message: 'The requested trivia does not exist'
      });
    }

    const updatedTrivia = await prisma.trivia.update({
      where: { id },
      data: {
        isActive: !trivia.isActive
      }
    });

    logger.info(`Trivia ${id} status toggled by admin ${req.user.username}`);

    res.json({
      message: 'Trivia status updated successfully',
      trivia: updatedTrivia
    });

  } catch (error) {
    logger.error('Toggle trivia status error:', error);
    res.status(500).json({
      error: 'Failed to toggle trivia status',
      message: 'An error occurred while updating trivia status'
    });
  }
});

export default router;
