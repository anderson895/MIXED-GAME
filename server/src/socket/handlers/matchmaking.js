import { logger } from '../../utils/logger.js';
import { PrismaClient } from '@prisma/client';
import validator from 'validator';
import { socketUtils } from '../utils/socketUtils.js';

const prisma = new PrismaClient();

/**
 * Matchmaking event handlers for Socket.IO
 * @param {Object} io - Socket.IO server instance
 * @param {Object} socket - Socket instance
 */
export const matchmakingHandlers = (io, socket) => {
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
   * Enhanced matchmaking with validation
   */
  socket.on('find-match', requireAuth(async (data) => {
    try {
      const { gameId, skillLevel } = data;
      
      // Validate input
      if (!gameId || !socketUtils.isValidCUID(gameId)) {
        socketUtils.emitError(socket, 'matchmaking-error', 'Invalid game ID');
        return;
      }
      
      if (skillLevel && (skillLevel < 1 || skillLevel > 10)) {
        socketUtils.emitError(socket, 'matchmaking-error', 'Invalid skill level');
        return;
      }
      
      // Verify game exists and is active
      const game = await prisma.game.findUnique({
        where: { id: gameId },
        select: { id: true, name: true, isActive: true, maxPlayers: true }
      });
      
      if (!game || !game.isActive) {
        socketUtils.emitError(socket, 'matchmaking-error', 'Game not found or inactive');
        return;
      }
      
      // Check if user is already in a match
      const existingMatch = await prisma.matchParticipant.findFirst({
        where: {
          userId: socket.userId,
          match: {
            status: { in: ['WAITING', 'IN_PROGRESS'] }
          }
        },
        include: { match: true }
      });
      
      if (existingMatch) {
        // Check if the match is stale (older than 30 minutes)
        const isStaleMatch = existingMatch.match.status === 'IN_PROGRESS' && 
          new Date(existingMatch.match.createdAt).getTime() < Date.now() - 30 * 60 * 1000;
        
        // If user is in a WAITING match, allow them to leave and find a new one
        if (existingMatch.match.status === 'WAITING' || isStaleMatch) {
          // Remove user from existing match
          await prisma.matchParticipant.delete({
            where: {
              matchId_userId: {
                matchId: existingMatch.matchId,
                userId: socket.userId
              }
            }
          });
          
          // Update match player count
          const updatedMatch = await prisma.match.update({
            where: { id: existingMatch.matchId },
            data: {
              currentPlayers: { decrement: 1 }
            }
          });
          
          // If no players left, cancel the match
          if (updatedMatch.currentPlayers === 0) {
            await prisma.match.update({
              where: { id: existingMatch.matchId },
              data: {
                status: 'CANCELLED'
              }
            });
          }
          
          // Leave the old match room
          socket.leave(`match-${existingMatch.matchId}`);
          
          // Notify other players in the old match
          socket.to(`match-${existingMatch.matchId}`).emit('player-left-matchmaking', {
            playerId: socket.userId,
            username: socket.username,
            timestamp: new Date().toISOString()
          });
          
          logger.info(`User ${socket.userId} left stale match ${existingMatch.matchId} to find new match`);
        } else {
          // If user is in an IN_PROGRESS match that's not stale, they cannot leave
          socketUtils.emitError(socket, 'matchmaking-error', { 
            message: 'You are currently in an active match. Please finish your current game first or abandon the match.',
            existingMatchId: existingMatch.match.id,
            canAbandon: true
          });
          return;
        }
      }
      
      // Find or create match
      const match = await findOrCreateMatch(gameId, skillLevel);
      
      // Add user to match
      await addUserToMatch(match.id, socket.userId);
      
      // Join match room
      socket.join(`match-${match.id}`);
      
      // Get updated match data with current player count
      const updatedMatch = await prisma.match.findUnique({
        where: { id: match.id },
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
          }
        }
      });
      
      // Determine player and opponent IDs
      const playerId = socket.userId;
      const opponentId = updatedMatch.participants.find(p => p.userId !== socket.userId)?.userId || null;
      
      // Notify user
      socketUtils.emitSuccess(socket, 'match-found', { 
        matchId: match.id, 
        match: {
          id: updatedMatch.id,
          status: updatedMatch.status,
          currentPlayers: updatedMatch.currentPlayers,
          maxPlayers: updatedMatch.maxPlayers,
          game: game
        },
        playerId,
        opponentId,
        participants: updatedMatch.participants.map(p => ({
          id: p.userId,
          username: p.user.username,
          avatar: p.user.avatar,
          level: p.user.level
        }))
      });
      
      // Check if match is ready to start using updated match data
      logger.info(`[${connectionId}] Checking match readiness:`, {
        matchId: updatedMatch.id,
        currentPlayers: updatedMatch.currentPlayers,
        maxPlayers: updatedMatch.maxPlayers,
        status: updatedMatch.status,
        condition: `${updatedMatch.currentPlayers} >= ${updatedMatch.maxPlayers}`,
        willStart: updatedMatch.currentPlayers >= updatedMatch.maxPlayers
      });
      
      if (updatedMatch.currentPlayers >= updatedMatch.maxPlayers) {
        logger.info(`[${connectionId}] Match ${updatedMatch.id} is ready to start! Starting match...`);
        await startMatch(updatedMatch.id);
        logger.info(`[${connectionId}] Emitting match-start event to room match-${updatedMatch.id}`);
        io.to(`match-${updatedMatch.id}`).emit('match-start', { 
          matchId: updatedMatch.id,
          timestamp: new Date().toISOString()
        });
      } else {
        logger.info(`[${connectionId}] Match ${updatedMatch.id} not ready yet. Waiting for more players.`);
      }
      
      logger.info(`[${connectionId}] User ${socket.userId} found match ${match.id}`);
      
    } catch (error) {
      logger.error(`[${connectionId}] Matchmaking error:`, error);
      const errorMessage = error.message || 'Matchmaking failed';
      logger.error(`[${connectionId}] Full error details:`, {
        message: error.message,
        stack: error.stack,
        name: error.name
      });
      socketUtils.emitError(socket, 'matchmaking-error', { 
        message: errorMessage,
        error: error.message || 'Unknown error',
        timestamp: new Date().toISOString()
      });
    }
  }));

  /**
   * Cancel matchmaking
   */
  socket.on('cancel-matchmaking', requireAuth(async () => {
    try {
      // Find user's waiting match
      const waitingMatch = await prisma.matchParticipant.findFirst({
        where: {
          userId: socket.userId,
          match: {
            status: 'WAITING'
          }
        },
        include: { match: true }
      });
      
      if (!waitingMatch) {
        socketUtils.emitError(socket, 'matchmaking-error', 'No active matchmaking found');
        return;
      }
      
      // Remove user from match
      await prisma.matchParticipant.delete({
        where: {
          matchId_userId: {
            matchId: waitingMatch.matchId,
            userId: socket.userId
          }
        }
      });
      
      // Update match player count
      await prisma.match.update({
        where: { id: waitingMatch.matchId },
        data: {
          currentPlayers: { decrement: 1 }
        }
      });
      
      // Leave match room
      socket.leave(`match-${waitingMatch.matchId}`);
      
      // Notify other players
      socket.to(`match-${waitingMatch.matchId}`).emit('player-left-matchmaking', {
        playerId: socket.userId,
        username: socket.username,
        timestamp: new Date().toISOString()
      });
      
      socketUtils.emitSuccess(socket, 'matchmaking-cancelled', { 
        matchId: waitingMatch.matchId 
      });
      
      logger.info(`[${connectionId}] User ${socket.userId} cancelled matchmaking for match ${waitingMatch.matchId}`);
      
    } catch (error) {
      logger.error(`[${connectionId}] Cancel matchmaking error:`, error);
      socketUtils.emitError(socket, 'matchmaking-error', 'Failed to cancel matchmaking');
    }
  }));

  /**
   * Get matchmaking status
   */
  socket.on('get-matchmaking-status', requireAuth(async () => {
    try {
      // Find user's active matches
      const activeMatches = await prisma.matchParticipant.findMany({
        where: {
          userId: socket.userId,
          match: {
            status: { in: ['WAITING', 'IN_PROGRESS'] }
          }
        },
        include: {
          match: {
            include: {
              game: {
                select: {
                  id: true,
                  name: true,
                  displayName: true
                }
              },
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
              }
            }
          }
        }
      });
      
      socketUtils.emitSuccess(socket, 'matchmaking-status', { 
        activeMatches: activeMatches.map(participant => ({
          matchId: participant.match.id,
          status: participant.match.status,
          game: participant.match.game,
          participants: participant.match.participants.map(p => ({
            id: p.user.id,
            username: p.user.username,
            avatar: p.user.avatar,
            level: p.user.level
          })),
          currentPlayers: participant.match.currentPlayers,
          maxPlayers: participant.match.maxPlayers,
          createdAt: participant.match.createdAt,
          startedAt: participant.match.startedAt
        }))
      });
      
    } catch (error) {
      logger.error(`[${connectionId}] Get matchmaking status error:`, error);
      socketUtils.emitError(socket, 'matchmaking-error', 'Failed to get matchmaking status');
    }
  }));
};

