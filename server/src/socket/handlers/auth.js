import { logger } from '../../utils/logger.js';
import { PrismaClient } from '@prisma/client';
import validator from 'validator';
import { socketUtils } from '../utils/socketUtils.js';

const prisma = new PrismaClient();

/**
 * Authentication event handlers for Socket.IO
 * @param {Object} io - Socket.IO server instance
 * @param {Object} socket - Socket instance
 */
export const authHandlers = (io, socket) => {
  const connectionId = socket.id;

  /**
   * Enhanced authentication with validation
   */
  socket.on('authenticate', async (data) => {
    try {
      // Validate input
      if (!data || !data.userId || !validator.isUUID(data.userId)) {
        socketUtils.emitError(socket, 'auth-error', 'Invalid authentication data');
        return;
      }
      
      // Verify user exists and is active
      const user = await prisma.user.findUnique({
        where: { id: data.userId },
        select: { id: true, username: true, isActive: true }
      });
      
      if (!user || !user.isActive) {
        socketUtils.emitError(socket, 'auth-error', 'User not found or inactive');
        return;
      }
      
      // Clear timeout and mark as authenticated
      if (socket.connectionTimeout) {
        clearTimeout(socket.connectionTimeout);
      }
      
      socket.isAuthenticated = true;
      socket.userId = data.userId;
      socket.username = user.username;
      
      logger.info(`[${connectionId}] Socket authenticated with user: ${user.username} (${data.userId})`);
      
      socketUtils.emitSuccess(socket, 'authenticated', { 
        userId: data.userId,
        username: user.username
      });
      
    } catch (error) {
      logger.error(`[${connectionId}] Authentication error:`, error);
      socketUtils.emitError(socket, 'auth-error', 'Authentication failed');
    }
  });

  /**
   * Check authentication status
   */
  socket.on('check-auth', () => {
    socketUtils.emitSuccess(socket, 'auth-status', {
      isAuthenticated: socket.isAuthenticated,
      userId: socket.userId,
      username: socket.username
    });
  });

  /**
   * Logout handler
   */
  socket.on('logout', async () => {
    try {
      if (socket.isAuthenticated) {
        logger.info(`[${connectionId}] User ${socket.username} logged out`);
        
        // Clean up socket state
        socket.isAuthenticated = false;
        socket.userId = null;
        socket.username = null;
        
        // Leave all rooms
        const rooms = Array.from(socket.rooms);
        for (const room of rooms) {
          if (room !== socket.id) { // Don't leave the socket's own room
            socket.leave(room);
          }
        }
        
        socketUtils.emitSuccess(socket, 'logged-out', {
          message: 'Successfully logged out'
        });
      } else {
        socketUtils.emitError(socket, 'auth-error', 'Not authenticated');
      }
    } catch (error) {
      logger.error(`[${connectionId}] Logout error:`, error);
      socketUtils.emitError(socket, 'auth-error', 'Logout failed');
    }
  });
};
