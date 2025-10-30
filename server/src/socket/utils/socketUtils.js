import { logger } from '../../utils/logger.js';
import { PrismaClient } from '@prisma/client';
import validator from 'validator';

const prisma = new PrismaClient();

/**
 * Socket utility functions for common operations
 */
export const socketUtils = {
  /**
   * Initialize socket with metadata
   * @param {Object} socket - Socket instance
   */
  initializeSocket(socket) {
    socket.connectionTime = Date.now();
    // Don't override authentication state if already set by middleware
    if (socket.isAuthenticated === undefined) {
      socket.isAuthenticated = false;
    }
    // Don't override userId if already set by middleware
    if (socket.userId === undefined) {
      socket.userId = null;
    }
    socket.lastChatMessage = null;
    socket.eventCount = 0;
  },

  /**
   * Clean up socket resources on disconnect
   * @param {Object} socket - Socket instance
   */
  async cleanupSocket(socket) {
    try {
      // Clean up rooms - use the built-in rooms property
      if (socket.rooms && socket.rooms.size > 0) {
        const rooms = Array.from(socket.rooms);
        for (const room of rooms) {
          if (room !== socket.id) { // Don't leave the socket's own room
            socket.leave(room);
            logger.info(`[${socket.id}] Left room: ${room}`);
          }
        }
      }
      
      // If user was authenticated, notify other users in their active matches
      if (socket.userId) {
        // Find active matches for this user
        const activeMatches = await prisma.matchParticipant.findMany({
          where: {
            userId: socket.userId,
            match: {
              status: { in: ['WAITING', 'IN_PROGRESS'] }
            }
          },
          include: { match: true }
        });
        
        // Notify other players in each match
        for (const participant of activeMatches) {
          socket.to(`match-${participant.matchId}`).emit('player-disconnected', {
            playerId: socket.userId,
            matchId: participant.matchId,
            timestamp: new Date().toISOString()
          });
          
          logger.info(`[${socket.id}] Notified match ${participant.matchId} of player disconnect`);
        }
      }
    } catch (error) {
      logger.error(`[${socket.id}] Socket cleanup error:`, error);
    }
  },

  /**
   * Validate CUID input (Prisma's collision-resistant unique identifier)
   * @param {string} cuid - CUID to validate
   * @returns {boolean} - True if valid CUID
   */
  isValidCUID(cuid) {
    // CUID format: 25 characters, starts with 'c', contains alphanumeric characters
    return cuid && 
           typeof cuid === 'string' && 
           cuid.length === 25 && 
           cuid.startsWith('c') && 
           /^[a-z0-9]+$/.test(cuid);
  },

  /**
   * Validate UUID input (for backward compatibility)
   * @param {string} uuid - UUID to validate
   * @returns {boolean} - True if valid UUID
   */
  isValidUUID(uuid) {
    return uuid && validator.isUUID(uuid);
  },

  /**
   * Validate position data
   * @param {Object} position - Position object
   * @returns {boolean} - True if valid position
   */
  isValidPosition(position) {
    return position && 
           typeof position === 'object' && 
           typeof position.x === 'number' && 
           typeof position.y === 'number' &&
           !isNaN(position.x) && 
           !isNaN(position.y);
  },

  /**
   * Validate score data
   * @param {number} score - Score value
   * @returns {boolean} - True if valid score
   */
  isValidScore(score) {
    return typeof score === 'number' && 
           score >= 0 && 
           score <= 1000 && 
           !isNaN(score);
  },

  /**
   * Validate message data
   * @param {string} message - Message text
   * @returns {boolean} - True if valid message
   */
  isValidMessage(message) {
    return message && 
           typeof message === 'string' && 
           message.trim().length > 0 && 
           message.length <= 500;
  },

  /**
   * Check rate limit for chat messages
   * @param {Object} socket - Socket instance
   * @returns {boolean} - True if within rate limit
   */
  checkChatRateLimit(socket) {
    const now = Date.now();
    if (!socket.lastChatMessage) {
      socket.lastChatMessage = now;
      return true;
    }
    
    if (now - socket.lastChatMessage < 1000) { // 1 second between messages
      return false;
    }
    
    socket.lastChatMessage = now;
    return true;
  },

  /**
   * Get online users in a match
   * @param {string} matchId - Match ID
   * @returns {Array} - Array of online users
   */
  async getOnlineUsersInMatch(matchId) {
    try {
      const participants = await prisma.matchParticipant.findMany({
        where: { matchId },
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
      });
      
      return participants.map(p => ({
        id: p.user.id,
        username: p.user.username,
        avatar: p.user.avatar,
        level: p.user.level,
        joinedAt: p.createdAt
      }));
    } catch (error) {
      logger.error('Error getting online users in match:', error);
      return [];
    }
  },

  /**
   * Emit error to socket
   * @param {Object} socket - Socket instance
   * @param {string} event - Error event name
   * @param {string} message - Error message
   */
  emitError(socket, event, message) {
    socket.emit(event, { 
      message, 
      timestamp: new Date().toISOString() 
    });
  },

  /**
   * Emit success to socket
   * @param {Object} socket - Socket instance
   * @param {string} event - Success event name
   * @param {Object} data - Success data
   */
  emitSuccess(socket, event, data) {
    socket.emit(event, { 
      ...data, 
      timestamp: new Date().toISOString() 
    });
  }
};