/**
 * Enhanced helper functions for matchmaking with better error handling
 */
async function findOrCreateMatch(gameId, skillLevel) {
  try {
    // Get game configuration first to determine maxPlayers
    const game = await prisma.game.findUnique({
      where: { id: gameId },
      select: { maxPlayers: true }
    });

    if (!game) {
      logger.error(`Game ${gameId} not found`);
      throw new Error(`Game not found`);
    }

    const maxPlayers = game.maxPlayers || 2;

    // Find existing match with similar skill level and available slots
    const existingMatch = await prisma.match.findFirst({
      where: {
        gameId,
        status: 'WAITING',
        currentPlayers: {
          lt: maxPlayers // Less than max players
        },
        createdAt: {
          gte: new Date(Date.now() - 5 * 60 * 1000) // Created within last 5 minutes
        }
      },
      orderBy: {
        createdAt: 'asc'
      },
      include: {
        participants: {
          include: {
            user: {
              select: {
                level: true
              }
            }
          }
        }
      }
    });

    if (existingMatch) {
      logger.info(`Found existing match ${existingMatch.id} for game ${gameId}`);
      return existingMatch;
    }

    // Create new match with proper configuration
    const newMatch = await prisma.match.create({
      data: {
        gameId,
        status: 'WAITING',
        maxPlayers: maxPlayers, // Use game's maxPlayers or default to 2
        currentPlayers: 0
      }
    });
    
    logger.info(`Created new match ${newMatch.id} for game ${gameId}`);
    return newMatch;
    
  } catch (error) {
    logger.error('Error in findOrCreateMatch:', error);
    logger.error('Error details:', {
      code: error.code,
      message: error.message,
      meta: error.meta,
      stack: error.stack
    });
    throw new Error(`Failed to find or create match: ${error.message}`);
  }
}

