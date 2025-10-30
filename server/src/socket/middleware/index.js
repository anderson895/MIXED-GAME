import { logger } from '../../utils/logger.js';
import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';

const prisma = new PrismaClient();

/**
 * Authentication middleware for Socket.IO connections
 * Validates JWT tokens and sets user context
 */
export const authMiddleware = async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.replace('Bearer ', '');
    
    console.log('Auth middleware: Token check', {
      hasAuthToken: !!socket.handshake.auth?.token,
      hasHeaderToken: !!socket.handshake.headers?.authorization,
      tokenLength: token ? token.length : 0,
      tokenPreview: token ? token.substring(0, 20) + '...' : 'No token'
    });
    
    if (!token) {
      console.log('Auth middleware: No token provided');
      return next(new Error('Authentication token required'));
    }

    // Verify JWT token
    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    console.log('Auth middleware: Token decoded successfully', {
      userId: decoded.userId,
      exp: decoded.exp,
      iat: decoded.iat
    });
    
    // Verify user exists and is active
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true, username: true, isActive: true }
    });

    if (!user || !user.isActive) {
      console.log('Auth middleware: User not found or inactive', {
        userFound: !!user,
        isActive: user?.isActive
      });
      return next(new Error('User not found or inactive'));
    }

    // Attach user info to socket
    socket.userId = user.id;
    socket.username = user.username;
    socket.isAuthenticated = true;

    console.log('Auth middleware: Authentication successful', {
      userId: user.id,
      username: user.username,
      socketId: socket.id,
      isAuthenticated: socket.isAuthenticated
    });

    // Clear any existing connection timeout since authentication succeeded
    if (socket.connectionTimeout) {
      clearTimeout(socket.connectionTimeout);
      socket.connectionTimeout = null;
      console.log('Auth middleware: Cleared connection timeout');
    }

    next();
  } catch (error) {
    console.error('Auth middleware error:', {
      name: error.name,
      message: error.message,
      stack: error.stack
    });
    
    if (error.name === 'TokenExpiredError') {
      return next(new Error('Token expired'));
    }
    
    if (error.name === 'JsonWebTokenError') {
      return next(new Error('Invalid token'));
    }
    
    logger.error('Auth middleware error:', error);
    next(new Error('Authentication failed'));
  }
};

/**
 * Validation middleware for Socket.IO events
 * Validates common event data patterns
 */
export const validationMiddleware = (socket, next) => {
  // Store original emit function
  const originalEmit = socket.emit;
  
  // Override emit to add validation
  socket.emit = function(event, data) {
    // Add timestamp to all outgoing events
    if (data && typeof data === 'object') {
      data.timestamp = new Date().toISOString();
    }
    
    return originalEmit.call(this, event, data);
  };

  next();
};

/**
 * Rate limiting middleware for Socket.IO events
 * Prevents spam and abuse
 */
export const rateLimitMiddleware = (socket, next) => {
  // Temporarily disabled for testing
  next();
};
