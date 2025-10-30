import { PrismaClient } from '@prisma/client';
import { socketUtils } from '../utils/socketUtils.js';

const prisma = new PrismaClient();

export const lobbyHandlers = (io, socket) => {
  const requireAuth = (callback) => {
    return (data) => {
      if (!socket.isAuthenticated) {
        socketUtils.emitError(socket, 'auth-required', 'Authentication required');
        return;
      }
      callback(data);
    };
  };

  socket.on('join-lobby', requireAuth(async (data) => {
    try {
      const { matchId } = data;
      
      if (!matchId || !socketUtils.isValidCUID(matchId)) {
        socketUtils.emitError(socket, 'lobby-error', 'Invalid match ID');
        return;
      }
      
      const match = await prisma.match.findUnique({
        where: { id: matchId },
        include: {
          participants: {
            where: { userId: socket.userId }
          },
          game: {
            select: {
              id: true,
              name: true,
              displayName: true,
              isActive: true
            }
          }
        }
      });

      if (!match) {
        socketUtils.emitError(socket, 'lobby-error', 'Lobby not found');
        return;
      }

      if (!match.game.isActive) {
        socketUtils.emitError(socket, 'lobby-error', 'Game is not active');
        return;
      }

      const existingParticipant = match.participants.length > 0;
      
      if (match.status === 'WAITING') {
        if (match.currentPlayers >= match.maxPlayers) {
          socketUtils.emitError(socket, 'lobby-error', 'Lobby is full');
          return;
        }
        
        if (existingParticipant) {
          socketUtils.emitError(socket, 'lobby-error', 'You are already in this lobby');
          return;
        }
      } else if (match.status === 'IN_PROGRESS') {
        // Allow players to join games in progress, but check if they're already participants
        if (existingParticipant) {
          // Existing participant rejoining - this is allowed
        } else {
          // New player trying to join a game in progress
          // Check if the game has space for more players
          if (match.currentPlayers >= match.maxPlayers) {
            socketUtils.emitError(socket, 'lobby-error', 'This game is full');
            return;
          }
          
          // Allow new players to join games in progress
          // This could be useful for games that support mid-game joining
        }
      } else {
        socketUtils.emitError(socket, 'lobby-error', 'Lobby is not accepting new players');
        return;
      }

      // Add participant if they're not already in the match
      if (!existingParticipant) {
        await prisma.matchParticipant.create({
          data: {
            matchId,
            userId: socket.userId
          }
        });

        await prisma.match.update({
          where: { id: matchId },
          data: {
            currentPlayers: { increment: 1 }
          }
        });
      }

      const updatedMatch = await prisma.match.findUnique({
        where: { id: matchId },
        include: {
          participants: {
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
          },
          game: {
            select: {
              id: true,
              name: true,
              displayName: true
            }
          }
        }
      });
      
      socket.join(`match-${matchId}`);
      console.log(`[${socket.id}] User ${socket.userId} joined match room match-${matchId}`);
      
      // Also join the game room for game-specific events
      socket.join(`game-${updatedMatch.game.id}`);
      console.log(`[${socket.id}] User ${socket.userId} joined game room game-${updatedMatch.game.id}`);

      console.log(`[${socket.id}] Sending lobby-joined event to user ${socket.userId}`);
      socketUtils.emitSuccess(socket, 'lobby-joined', {
        match: updatedMatch,
        matchId,
        playerId: socket.userId
      });
      console.log(`[${socket.id}] lobby-joined event sent successfully`);

      // Notify all players (including the joining player) if this is a new participant joining
      if (!existingParticipant) {
        // Send to all players in the match room (including the joining player)
        io.to(`match-${matchId}`).emit('lobby-player-joined', {
          match: updatedMatch,
          newPlayer: {
            id: socket.userId,
            username: updatedMatch.participants.find(p => p.userId === socket.userId)?.user.username
          },
          timestamp: new Date().toISOString()
        });
        
        console.log(`[${socket.id}] Sent lobby-player-joined event to all players in match-${matchId}`);
      }
      
      // Only auto-start match if it's WAITING and reaches max players
      if (match.status === 'WAITING' && updatedMatch.currentPlayers >= updatedMatch.maxPlayers) {
        console.log(`[${socket.id}] Match ${updatedMatch.id} is ready to start! Starting match...`);
        console.log(`[${socket.id}] Current players: ${updatedMatch.currentPlayers}/${updatedMatch.maxPlayers}`);
        console.log(`[${socket.id}] Emitting match-start event to room match-${updatedMatch.id}`);
        
        await startMatch(updatedMatch.id);
        
        // Emit to all players in the match room
        io.to(`match-${updatedMatch.id}`).emit('match-start', { 
          matchId: updatedMatch.id,
          timestamp: new Date().toISOString()
        });
        
        console.log(`[${socket.id}] Match-start event emitted to ${io.sockets.adapter.rooms.get(`match-${updatedMatch.id}`)?.size || 0} players`);
      }

    } catch (error) {
      socketUtils.emitError(socket, 'lobby-error', 'Failed to join lobby');
    }
  }));

  socket.on('leave-lobby', requireAuth(async (data) => {
    try {
      const { matchId } = data;
      
      if (!matchId || !socketUtils.isValidCUID(matchId)) {
        socketUtils.emitError(socket, 'lobby-error', 'Invalid match ID');
        return;
      }
      
      const participant = await prisma.matchParticipant.findUnique({
        where: {
          matchId_userId: {
            matchId,
            userId: socket.userId
          }
        },
        include: { match: true }
      });
      
      if (!participant) {
        socketUtils.emitError(socket, 'lobby-error', 'You are not in this lobby');
        return;
      }
      
      if (participant.match.status !== 'WAITING') {
        socketUtils.emitError(socket, 'lobby-error', 'Cannot leave lobby during active match');
        return;
      }
      
      await prisma.matchParticipant.delete({
        where: {
          matchId_userId: {
            matchId,
            userId: socket.userId
          }
        }
      });
      
      await prisma.match.update({
        where: { id: matchId },
        data: {
          currentPlayers: { decrement: 1 }
        }
      });
      
      socket.leave(`match-${matchId}`);
      
      // Also leave the game room
      socket.leave(`game-${participant.match.gameId}`);
      
      socket.to(`match-${matchId}`).emit('lobby-player-left', {
        playerId: socket.userId,
        username: socket.username,
        timestamp: new Date().toISOString()
      });
      
      socketUtils.emitSuccess(socket, 'lobby-left', { matchId });
      
    } catch (error) {
      socketUtils.emitError(socket, 'lobby-error', 'Failed to leave lobby');
    }
  }));

  socket.on('get-lobby-info', requireAuth(async (data) => {
    try {
      const { matchId } = data;
      
      if (!matchId || !socketUtils.isValidCUID(matchId)) {
        socketUtils.emitError(socket, 'lobby-error', 'Invalid match ID');
        return;
      }
      
      const match = await prisma.match.findUnique({
        where: { id: matchId },
        include: {
          participants: {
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
          },
          game: {
            select: {
              id: true,
              name: true,
              displayName: true
            }
          }
        }
      });
      
      if (!match) {
        socketUtils.emitError(socket, 'lobby-error', 'Lobby not found');
        return;
      }
      
      socketUtils.emitSuccess(socket, 'lobby-info', { match });
      
    } catch (error) {
      socketUtils.emitError(socket, 'lobby-error', 'Failed to get lobby information');
    }
  }));
};

async function startMatch(matchId) {
  try {
    const updatedMatch = await prisma.match.update({
      where: { id: matchId },
      data: {
        status: 'IN_PROGRESS',
        startedAt: new Date()
      }
    });
    
    return updatedMatch;
    
  } catch (error) {
    throw new Error('Failed to start match');
  }
}
