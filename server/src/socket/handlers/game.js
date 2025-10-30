import { PrismaClient } from '@prisma/client';
import xss from 'xss';
import { socketUtils } from '../utils/socketUtils.js';

const prisma = new PrismaClient();

export const gameHandlers = (io, socket) => {
  const requireAuth = (callback) => {
    return (data) => {
      if (!socket.isAuthenticated) {
        socketUtils.emitError(socket, 'auth-required', 'Authentication required');
        return;
      }
      callback(data);
    };
  };

  socket.on('join-game', requireAuth(async (data) => {
    try {
      const { gameId } = data;
      
      if (!gameId || !socketUtils.isValidUUID(gameId)) {
        socketUtils.emitError(socket, 'game-error', 'Invalid game ID');
        return;
      }
      
      const game = await prisma.game.findUnique({
        where: { id: gameId },
        select: { id: true, name: true, isActive: true }
      });
      
      if (!game || !game.isActive) {
        socketUtils.emitError(socket, 'game-error', 'Game not found or inactive');
        return;
      }
      
      socket.join(`game-${gameId}`);
      
      socketUtils.emitSuccess(socket, 'game-joined', { 
        gameId, 
        gameName: game.name 
      });
      
    } catch (error) {
      socketUtils.emitError(socket, 'game-error', 'Failed to join game');
    }
  }));

  socket.on('leave-game', requireAuth((data) => {
    try {
      const { gameId } = data;
      
      if (!gameId || !socketUtils.isValidUUID(gameId)) {
        socketUtils.emitError(socket, 'game-error', 'Invalid game ID');
        return;
      }
      
      socket.leave(`game-${gameId}`);
      
      socketUtils.emitSuccess(socket, 'game-left', { gameId });
      
    } catch (error) {
      socketUtils.emitError(socket, 'game-error', 'Failed to leave game');
    }
  }));

  socket.on('game-state-update', requireAuth((data) => {
    try {
      const { matchId, gameState } = data;
      
      if (!matchId || !socketUtils.isValidUUID(matchId)) {
        socketUtils.emitError(socket, 'game-error', 'Invalid match ID');
        return;
      }
      
      if (!gameState || typeof gameState !== 'object') {
        socketUtils.emitError(socket, 'game-error', 'Invalid game state');
        return;
      }
      
      const sanitizedGameState = JSON.parse(xss(JSON.stringify(gameState)));
      
      socket.to(`match-${matchId}`).emit('game-state-update', {
        ...sanitizedGameState,
        fromPlayer: socket.userId
      });
    } catch (error) {
      socketUtils.emitError(socket, 'game-error', 'Failed to update game state');
    }
  }));

  socket.on('get-game-info', requireAuth(async (data) => {
    try {
      const { gameId } = data;
      
      if (!gameId || !socketUtils.isValidUUID(gameId)) {
        socketUtils.emitError(socket, 'game-error', 'Invalid game ID');
        return;
      }
      
      const game = await prisma.game.findUnique({
        where: { id: gameId },
        select: {
          id: true,
          name: true,
          displayName: true,
          description: true,
          rules: true,
          isActive: true,
          maxPlayers: true,
          createdAt: true
        }
      });
      
      if (!game) {
        socketUtils.emitError(socket, 'game-error', 'Game not found');
        return;
      }
      
      socketUtils.emitSuccess(socket, 'game-info', { game });
      
    } catch (error) {
      socketUtils.emitError(socket, 'game-error', 'Failed to get game information');
    }
  }));

  socket.on('get-active-games', requireAuth(async () => {
    try {
      const games = await prisma.game.findMany({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          displayName: true,
          description: true,
          maxPlayers: true,
          _count: {
            select: {
              matches: {
                where: {
                  status: 'WAITING'
                }
              }
            }
          }
        },
        orderBy: { name: 'asc' }
      });
      
      socketUtils.emitSuccess(socket, 'active-games', { games });
      
    } catch (error) {
      socketUtils.emitError(socket, 'game-error', 'Failed to get active games');
    }
  }));
};
