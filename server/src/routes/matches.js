import express from 'express';
import { body, validationResult } from 'express-validator';
import { prisma } from '../server.js';
import { authenticateToken, optionalAuth } from '../middleware/auth.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

// Get matches/lobbies list
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { 
      gameId, 
      status = 'WAITING', 
      limit = 20, 
      offset = 0 
    } = req.query;

    const where = {};
    
    if (gameId) {
      where.gameId = gameId;
    }
    
    if (status) {
      where.status = status;
    }

    const matches = await prisma.match.findMany({
      where,
      include: {
        game: {
          select: {
            id: true,
            name: true,
            displayName: true
          }
        },
        participants: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                avatar: true,
                level: true
              }
            }
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      },
      take: parseInt(limit),
      skip: parseInt(offset)
    });

    res.json({
      matches,
      total: matches.length,
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

  } catch (error) {
    logger.error('Get matches error:', error);
    res.status(500).json({
      error: 'Failed to get matches',
      message: 'An error occurred while fetching matches'
    });
  }
});

// Create a new match
router.post('/', authenticateToken, [
  body('gameId').isString().notEmpty(),
  body('mode').optional().isIn(['SINGLE_PLAYER', 'MULTIPLAYER', 'TOURNAMENT']),
  body('maxPlayers').optional().isInt({ min: 1, max: 8 }),
  body('lobbyName').optional().isString().isLength({ max: 50 }),
  body('isPrivate').optional().isBoolean(),
  body('password').optional().isString().isLength({ max: 20 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { 
      gameId, 
      mode = 'MULTIPLAYER', 
      maxPlayers = 4,
      lobbyName,
      isPrivate = false,
      password
    } = req.body;

    // Verify game exists and is active
    const game = await prisma.game.findUnique({
      where: { id: gameId }
    });

    if (!game || !game.isActive) {
      return res.status(404).json({
        error: 'Game not found',
        message: 'The requested game does not exist or is not active'
      });
    }

    // Create match with lobby data
    const matchData = {
      gameId,
      mode,
      maxPlayers,
      currentPlayers: 1,
      status: 'WAITING'
    };

    // Add lobby-specific fields if provided
    if (lobbyName) {
      matchData.lobbyName = lobbyName;
    }
    if (isPrivate) {
      matchData.isPrivate = isPrivate;
    }
    if (password) {
      matchData.password = password;
    }

    const match = await prisma.match.create({
      data: matchData,
      include: {
        game: {
          select: {
            id: true,
            name: true,
            displayName: true
          }
        },
        participants: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                avatar: true,
                level: true
              }
            }
          }
        }
      }
    });

    // Add creator as first participant
    await prisma.matchParticipant.create({
      data: {
        matchId: match.id,
        userId: req.user.id
      }
    });

    // Get the updated match with participants
    const updatedMatch = await prisma.match.findUnique({
      where: { id: match.id },
      include: {
        game: {
          select: {
            id: true,
            name: true,
            displayName: true
          }
        },
        participants: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                avatar: true,
                level: true
              }
            }
          }
        }
      }
    });

    logger.info(`Match created: ${match.id} by user ${req.user.username}`);

    res.status(201).json({
      message: 'Match created successfully',
      match: updatedMatch
    });

  } catch (error) {
    logger.error('Create match error:', error);
    res.status(500).json({
      error: 'Failed to create match',
      message: 'An error occurred while creating the match'
    });
  }
});

