import { logger } from '../../utils/logger.js';
import validator from 'validator';
import xss from 'xss';
import { socketUtils } from '../utils/socketUtils.js';

/**
 * Patintero-specific event handlers for Socket.IO
 * @param {Object} io - Socket.IO server instance
 * @param {Object} socket - Socket instance
 */
export const patinteroHandlers = (io, socket) => {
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
   * Enhanced Patintero-specific events with validation
   */
  socket.on('patintero-player-move', requireAuth((data) => {
    try {
      const { matchId, position } = data;
      
      // Validate input
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'patintero-error', 'Invalid match ID');
        return;
      }
      
      if (!socketUtils.isValidPosition(position)) {
        socketUtils.emitError(socket, 'patintero-error', 'Invalid position data');
        return;
      }
      
      socket.to(`match-${matchId}`).emit('patintero-player-move', {
        playerId: socket.userId,
        position: {
          x: Math.round(position.x * 100) / 100, // Round to 2 decimal places
          y: Math.round(position.y * 100) / 100
        },
        timestamp: new Date().toISOString()
      });
      
      logger.info(`[${connectionId}] Patintero player move sent for match ${matchId}`);
    } catch (error) {
      logger.error(`[${connectionId}] Patintero player move error:`, error);
      socketUtils.emitError(socket, 'patintero-error', 'Failed to send player move');
    }
  }));

  socket.on('patintero-score-update', requireAuth((data) => {
    try {
      const { matchId, score } = data;
      
      // Validate input
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'patintero-error', 'Invalid match ID');
        return;
      }
      
      if (!socketUtils.isValidScore(score)) {
        socketUtils.emitError(socket, 'patintero-error', 'Invalid score value');
        return;
      }
      
      socket.to(`match-${matchId}`).emit('patintero-score-update', {
        playerId: socket.userId,
        score: Math.round(score),
        timestamp: new Date().toISOString()
      });
      
      logger.info(`[${connectionId}] Patintero score update sent for match ${matchId}`);
    } catch (error) {
      logger.error(`[${connectionId}] Patintero score update error:`, error);
      socketUtils.emitError(socket, 'patintero-error', 'Failed to update score');
    }
  }));

  socket.on('patintero-game-state', requireAuth((data) => {
    try {
      const { matchId, gameState } = data;
      
      // Validate input
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'patintero-error', 'Invalid match ID');
        return;
      }
      
      if (!gameState || typeof gameState !== 'object') {
        socketUtils.emitError(socket, 'patintero-error', 'Invalid game state');
        return;
      }
      
      // Sanitize game state
      const sanitizedGameState = JSON.parse(xss(JSON.stringify(gameState)));
      
      socket.to(`match-${matchId}`).emit('patintero-game-state', {
        playerId: socket.userId,
        gameState: sanitizedGameState,
        timestamp: new Date().toISOString()
      });
      
      logger.info(`[${connectionId}] Patintero game state sent for match ${matchId}`);
    } catch (error) {
      logger.error(`[${connectionId}] Patintero game state error:`, error);
      socketUtils.emitError(socket, 'patintero-error', 'Failed to send game state');
    }
  }));

  socket.on('patintero-game-end', requireAuth((data) => {
    try {
      const { matchId, finalScore } = data;
      
      // Validate input
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'patintero-error', 'Invalid match ID');
        return;
      }
      
      if (!socketUtils.isValidScore(finalScore)) {
        socketUtils.emitError(socket, 'patintero-error', 'Invalid final score');
        return;
      }
      
      socket.to(`match-${matchId}`).emit('patintero-game-end', {
        playerId: socket.userId,
        finalScore: Math.round(finalScore),
        timestamp: new Date().toISOString()
      });
      
      logger.info(`[${connectionId}] Patintero game end sent for match ${matchId}`);
    } catch (error) {
      logger.error(`[${connectionId}] Patintero game end error:`, error);
      socketUtils.emitError(socket, 'patintero-error', 'Failed to end game');
    }
  }));

  /**
   * Patintero-specific game events
   */
  socket.on('patintero-player-caught', requireAuth((data) => {
    try {
      const { matchId, caughtPlayerId } = data;
      
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'patintero-error', 'Invalid match ID');
        return;
      }
      
      if (!caughtPlayerId || !socketUtils.isValidUUID(caughtPlayerId)) {
        socketUtils.emitError(socket, 'patintero-error', 'Invalid caught player ID');
        return;
      }
      
      socket.to(`match-${matchId}`).emit('patintero-player-caught', {
        caughtBy: socket.userId,
        caughtPlayerId,
        timestamp: new Date().toISOString()
      });
      
      logger.info(`[${connectionId}] Patintero player caught event sent for match ${matchId}`);
    } catch (error) {
      logger.error(`[${connectionId}] Patintero player caught error:`, error);
      socketUtils.emitError(socket, 'patintero-error', 'Failed to send player caught event');
    }
  }));

  socket.on('patintero-base-reached', requireAuth((data) => {
    try {
      const { matchId, baseId } = data;
      
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'patintero-error', 'Invalid match ID');
        return;
      }
      
      if (!baseId || typeof baseId !== 'string') {
        socketUtils.emitError(socket, 'patintero-error', 'Invalid base ID');
        return;
      }
      
      socket.to(`match-${matchId}`).emit('patintero-base-reached', {
        playerId: socket.userId,
        baseId,
        timestamp: new Date().toISOString()
      });
      
      logger.info(`[${connectionId}] Patintero base reached event sent for match ${matchId}`);
    } catch (error) {
      logger.error(`[${connectionId}] Patintero base reached error:`, error);
      socketUtils.emitError(socket, 'patintero-error', 'Failed to send base reached event');
    }
  }));

  socket.on('patintero-defender-move', requireAuth((data) => {
    try {
      const { matchId, position, defenderId } = data;
      
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'patintero-error', 'Invalid match ID');
        return;
      }
      
      if (!socketUtils.isValidPosition(position)) {
        socketUtils.emitError(socket, 'patintero-error', 'Invalid position data');
        return;
      }
      
      socket.to(`match-${matchId}`).emit('patintero-defender-move', {
        defenderId: defenderId || socket.userId,
        position: {
          x: Math.round(position.x * 100) / 100,
          y: Math.round(position.y * 100) / 100
        },
        timestamp: new Date().toISOString()
      });
      
      logger.info(`[${connectionId}] Patintero defender move sent for match ${matchId}`);
    } catch (error) {
      logger.error(`[${connectionId}] Patintero defender move error:`, error);
      socketUtils.emitError(socket, 'patintero-error', 'Failed to send defender move');
    }
  }));

  /**
   * Patintero game synchronization
   */
  socket.on('patintero-sync-request', requireAuth((data) => {
    try {
      const { matchId } = data;
      
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'patintero-error', 'Invalid match ID');
        return;
      }
      
      // Request game state from other players
      socket.to(`match-${matchId}`).emit('patintero-sync-request', {
        requestedBy: socket.userId,
        timestamp: new Date().toISOString()
      });
      
      logger.info(`[${connectionId}] Patintero sync request sent for match ${matchId}`);
    } catch (error) {
      logger.error(`[${connectionId}] Patintero sync request error:`, error);
      socketUtils.emitError(socket, 'patintero-error', 'Failed to send sync request');
    }
  }));

  socket.on('patintero-sync-response', requireAuth((data) => {
    try {
      const { matchId, gameState, requesterId } = data;
      
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'patintero-error', 'Invalid match ID');
        return;
      }
      
      if (!requesterId || !socketUtils.isValidUUID(requesterId)) {
        socketUtils.emitError(socket, 'patintero-error', 'Invalid requester ID');
        return;
      }
      
      if (!gameState || typeof gameState !== 'object') {
        socketUtils.emitError(socket, 'patintero-error', 'Invalid game state');
        return;
      }
      
      // Send game state to specific requester
      socket.to(`match-${matchId}`).emit('patintero-sync-response', {
        gameState: JSON.parse(xss(JSON.stringify(gameState))),
        fromPlayer: socket.userId,
        timestamp: new Date().toISOString()
      });
      
      logger.info(`[${connectionId}] Patintero sync response sent for match ${matchId}`);
    } catch (error) {
      logger.error(`[${connectionId}] Patintero sync response error:`, error);
      socketUtils.emitError(socket, 'patintero-error', 'Failed to send sync response');
    }
  }));
};
