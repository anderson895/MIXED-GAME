import express from 'express';
import { body, validationResult } from 'express-validator';
import { prisma } from '../server.js';
import { optionalAuth, authenticateToken } from '../middleware/auth.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

// Get all games
router.get('/', optionalAuth, async (req, res) => {
  try {
    const games = await prisma.game.findMany({
      where: {
        isActive: true
      },
      select: {
        id: true,
        name: true,
        displayName: true,
        description: true,
        minPlayers: true,
        maxPlayers: true,
        createdAt: true
      },
      orderBy: {
        displayName: 'asc'
      }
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

// Get specific game
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params;

    const game = await prisma.game.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        displayName: true,
        description: true,
        minPlayers: true,
        maxPlayers: true,
        isActive: true,
        createdAt: true
      }
    });

    if (!game) {
      return res.status(404).json({
        error: 'Game not found',
        message: 'The requested game does not exist'
      });
    }

    // Get game statistics if user is authenticated
    let gameStats = null;
    if (req.user) {
      gameStats = await prisma.gameStat.findUnique({
        where: {
          userId_gameId: {
            userId: req.user.id,
            gameId: id
          }
        }
      });
    }

    // Get top players for this game
    const topPlayers = await prisma.gameStat.findMany({
      where: { gameId: id },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            avatar: true,
            level: true
          }
        }
      },
      orderBy: [
        { winRate: 'desc' },
        { bestScore: 'desc' }
      ],
      take: 10
    });

    res.json({
      game,
      gameStats,
      topPlayers
    });

  } catch (error) {
    logger.error('Get game error:', error);
    res.status(500).json({
      error: 'Failed to get game',
      message: 'An error occurred while fetching game data'
    });
  }
});

// Get game leaderboard
router.get('/:id/leaderboard', async (req, res) => {
  try {
    const { id } = req.params;
    const { limit = 100 } = req.query;

    const leaderboard = await prisma.gameStat.findMany({
      where: { 
        gameId: id,
        gamesPlayed: { gt: 0 } // Only include players who have played at least one game
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            avatar: true,
            level: true,
            xp: true
          }
        }
      },
      orderBy: [
        { winRate: 'desc' },
        { bestScore: 'desc' },
        { gamesPlayed: 'desc' }
      ],
      take: parseInt(limit)
    });

    // Format leaderboard data for frontend
    const formattedLeaderboard = leaderboard.map(stat => ({
      user: stat.user,
      gamesPlayed: stat.gamesPlayed,
      wins: stat.wins,
      losses: stat.losses,
      bestScore: stat.bestScore,
      winRate: stat.winRate,
      averageScore: stat.averageScore
    }));

    res.json({
      leaderboard: formattedLeaderboard,
      total: formattedLeaderboard.length
    });

  } catch (error) {
    logger.error('Get game leaderboard error:', error);
    res.status(500).json({
      error: 'Failed to get game leaderboard',
      message: 'An error occurred while fetching leaderboard data'
    });
  }
});

// Get active matches for a game
router.get('/:id/matches', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const { status = 'WAITING', limit = 20 } = req.query;

    const matches = await prisma.match.findMany({
      where: {
        gameId: id,
        status: status.toUpperCase()
      },
      include: {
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
      },
      orderBy: {
        createdAt: 'desc'
      },
      take: parseInt(limit)
    });

    res.json({ matches });

  } catch (error) {
    logger.error('Get game matches error:', error);
    res.status(500).json({
      error: 'Failed to get game matches',
      message: 'An error occurred while fetching matches'
    });
  }
});