// Get user's lobbies
router.get('/my-lobbies', authenticateToken, async (req, res) => {
  try {
    const { gameId, status } = req.query;

    const where = {
      participants: {
        some: {
          userId: req.user.id
        }
      }
    };
    
    if (gameId) {
      where.gameId = gameId;
    }
    
    // Only filter by status if it's not 'ALL'
    if (status && status !== 'ALL') {
      where.status = status;
    }

    const matches = await prisma.match.findMany({
      where,
      include: {
        game: {
          select: {
            id: true,
            name: true,
            displayName: true
          }
        },
        participants: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                avatar: true,
                level: true
              }
            }
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    res.json({
      matches,
      total: matches.length
    });

  } catch (error) {
    logger.error('Get my lobbies error:', error);
    res.status(500).json({
      error: 'Failed to get my lobbies',
      message: 'An error occurred while fetching your lobbies'
    });
  }
});

// Join a match
router.post('/:id/join', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    // Get match
    const match = await prisma.match.findUnique({
      where: { id },
      include: {
        participants: true
      }
    });

    if (!match) {
      return res.status(404).json({
        error: 'Match not found',
        message: 'The requested match does not exist'
      });
    }

    if (match.status !== 'WAITING') {
      return res.status(400).json({
        error: 'Cannot join match',
        message: 'Match is not accepting new players'
      });
    }

    if (match.currentPlayers >= match.maxPlayers) {
      return res.status(400).json({
        error: 'Match is full',
        message: 'The match has reached maximum players'
      });
    }

    // Check if user is already in the match
    const existingParticipant = match.participants.find(
      p => p.userId === req.user.id
    );

    if (existingParticipant) {
      return res.status(400).json({
        error: 'Already in match',
        message: 'You are already participating in this match'
      });
    }

    // Add user to match
    await prisma.matchParticipant.create({
      data: {
        matchId: id,
        userId: req.user.id
      }
    });

    // Update match player count
    const updatedMatch = await prisma.match.update({
      where: { id },
      data: {
        currentPlayers: {
          increment: 1
        }
      },
      include: {
        game: {
          select: {
            id: true,
            name: true,
            displayName: true
          }
        },
        participants: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                avatar: true
              }
            }
          }
        }
      }
    });

    logger.info(`User ${req.user.username} joined match ${id}`);

    res.json({
      message: 'Successfully joined match',
      match: updatedMatch
    });

  } catch (error) {
    logger.error('Join match error:', error);
    res.status(500).json({
      error: 'Failed to join match',
      message: 'An error occurred while joining the match'
    });
  }
});

// Leave a match
router.post('/:id/leave', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    // Remove user from match
    const deletedParticipant = await prisma.matchParticipant.deleteMany({
      where: {
        matchId: id,
        userId: req.user.id
      }
    });

    if (deletedParticipant.count === 0) {
      return res.status(404).json({
        error: 'Not in match',
        message: 'You are not participating in this match'
      });
    }

    // Update match player count
    const updatedMatch = await prisma.match.update({
      where: { id },
      data: {
        currentPlayers: {
          decrement: 1
        }
      }
    });

    // If no players left, cancel the match
    if (updatedMatch.currentPlayers === 0) {
      await prisma.match.update({
        where: { id },
        data: {
          status: 'CANCELLED'
        }
      });
    }

    logger.info(`User ${req.user.username} left match ${id}`);

    res.json({
      message: 'Successfully left match'
    });

  } catch (error) {
    logger.error('Leave match error:', error);
    res.status(500).json({
      error: 'Failed to leave match',
      message: 'An error occurred while leaving the match'
    });
  }
});

// Abandon/Force leave a match (including IN_PROGRESS matches)
router.post('/:id/abandon', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    // Check if user is in this match
    const participant = await prisma.matchParticipant.findUnique({
      where: {
        matchId_userId: {
          matchId: id,
          userId: req.user.id
        }
      }
    });

    if (!participant) {
      return res.status(404).json({
        error: 'Not in match',
        message: 'You are not participating in this match'
      });
    }

    // Remove user from match
    await prisma.matchParticipant.delete({
      where: {
        matchId_userId: {
          matchId: id,
          userId: req.user.id
        }
      }
    });

    // Update match player count
    const updatedMatch = await prisma.match.update({
      where: { id },
      data: {
        currentPlayers: {
          decrement: 1
        }
      }
    });

    // If no players left, mark match as abandoned
    if (updatedMatch.currentPlayers === 0) {
      await prisma.match.update({
        where: { id },
        data: {
          status: 'CANCELLED'
        }
      });
    }

    logger.info(`User ${req.user.username} abandoned match ${id}`);

    res.json({
      message: 'Successfully abandoned match',
      match: updatedMatch
    });

  } catch (error) {
    logger.error('Abandon match error:', error);
    res.status(500).json({
      error: 'Failed to abandon match',
      message: 'An error occurred while abandoning the match'
    });
  }
});

