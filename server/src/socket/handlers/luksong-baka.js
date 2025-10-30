import { logger } from '../../utils/logger.js';
import validator from 'validator';
import xss from 'xss';
import { socketUtils } from '../utils/socketUtils.js';

/**
 * Luksong Baka-specific event handlers for Socket.IO
 * @param {Object} io - Socket.IO server instance
 * @param {Object} socket - Socket instance
 */
export const luksongBakaHandlers = (io, socket) => {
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
   * Enhanced Luksong Baka-specific events with validation
   */
  socket.on('luksong-baka-player-move', requireAuth((data) => {
    try {
      const { matchId, position } = data;
      
      // Validate input
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'luksong-baka-error', 'Invalid match ID');
        return;
      }
      
      if (!socketUtils.isValidPosition(position)) {
        socketUtils.emitError(socket, 'luksong-baka-error', 'Invalid position data');
        return;
      }
      
      socket.to(`match-${matchId}`).emit('luksong-baka-player-move', {
        playerId: socket.userId,
        position: {
          x: Math.round(position.x * 100) / 100, // Round to 2 decimal places
          y: Math.round(position.y * 100) / 100
        },
        timestamp: new Date().toISOString()
      });
      
      logger.info(`[${connectionId}] Luksong Baka player move sent for match ${matchId}`);
    } catch (error) {
      logger.error(`[${connectionId}] Luksong Baka player move error:`, error);
      socketUtils.emitError(socket, 'luksong-baka-error', 'Failed to send player move');
    }
  }));

  socket.on('luksong-baka-score-update', requireAuth((data) => {
    try {
      const { matchId, score } = data;
      
      // Validate input
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'luksong-baka-error', 'Invalid match ID');
        return;
      }
      
      if (!socketUtils.isValidScore(score)) {
        socketUtils.emitError(socket, 'luksong-baka-error', 'Invalid score value');
        return;
      }
      
      socket.to(`match-${matchId}`).emit('luksong-baka-score-update', {
        playerId: socket.userId,
        score: Math.round(score),
        timestamp: new Date().toISOString()
      });
      
      logger.info(`[${connectionId}] Luksong Baka score update sent for match ${matchId}`);
    } catch (error) {
      logger.error(`[${connectionId}] Luksong Baka score update error:`, error);
      socketUtils.emitError(socket, 'luksong-baka-error', 'Failed to update score');
    }
  }));

  socket.on('luksong-baka-game-state', requireAuth((data) => {
    try {
      const { matchId, gameState } = data;
      
      // Validate input
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'luksong-baka-error', 'Invalid match ID');
        return;
      }
      
      if (!gameState || typeof gameState !== 'object') {
        socketUtils.emitError(socket, 'luksong-baka-error', 'Invalid game state');
        return;
      }
      
      // Sanitize game state
      const sanitizedGameState = JSON.parse(xss(JSON.stringify(gameState)));
      
      socket.to(`match-${matchId}`).emit('luksong-baka-game-state', {
        playerId: socket.userId,
        gameState: sanitizedGameState,
        timestamp: new Date().toISOString()
      });
      
      logger.info(`[${connectionId}] Luksong Baka game state sent for match ${matchId}`);
    } catch (error) {
      logger.error(`[${connectionId}] Luksong Baka game state error:`, error);
      socketUtils.emitError(socket, 'luksong-baka-error', 'Failed to send game state');
    }
  }));

  socket.on('luksong-baka-game-end', requireAuth((data) => {
    try {
      const { matchId, finalScore } = data;
      
      // Validate input
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'luksong-baka-error', 'Invalid match ID');
        return;
      }
      
      if (!socketUtils.isValidScore(finalScore)) {
        socketUtils.emitError(socket, 'luksong-baka-error', 'Invalid final score');
        return;
      }
      
      socket.to(`match-${matchId}`).emit('luksong-baka-game-end', {
        playerId: socket.userId,
        finalScore: Math.round(finalScore),
        timestamp: new Date().toISOString()
      });
      
      logger.info(`[${connectionId}] Luksong Baka game end sent for match ${matchId}`);
    } catch (error) {
      logger.error(`[${connectionId}] Luksong Baka game end error:`, error);
      socketUtils.emitError(socket, 'luksong-baka-error', 'Failed to end game');
    }
  }));

  /**
   * Luksong Baka-specific game events
   */
  socket.on('luksong-baka-jump-attempt', requireAuth((data) => {
    try {
      const { matchId, jumpData } = data;
      
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'luksong-baka-error', 'Invalid match ID');
        return;
      }
      
      if (!jumpData || typeof jumpData !== 'object') {
        socketUtils.emitError(socket, 'luksong-baka-error', 'Invalid jump data');
        return;
      }
      
      socket.to(`match-${matchId}`).emit('luksong-baka-jump-attempt', {
        playerId: socket.userId,
        jumpData: {
          momentumPower: Math.round(jumpData.momentumPower || 0),
          jumpTiming: jumpData.jumpTiming || 'normal',
          position: {
            x: Math.round((jumpData.position?.x || 0) * 100) / 100,
            y: Math.round((jumpData.position?.y || 0) * 100) / 100
          }
        },
        timestamp: new Date().toISOString()
      });
      
      logger.info(`[${connectionId}] Luksong Baka jump attempt sent for match ${matchId}`);
    } catch (error) {
      logger.error(`[${connectionId}] Luksong Baka jump attempt error:`, error);
      socketUtils.emitError(socket, 'luksong-baka-error', 'Failed to send jump attempt');
    }
  }));

  socket.on('luksong-baka-level-complete', requireAuth((data) => {
    try {
      const { matchId, level, score, bakaHeight } = data;
      
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'luksong-baka-error', 'Invalid match ID');
        return;
      }
      
      if (!socketUtils.isValidScore(score)) {
        socketUtils.emitError(socket, 'luksong-baka-error', 'Invalid score value');
        return;
      }
      
      socket.to(`match-${matchId}`).emit('luksong-baka-level-complete', {
        playerId: socket.userId,
        level: Math.round(level || 1),
        score: Math.round(score),
        bakaHeight: Math.round(bakaHeight || 50),
        timestamp: new Date().toISOString()
      });
      
      logger.info(`[${connectionId}] Luksong Baka level complete sent for match ${matchId}`);
    } catch (error) {
      logger.error(`[${connectionId}] Luksong Baka level complete error:`, error);
      socketUtils.emitError(socket, 'luksong-baka-error', 'Failed to send level complete');
    }
  }));

  socket.on('luksong-baka-game-over', requireAuth((data) => {
    try {
      const { matchId, reason, finalScore, levelReached } = data;
      
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'luksong-baka-error', 'Invalid match ID');
        return;
      }
      
      if (!reason || typeof reason !== 'string') {
        socketUtils.emitError(socket, 'luksong-baka-error', 'Invalid game over reason');
        return;
      }
      
      socket.to(`match-${matchId}`).emit('luksong-baka-game-over', {
        playerId: socket.userId,
        reason: xss(reason),
        finalScore: Math.round(finalScore || 0),
        levelReached: Math.round(levelReached || 1),
        timestamp: new Date().toISOString()
      });
      
      logger.info(`[${connectionId}] Luksong Baka game over sent for match ${matchId}`);
    } catch (error) {
      logger.error(`[${connectionId}] Luksong Baka game over error:`, error);
      socketUtils.emitError(socket, 'luksong-baka-error', 'Failed to send game over');
    }
  }));

  /**
   * Luksong Baka game synchronization
   */
  socket.on('luksong-baka-sync-request', requireAuth((data) => {
    try {
      const { matchId } = data;
      
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'luksong-baka-error', 'Invalid match ID');
        return;
      }
      
      // Request game state from other players
      socket.to(`match-${matchId}`).emit('luksong-baka-sync-request', {
        requestedBy: socket.userId,
        timestamp: new Date().toISOString()
      });
      
      logger.info(`[${connectionId}] Luksong Baka sync request sent for match ${matchId}`);
    } catch (error) {
      logger.error(`[${connectionId}] Luksong Baka sync request error:`, error);
      socketUtils.emitError(socket, 'luksong-baka-error', 'Failed to send sync request');
    }
  }));

  socket.on('luksong-baka-sync-response', requireAuth((data) => {
    try {
      const { matchId, gameState, requesterId } = data;
      
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'luksong-baka-error', 'Invalid match ID');
        return;
      }
      
      if (!requesterId || !socketUtils.isValidUUID(requesterId)) {
        socketUtils.emitError(socket, 'luksong-baka-error', 'Invalid requester ID');
        return;
      }
      
      if (!gameState || typeof gameState !== 'object') {
        socketUtils.emitError(socket, 'luksong-baka-error', 'Invalid game state');
        return;
      }
      
      // Send game state to specific requester
      socket.to(`match-${matchId}`).emit('luksong-baka-sync-response', {
        gameState: JSON.parse(xss(JSON.stringify(gameState))),
        fromPlayer: socket.userId,
        timestamp: new Date().toISOString()
      });
      
      logger.info(`[${connectionId}] Luksong Baka sync response sent for match ${matchId}`);
    } catch (error) {
      logger.error(`[${connectionId}] Luksong Baka sync response error:`, error);
      socketUtils.emitError(socket, 'luksong-baka-error', 'Failed to send sync response');
    }
  }));

  /**
   * Luksong Baka player events
   */
  socket.on('luksong-baka-player-joined', requireAuth((data) => {
    try {
      const { matchId, playerName, position } = data;
      
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'luksong-baka-error', 'Invalid match ID');
        return;
      }
      
      socket.to(`match-${matchId}`).emit('luksong-baka-player-joined', {
        playerId: socket.userId,
        playerName: xss(playerName || 'Player'),
        position: {
          x: Math.round((position?.x || 0) * 100) / 100,
          y: Math.round((position?.y || 0) * 100) / 100
        },
        timestamp: new Date().toISOString()
      });
      
      logger.info(`[${connectionId}] Luksong Baka player joined sent for match ${matchId}`);
    } catch (error) {
      logger.error(`[${connectionId}] Luksong Baka player joined error:`, error);
      socketUtils.emitError(socket, 'luksong-baka-error', 'Failed to send player joined');
    }
  }));

  socket.on('luksong-baka-player-left', requireAuth((data) => {
    try {
      const { matchId } = data;
      
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'luksong-baka-error', 'Invalid match ID');
        return;
      }
      
      socket.to(`match-${matchId}`).emit('luksong-baka-player-left', {
        playerId: socket.userId,
        timestamp: new Date().toISOString()
      });
      
      logger.info(`[${connectionId}] Luksong Baka player left sent for match ${matchId}`);
    } catch (error) {
      logger.error(`[${connectionId}] Luksong Baka player left error:`, error);
      socketUtils.emitError(socket, 'luksong-baka-error', 'Failed to send player left');
    }
  }));
};

