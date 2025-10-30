import express from 'express';
import { body, validationResult } from 'express-validator';
import { prisma } from '../server.js';
import { authenticateToken, optionalAuth } from '../middleware/auth.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

// Get global leaderboard (must be before /:id route)
router.get('/leaderboard', async (req, res) => {
  try {
    const { limit = 100 } = req.query;

    // Global leaderboard - show all active users sorted by XP
    const leaderboard = await prisma.user.findMany({
      select: {
        id: true,
        username: true,
        avatar: true,
        xp: true,
        level: true,
        totalGamesPlayed: true,
        totalWins: true,
        totalLosses: true
      },
      where: {
        isActive: true,
        totalGamesPlayed: { gt: 0 } // Only include users who have played at least one game
      },
      orderBy: [
        { xp: 'desc' },
        { level: 'desc' },
        { totalWins: 'desc' }
      ],
      take: parseInt(limit)
    });

    // Format leaderboard data for frontend
    const formattedLeaderboard = leaderboard.map(user => ({
      user: {
        id: user.id,
        username: user.username,
        avatar: user.avatar,
        level: user.level
      },
      xp: user.xp,
      totalWins: user.totalWins,
      totalGamesPlayed: user.totalGamesPlayed
    }));

    res.json({
      leaderboard: formattedLeaderboard,
      total: formattedLeaderboard.length
    });

  } catch (error) {
    logger.error('Get leaderboard error:', error);
    res.status(500).json({
      error: 'Failed to get leaderboard',
      message: 'An error occurred while fetching leaderboard data'
    });
  }
});

// Get user profile
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params;

    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        username: true,
        firstName: true,
        lastName: true,
        avatar: true,
        xp: true,
        level: true,
        totalGamesPlayed: true,
        totalWins: true,
        totalLosses: true,
        isFamilyMode: true,
        createdAt: true
      }
    });

    if (!user) {
      return res.status(404).json({
        error: 'User not found',
        message: 'The requested user does not exist'
      });
    }

    // Get user's game stats
    const gameStats = await prisma.gameStat.findMany({
      where: { userId: id },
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
      }
    });

    // Get user's achievements
    const achievements = await prisma.userAchievement.findMany({
      where: { userId: id },
      include: {
        achievement: true
      },
      orderBy: {
        unlockedAt: 'desc'
      }
    });

    res.json({
      user,
      gameStats,
      achievements
    });

  } catch (error) {
    logger.error('Get user profile error:', error);
    res.status(500).json({
      error: 'Failed to get user profile',
      message: 'An error occurred while fetching user data'
    });
  }
});

// Update user profile
router.put('/profile', authenticateToken, [
  body('firstName').optional().isLength({ min: 1, max: 50 }),
  body('lastName').optional().isLength({ min: 1, max: 50 }),
  body('isFamilyMode').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { firstName, lastName, isFamilyMode } = req.body;

    const updatedUser = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        ...(firstName !== undefined && { firstName }),
        ...(lastName !== undefined && { lastName }),
        ...(isFamilyMode !== undefined && { isFamilyMode })
      },
      select: {
        id: true,
        email: true,
        username: true,
        firstName: true,
        lastName: true,
        avatar: true,
        isActive: true,
        isAdmin: true,
        isFamilyMode: true,
        xp: true,
        level: true,
        updatedAt: true
      }
    });

    logger.info(`User profile updated: ${req.user.username}`);

    res.json({
      message: 'Profile updated successfully',
      user: updatedUser
    });

  } catch (error) {
    logger.error('Update profile error:', error);
    res.status(500).json({
      error: 'Failed to update profile',
      message: 'An error occurred while updating profile'
    });
  }
});

