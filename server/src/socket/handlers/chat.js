import { logger } from '../../utils/logger.js';
import { PrismaClient } from '@prisma/client';
import validator from 'validator';
import xss from 'xss';
import { socketUtils } from '../utils/socketUtils.js';

const prisma = new PrismaClient();

/**
 * Chat event handlers for Socket.IO
 * @param {Object} io - Socket.IO server instance
 * @param {Object} socket - Socket instance
 */
export const chatHandlers = (io, socket) => {
  const connectionId = socket.id;

  /**
   * Helper function to check authentication
   */
  const requireAuth = (callback) => {
    return (data) => {
      if (!socket.isAuthenticated) {
        socketUtils.emitError(socket, 'auth-required', 'Authentication required');
        return;
      }
      callback(data);
    };
  };

  /**
   * Enhanced match chat room management
   */
  socket.on('join-match-chat', requireAuth(async (data) => {
    try {
      const { matchId } = data;
      
      // Validate input
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'chat-error', 'Invalid match ID');
        return;
      }
      
      // Verify match exists and user is participant
      const match = await prisma.match.findUnique({
        where: { id: matchId },
        include: {
          participants: {
            where: { userId: socket.userId }
          }
        }
      });
      
      if (!match) {
        socketUtils.emitError(socket, 'chat-error', 'Match not found');
        return;
      }
      
      if (match.participants.length === 0) {
        socketUtils.emitError(socket, 'chat-error', 'You are not a participant in this match');
        return;
      }
      
      // Join the match chat room
      socket.join(`match-chat-${matchId}`);
      
      // Get user information
      const user = await prisma.user.findUnique({
        where: { id: socket.userId },
        select: {
          id: true,
          username: true,
          avatar: true
        }
      });
      
      if (user) {
        // Notify other users in the match that someone joined
        socket.to(`match-chat-${matchId}`).emit('user-joined-chat', {
          ...user,
          timestamp: new Date().toISOString()
        });
        
        // Send current online users to the new user
        const onlineUsers = await socketUtils.getOnlineUsersInMatch(matchId);
        socketUtils.emitSuccess(socket, 'online-users-chat', { users: onlineUsers });
        
        logger.info(`[${connectionId}] User ${user.username} joined match chat ${matchId}`);
      }
    } catch (error) {
      logger.error(`[${connectionId}] Join match chat error:`, error);
      socketUtils.emitError(socket, 'chat-error', 'Failed to join chat');
    }
  }));

  socket.on('leave-match-chat', requireAuth(async (data) => {
    try {
      const { matchId } = data;
      
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'chat-error', 'Invalid match ID');
        return;
      }
      
      // Leave the match chat room
      socket.leave(`match-chat-${matchId}`);
      
      // Get user information
      const user = await prisma.user.findUnique({
        where: { id: socket.userId },
        select: {
          id: true,
          username: true,
          avatar: true
        }
      });
      
      if (user) {
        // Notify other users in the match that someone left
        socket.to(`match-chat-${matchId}`).emit('user-left-chat', {
          ...user,
          timestamp: new Date().toISOString()
        });
        
        logger.info(`[${connectionId}] User ${user.username} left match chat ${matchId}`);
      }
    } catch (error) {
      logger.error(`[${connectionId}] Leave match chat error:`, error);
    }
  }));

  /**
   * Enhanced chat messages with validation and rate limiting
   */
  socket.on('chat-message', requireAuth(async (data) => {
    try {
      const { gameId, message, room } = data;
      
      // Validate input
      if (!socketUtils.isValidMessage(message)) {
        socketUtils.emitError(socket, 'chat-error', 'Message cannot be empty or too long');
        return;
      }
      
      // Sanitize message to prevent XSS
      const sanitizedMessage = xss(message.trim());
      
      // Rate limiting for chat messages
      if (!socketUtils.checkChatRateLimit(socket)) {
        socketUtils.emitError(socket, 'chat-error', 'Please wait before sending another message');
        return;
      }
      
      // Save message to database
      const chatMessage = await prisma.chatMessage.create({
        data: {
          userId: socket.userId,
          gameId: gameId || null,
          message: sanitizedMessage,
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
        }
      });
      
      // Format the message for client
      const formattedMessage = {
        id: chatMessage.id,
        userId: chatMessage.userId,
        username: chatMessage.user.username,
        avatar: chatMessage.user.avatar,
        message: chatMessage.message,
        timestamp: chatMessage.createdAt,
        type: 'user'
      };
      
      // Broadcast to room
      const targetRoom = room || `game-${gameId}`;
      io.to(targetRoom).emit('chat-message', formattedMessage);
      
      logger.info(`[${connectionId}] Chat message sent to room ${targetRoom}`);
      
    } catch (error) {
      logger.error(`[${connectionId}] Chat message error:`, error);
      socketUtils.emitError(socket, 'chat-error', 'Failed to send message');
    }
  }));

  /**
   * Get chat history
   */
  socket.on('get-chat-history', requireAuth(async (data) => {
    try {
      const { room, limit = 50 } = data;
      
      if (!room) {
        socketUtils.emitError(socket, 'chat-error', 'Room ID required');
        return;
      }
      
      const messages = await prisma.chatMessage.findMany({
        where: { room },
        include: {
          user: {
            select: {
              id: true,
              username: true,
              avatar: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        take: Math.min(limit, 100) // Max 100 messages
      });
      
      const formattedMessages = messages.reverse().map(msg => ({
        id: msg.id,
        userId: msg.userId,
        username: msg.user.username,
        avatar: msg.user.avatar,
        message: msg.message,
        timestamp: msg.createdAt,
        type: 'user'
      }));
      
      socketUtils.emitSuccess(socket, 'chat-history', { 
        messages: formattedMessages,
        room 
      });
      
    } catch (error) {
      logger.error(`[${connectionId}] Get chat history error:`, error);
      socketUtils.emitError(socket, 'chat-error', 'Failed to get chat history');
    }
  }));

  /**
   * Typing indicator
   */
  socket.on('typing-start', requireAuth((data) => {
    try {
      const { room } = data;
      
      if (!room) {
        return;
      }
      
      socket.to(room).emit('user-typing', {
        userId: socket.userId,
        username: socket.username,
        isTyping: true,
        timestamp: new Date().toISOString()
      });
      
    } catch (error) {
      logger.error(`[${connectionId}] Typing start error:`, error);
    }
  }));

  socket.on('typing-stop', requireAuth((data) => {
    try {
      const { room } = data;
      
      if (!room) {
        return;
      }
      
      socket.to(room).emit('user-typing', {
        userId: socket.userId,
        username: socket.username,
        isTyping: false,
        timestamp: new Date().toISOString()
      });
      
    } catch (error) {
      logger.error(`[${connectionId}] Typing stop error:`, error);
    }
  }));
};