// Get match details
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params;

    const match = await prisma.match.findUnique({
      where: { id },
      include: {
        game: {
          select: {
            id: true,
            name: true,
            displayName: true,
            description: true
          }
        },
        participants: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                avatar: true,
                level: true
              }
            }
          }
        },
        winner: {
          select: {
            id: true,
            username: true,
            avatar: true
          }
        }
      }
    });

    if (!match) {
      return res.status(404).json({
        error: 'Match not found',
        message: 'The requested match does not exist'
      });
    }

    res.json({ match });

  } catch (error) {
    logger.error('Get match error:', error);
    res.status(500).json({
      error: 'Failed to get match',
      message: 'An error occurred while fetching match data'
    });
  }
});

// Update match result
router.put('/:id/result', authenticateToken, [
  body('scores').isObject(),
  body('winnerId').optional().isString(),
  body('duration').optional().isInt({ min: 1 })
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
    const { scores, winnerId, duration } = req.body;

    // Get match
    const match = await prisma.match.findUnique({
      where: { id },
      include: {
        participants: true
      }
    });

    if (!match) {
      return res.status(404).json({
        error: 'Match not found',
        message: 'The requested match does not exist'
      });
    }

    if (match.status !== 'IN_PROGRESS') {
      return res.status(400).json({
        error: 'Invalid match status',
        message: 'Match is not in progress'
      });
    }

    // Update match
    const updatedMatch = await prisma.match.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        winnerId,
        scores,
        duration,
        endedAt: new Date()
      }
    });

    // Update participant scores
    for (const [userId, score] of Object.entries(scores)) {
      await prisma.matchParticipant.updateMany({
        where: {
          matchId: id,
          userId
        },
        data: {
          score: parseInt(score)
        }
      });
    }

    // Update user and game statistics
    await updateGameStatistics(id, scores, winnerId);

    logger.info(`Match ${id} completed with winner: ${winnerId}`);

    res.json({
      message: 'Match result updated successfully',
      match: updatedMatch
    });

  } catch (error) {
    logger.error('Update match result error:', error);
    res.status(500).json({
      error: 'Failed to update match result',
      message: 'An error occurred while updating match result'
    });
  }
});

// Helper function to update game statistics
async function updateGameStatistics(matchId, scores, winnerId) {
  try {
    const match = await prisma.match.findUnique({
      where: { id: matchId },
      include: {
        participants: true
      }
    });

    for (const participant of match.participants) {
      const isWinner = participant.userId === winnerId;
      const score = scores[participant.userId] || 0;

      // Update user stats
      await prisma.user.update({
        where: { id: participant.userId },
        data: {
          totalGamesPlayed: { increment: 1 },
          ...(isWinner && { totalWins: { increment: 1 } }),
          ...(!isWinner && { totalLosses: { increment: 1 } })
        }
      });

      // Update or create game stats
      const gameStat = await prisma.gameStat.upsert({
        where: {
          userId_gameId: {
            userId: participant.userId,
            gameId: match.gameId
          }
        },
        update: {
          gamesPlayed: { increment: 1 },
          ...(isWinner && { wins: { increment: 1 } }),
          ...(!isWinner && { losses: { increment: 1 } }),
          totalScore: { increment: score },
          bestScore: Math.max(score, await getCurrentBestScore(participant.userId, match.gameId))
        },
        create: {
          userId: participant.userId,
          gameId: match.gameId,
          gamesPlayed: 1,
          wins: isWinner ? 1 : 0,
          losses: isWinner ? 0 : 1,
          totalScore: score,
          bestScore: score,
          averageScore: score,
          winRate: isWinner ? 100 : 0
        }
      });

      // Recalculate win rate and average score
      const winRate = (gameStat.wins / gameStat.gamesPlayed) * 100;
      const averageScore = gameStat.totalScore / gameStat.gamesPlayed;

      await prisma.gameStat.update({
        where: { id: gameStat.id },
        data: {
          winRate,
          averageScore
        }
      });
    }
  } catch (error) {
    logger.error('Update game statistics error:', error);
  }
}

async function getCurrentBestScore(userId, gameId) {
  const gameStat = await prisma.gameStat.findUnique({
    where: {
      userId_gameId: {
        userId,
        gameId
      }
    }
  });
  return gameStat?.bestScore || 0;
}

export default router;