async function addUserToMatch(matchId, userId) {
  try {
    // Check if user is already in match
    const existingParticipant = await prisma.matchParticipant.findUnique({
      where: {
        matchId_userId: {
          matchId,
          userId
        }
      }
    });

    if (existingParticipant) {
      logger.info(`User ${userId} already in match ${matchId}`);
      return existingParticipant;
    }

    // Use transaction to ensure atomicity
    const result = await prisma.$transaction(async (tx) => {
      // Add user to match
      const participant = await tx.matchParticipant.create({
        data: {
          matchId,
          userId
        }
      });

      // Update match player count
      const updatedMatch = await tx.match.update({
        where: { id: matchId },
        data: {
          currentPlayers: {
            increment: 1
          }
        }
      });

      return { participant, updatedMatch };
    });

    logger.info(`Added user ${userId} to match ${matchId}. Current players: ${result.updatedMatch.currentPlayers}/${result.updatedMatch.maxPlayers}`);
    return result.participant;
    
  } catch (error) {
    logger.error('Error in addUserToMatch:', error);
    if (error.code === 'P2002') {
      // Unique constraint violation - user already in match
      logger.warn(`User ${userId} already in match ${matchId}`);
      return existingParticipant || null;
    }
    throw new Error(`Failed to add user to match: ${error.message}`);
  }
}

async function startMatch(matchId) {
  try {
    logger.info(`Starting match ${matchId}`);
    
    const updatedMatch = await prisma.match.update({
      where: { id: matchId },
      data: {
        status: 'IN_PROGRESS',
        startedAt: new Date()
      }
    });
    
    logger.info(`Match ${matchId} status updated to IN_PROGRESS at ${updatedMatch.startedAt}`);
    return updatedMatch;
    
  } catch (error) {
    logger.error(`Error starting match ${matchId}:`, error);
    throw new Error('Failed to start match');
  }
}

