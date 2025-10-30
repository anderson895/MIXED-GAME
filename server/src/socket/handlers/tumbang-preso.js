import { logger } from '../../utils/logger.js';
import validator from 'validator';
import xss from 'xss';
import { socketUtils } from '../utils/socketUtils.js';

/**
 * Tumbang Preso-specific event handlers for Socket.IO
 * @param {Object} io - Socket.IO server instance
 * @param {Object} socket - Socket instance
 */
export const tumbangPresoHandlers = (io, socket) => {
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
   * Tumbang Preso-specific events with validation
   */
  socket.on('tumbang-preso-player-move', requireAuth((data) => {
    try {
      const { matchId, position } = data;

      // Validate input
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'tumbang-preso-error', 'Invalid match ID');
        return;
      }

      if (!socketUtils.isValidPosition(position)) {
        socketUtils.emitError(socket, 'tumbang-preso-error', 'Invalid position data');
        return;
      }

      socket.to(`match-${matchId}`).emit('tumbang-preso-player-move', {
        playerId: socket.userId,
        position: {
          x: Math.round(position.x * 100) / 100, // Round to 2 decimal places
          y: Math.round(position.y * 100) / 100
        },
        timestamp: new Date().toISOString()
      });

      logger.info(`[${connectionId}] Tumbang Preso player move sent for match ${matchId}`);
    } catch (error) {
      logger.error(`[${connectionId}] Tumbang Preso player move error:`, error);
      socketUtils.emitError(socket, 'tumbang-preso-error', 'Failed to send player move');
    }
  }));

  socket.on('tumbang-preso-slipper-thrown', requireAuth((data) => {
    try {
      const { matchId, slipperData } = data;

      // Validate input
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'tumbang-preso-error', 'Invalid match ID');
        return;
      }

      if (!slipperData || typeof slipperData !== 'object') {
        socketUtils.emitError(socket, 'tumbang-preso-error', 'Invalid slipper data');
        return;
      }

      socket.to(`match-${matchId}`).emit('tumbang-preso-slipper-thrown', {
        playerId: socket.userId,
        slipperData: slipperData,
        timestamp: new Date().toISOString()
      });

      logger.info(`[${connectionId}] Tumbang Preso slipper thrown sent for match ${matchId}`);
    } catch (error) {
      logger.error(`[${connectionId}] Tumbang Preso slipper thrown error:`, error);
      socketUtils.emitError(socket, 'tumbang-preso-error', 'Failed to send slipper throw');
    }
  }));

  socket.on('tumbang-preso-game-state', requireAuth((data) => {
    try {
      const { matchId, gameState } = data;

      // Validate input
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'tumbang-preso-error', 'Invalid match ID');
        return;
      }

      if (!gameState || typeof gameState !== 'object') {
        socketUtils.emitError(socket, 'tumbang-preso-error', 'Invalid game state');
        return;
      }

      // Sanitize game state
      const sanitizedGameState = JSON.parse(xss(JSON.stringify(gameState)));

      socket.to(`match-${matchId}`).emit('tumbang-preso-game-state', {
        playerId: socket.userId,
        gameState: sanitizedGameState,
        timestamp: new Date().toISOString()
      });

      logger.info(`[${connectionId}] Tumbang Preso game state sent for match ${matchId}`);
    } catch (error) {
      logger.error(`[${connectionId}] Tumbang Preso game state error:`, error);
      socketUtils.emitError(socket, 'tumbang-preso-error', 'Failed to send game state');
    }
  }));

  socket.on('tumbang-preso-game-end', requireAuth((data) => {
    try {
      const { matchId, finalScore } = data;

      // Validate input
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'tumbang-preso-error', 'Invalid match ID');
        return;
      }

      if (!socketUtils.isValidScore(finalScore)) {
        socketUtils.emitError(socket, 'tumbang-preso-error', 'Invalid final score');
        return;
      }

      socket.to(`match-${matchId}`).emit('tumbang-preso-game-end', {
        playerId: socket.userId,
        finalScore: Math.round(finalScore),
        timestamp: new Date().toISOString()
      });

      logger.info(`[${connectionId}] Tumbang Preso game end sent for match ${matchId}`);
    } catch (error) {
      logger.error(`[${connectionId}] Tumbang Preso game end error:`, error);
      socketUtils.emitError(socket, 'tumbang-preso-error', 'Failed to end game');
    }
  }));
};