// Save single-player game result
router.post('/:id/save-result', authenticateToken, [
  body('score').isInt({ min: 0 }),
  body('duration').optional().isInt({ min: 1 }),
  body('difficulty').optional().isInt({ min: 1, max: 10 }),
  body('roundsCompleted').optional().isInt({ min: 0 }),
  body('isVictory').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { id: gameId } = req.params;
    const { score, duration, difficulty = 1, roundsCompleted = 0, isVictory = false } = req.body;
    const userId = req.user.id;

    // Verify game exists
    const game = await prisma.game.findUnique({
      where: { id: gameId }
    });

    if (!game) {
      return res.status(404).json({
        error: 'Game not found',
        message: 'The requested game does not exist'
      });
    }

    // Calculate XP based on score and performance
    const baseXP = Math.floor(score * 2); // 2 XP per point
    const difficultyBonus = difficulty * 5; // Bonus XP for higher difficulty
    const victoryBonus = isVictory ? 50 : 0; // Bonus XP for victory
    const roundsBonus = roundsCompleted * 10; // Bonus XP for completing rounds
    const totalXP = baseXP + difficultyBonus + victoryBonus + roundsBonus;

    // Update user XP and level
    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        xp: { increment: totalXP },
        totalGamesPlayed: { increment: 1 },
        ...(isVictory && { totalWins: { increment: 1 } }),
        ...(!isVictory && { totalLosses: { increment: 1 } })
      }
    });

    // Calculate new level based on XP
    const newLevel = Math.floor(updatedUser.xp / 1000) + 1;
    if (newLevel > updatedUser.level) {
      await prisma.user.update({
        where: { id: userId },
        data: { level: newLevel }
      });
    }

    // Update or create game statistics
    const gameStat = await prisma.gameStat.upsert({
      where: {
        userId_gameId: {
          userId,
          gameId
        }
      },
      update: {
        gamesPlayed: { increment: 1 },
        ...(isVictory && { wins: { increment: 1 } }),
        ...(!isVictory && { losses: { increment: 1 } }),
        totalScore: { increment: score },
        bestScore: Math.max(score, await getCurrentBestScore(userId, gameId))
      },
      create: {
        userId,
        gameId,
        gamesPlayed: 1,
        wins: isVictory ? 1 : 0,
        losses: isVictory ? 0 : 1,
        totalScore: score,
        bestScore: score,
        averageScore: score,
        winRate: isVictory ? 100 : 0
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

    // Check for achievements
    await checkAndAwardAchievements(userId, gameId, score, isVictory, updatedUser.level);

    logger.info(`Game result saved for user ${userId} in game ${gameId}: ${score} points, ${totalXP} XP awarded`);

    res.json({
      message: 'Game result saved successfully',
      xpAwarded: totalXP,
      newLevel: newLevel > updatedUser.level ? newLevel : updatedUser.level,
      gameStats: {
        totalScore: gameStat.totalScore,
        bestScore: gameStat.bestScore,
        winRate: winRate,
        gamesPlayed: gameStat.gamesPlayed
      }
    });

  } catch (error) {
    logger.error('Save game result error:', error);
    res.status(500).json({
      error: 'Failed to save game result',
      message: 'An error occurred while saving the game result'
    });
  }
});

// Helper function to get current best score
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

// Helper function to check and award achievements
async function checkAndAwardAchievements(userId, gameId, score, isVictory, level) {
  try {
    const achievements = await prisma.achievement.findMany({
      where: { isActive: true }
    });

    for (const achievement of achievements) {
      // Check if user already has this achievement
      const existingAchievement = await prisma.userAchievement.findUnique({
        where: {
          userId_achievementId: {
            userId,
            achievementId: achievement.id
          }
        }
      });

      if (existingAchievement) continue;

      let shouldAward = false;
      const condition = JSON.parse(achievement.condition);

      // Check different achievement conditions
      switch (condition.type) {
        case 'first_victory':
          shouldAward = isVictory;
          break;
        case 'high_score':
          shouldAward = score >= condition.minScore;
          break;
        case 'level_reached':
          shouldAward = level >= condition.minLevel;
          break;
        case 'games_played':
          const gameStats = await prisma.gameStat.findUnique({
            where: {
              userId_gameId: {
                userId,
                gameId
              }
            }
          });
          shouldAward = gameStats && gameStats.gamesPlayed >= condition.minGames;
          break;
        case 'win_streak':
          // This would require more complex logic to track streaks
          break;
      }

      if (shouldAward) {
        await prisma.userAchievement.create({
          data: {
            userId,
            achievementId: achievement.id
          }
        });

        // Award XP for achievement
        if (achievement.xpReward > 0) {
          await prisma.user.update({
            where: { id: userId },
            data: {
              xp: { increment: achievement.xpReward }
            }
          });
        }

        logger.info(`Achievement "${achievement.name}" awarded to user ${userId}`);
      }
    }
  } catch (error) {
    logger.error('Check achievements error:', error);
  }
}

export default router;