// Update user avatar
router.put('/profile/avatar', authenticateToken, async (req, res) => {
  try {
    // Get the avatar URL from request body (client will send base64 or URL)
    const { avatar } = req.body;

    if (!avatar) {
      return res.status(400).json({
        error: 'Validation failed',
        message: 'Avatar is required'
      });
    }

    // For now, we'll store the base64 string directly
    // In production, you'd want to upload to a storage service like AWS S3 or Cloudinary
    const updatedUser = await prisma.user.update({
      where: { id: req.user.id },
      data: { avatar },
      select: {
        id: true,
        email: true,
        username: true,
        avatar: true,
        firstName: true,
        lastName: true,
        level: true,
        xp: true
      }
    });

    logger.info(`Avatar updated for user: ${req.user.username}`);

    res.json({
      message: 'Profile picture updated successfully',
      user: updatedUser
    });

  } catch (error) {
    logger.error('Update avatar error:', error);
    res.status(500).json({
      error: 'Failed to update profile picture',
      message: 'An error occurred while updating profile picture'
    });
  }
});

// Change user password
router.put('/profile/password', authenticateToken, [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { currentPassword, newPassword } = req.body;

    // Get user with password
    const user = await prisma.user.findUnique({
      where: { id: req.user.id }
    });

    if (!user) {
      return res.status(404).json({
        error: 'User not found',
        message: 'The requested user does not exist'
      });
    }

    // Verify current password (you'll need to import bcrypt or your password hashing function)
    const bcrypt = require('bcryptjs');
    const isValidPassword = await bcrypt.compare(currentPassword, user.password);

    if (!isValidPassword) {
      return res.status(401).json({
        error: 'Invalid password',
        message: 'Current password is incorrect'
      });
    }

    // Hash new password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    // Update password
    await prisma.user.update({
      where: { id: req.user.id },
      data: { password: hashedPassword }
    });

    logger.info(`Password changed for user: ${req.user.username}`);

    res.json({
      message: 'Password changed successfully'
    });

  } catch (error) {
    logger.error('Change password error:', error);
    res.status(500).json({
      error: 'Failed to change password',
      message: 'An error occurred while changing password'
    });
  }
});

// Get global leaderboard
router.get('/leaderboard', async (req, res) => {
  try {
    const { limit = 100 } = req.query;

    // Global leaderboard - show all active users sorted by XP
    const leaderboard = await prisma.user.findMany({
      select: {
        id: true,
        username: true,
        avatar: true,
        xp: true,
        level: true,
        totalGamesPlayed: true,
        totalWins: true,
        totalLosses: true
      },
      where: {
        isActive: true,
        totalGamesPlayed: { gt: 0 } // Only include users who have played at least one game
      },
      orderBy: [
        { xp: 'desc' },
        { level: 'desc' },
        { totalWins: 'desc' }
      ],
      take: parseInt(limit)
    });

    // Format leaderboard data for frontend
    const formattedLeaderboard = leaderboard.map(user => ({
      user: {
        id: user.id,
        username: user.username,
        avatar: user.avatar,
        level: user.level
      },
      xp: user.xp,
      totalWins: user.totalWins,
      totalGamesPlayed: user.totalGamesPlayed
    }));

    res.json({
      leaderboard: formattedLeaderboard,
      total: formattedLeaderboard.length
    });

  } catch (error) {
    logger.error('Get leaderboard error:', error);
    res.status(500).json({
      error: 'Failed to get leaderboard',
      message: 'An error occurred while fetching leaderboard data'
    });
  }
});

// Get user's match history
router.get('/:id/matches', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const { limit = 20, offset = 0 } = req.query;

    const matches = await prisma.matchParticipant.findMany({
      where: { userId: id },
      include: {
        match: {
          include: {
            game: {
              select: {
                id: true,
                name: true,
                displayName: true
              }
            },
            winner: {
              select: {
                id: true,
                username: true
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
        }
      },
      orderBy: {
        joinedAt: 'desc'
      },
      take: parseInt(limit),
      skip: parseInt(offset)
    });

    res.json({
      matches,
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        total: matches.length
      }
    });

  } catch (error) {
    logger.error('Get match history error:', error);
    res.status(500).json({
      error: 'Failed to get match history',
      message: 'An error occurred while fetching match history'
    });
  }
});

export default router;
