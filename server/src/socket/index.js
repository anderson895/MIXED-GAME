import { Server } from 'socket.io';
import { logger } from '../utils/logger.js';
import { PrismaClient } from '@prisma/client';
import { authMiddleware, validationMiddleware, rateLimitMiddleware } from './middleware/index.js';

// Import event handlers
import { authHandlers } from './handlers/auth.js';
import { gameHandlers } from './handlers/game.js';
import { lobbyHandlers } from './handlers/lobby.js';
import { chatHandlers } from './handlers/chat.js';
import { matchmakingHandlers } from './handlers/matchmaking.js';
import { patinteroHandlers } from './handlers/patintero.js';
import { luksongBakaHandlers } from './handlers/luksong-baka.js';
import { tumbangPresoHandlers } from './handlers/tumbang-preso.js';

// Import utilities
import { socketUtils } from './utils/socketUtils.js';

// Initialize Prisma client for socket operations
const prisma = new PrismaClient();

/**
 * Initialize Socket.IO server with enhanced configuration
 * @param {Object} server - HTTP server instance
 * @returns {Server} - Configured Socket.IO server
 */
export const initializeSocket = (server) => {
  const io = new Server(server, {
    cors: {
      origin: process.env.CORS_ORIGIN || "http://localhost:5173",
      methods: ["GET", "POST"]
    },
    pingTimeout: 60000, // 60 seconds
    pingInterval: 25000, // 25 seconds
    upgradeTimeout: 10000, // 10 seconds
    allowEIO3: true, // Allow Engine.IO v3 clients
    transports: ['websocket', 'polling'],
    serveClient: false, // Don't serve client files
    maxHttpBufferSize: 1e6, // 1MB max buffer size
    connectionStateRecovery: {
      maxDisconnectionDuration: 2 * 60 * 1000, // 2 minutes
      skipMiddlewares: true,
    }
  });

  // Apply middleware
  io.use(authMiddleware);
  io.use(validationMiddleware);
  io.use(rateLimitMiddleware);

  // Connection handling
  io.on('connection', (socket) => {
    const connectionId = socket.id;
    const clientIP = socket.handshake.address;
    const userAgent = socket.handshake.headers['user-agent'] || 'Unknown';
    
    logger.info(`[${connectionId}] User connected from ${clientIP} - ${userAgent}`);
    
    // Initialize socket metadata
    socketUtils.initializeSocket(socket);
    
    // Set connection timeout - only if not already authenticated
    // Authentication middleware runs before this, so check if already authenticated
    if (!socket.isAuthenticated) {
      const connectionTimeout = setTimeout(() => {
        if (!socket.isAuthenticated) {
          logger.warn(`[${connectionId}] Connection timeout - not authenticated`);
          socket.emit('connection-timeout', { message: 'Authentication timeout' });
          socket.disconnect(true);
        }
      }, 30000); // 30 seconds timeout

      // Store timeout reference for cleanup
      socket.connectionTimeout = connectionTimeout;
    } else {
      logger.info(`[${connectionId}] User already authenticated during connection`);
    }

    // Register event handlers
    authHandlers(io, socket);
    gameHandlers(io, socket);
    lobbyHandlers(io, socket);
    chatHandlers(io, socket);
    matchmakingHandlers(io, socket);
    patinteroHandlers(io, socket);
    luksongBakaHandlers(io, socket);
    tumbangPresoHandlers(io, socket);

    // Enhanced disconnect handling
    socket.on('disconnect', async (reason) => {
      try {
        clearTimeout(connectionTimeout);
        
        const connectionDuration = Date.now() - socket.connectionTime;
        logger.info(`[${connectionId}] User disconnected: ${socket.userId || 'unauthenticated'} - Reason: ${reason} - Duration: ${Math.round(connectionDuration / 1000)}s`);
        
        // Clean up using socket utilities
        await socketUtils.cleanupSocket(socket);
        
      } catch (error) {
        logger.error(`[${connectionId}] Disconnect cleanup error:`, error);
      }
    });

    // Enhanced error handling
    socket.on('error', (error) => {
      logger.error(`[${connectionId}] Socket error for user ${socket.userId || 'unauthenticated'}:`, error);
      
      // Send error to client if possible
      if (socket.connected) {
        socket.emit('socket-error', { 
          message: 'A socket error occurred',
          timestamp: new Date().toISOString()
        });
      }
    });
  });

  return io;
};

export default initializeSocket;
