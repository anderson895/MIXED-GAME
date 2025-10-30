import { useState, useEffect, useCallback } from 'react';
import { useSocket } from '../context/SocketContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import toast from 'react-hot-toast';

export const useMatchmaking = (gameId, onMatchFound, onCancel) => {
  const [isSearching, setIsSearching] = useState(false);
  const [searchTime, setSearchTime] = useState(0);
  const [playersFound, setPlayersFound] = useState(0);
  const [estimatedWaitTime, setEstimatedWaitTime] = useState('30 seconds');
  const [error, setError] = useState(null);
  
  const { socket, connected } = useSocket();
  const { user } = useAuth();

  // Timer effect for search time
  useEffect(() => {
    let searchTimer;
    if (isSearching) {
      searchTimer = setInterval(() => {
        setSearchTime(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(searchTimer);
  }, [isSearching]);

  // Socket event handlers
  useEffect(() => {
    if (!socket) return;

    const handleMatchFound = (data) => {
      console.log('Match found - Full data:', data);
      console.log('Match ID:', data.matchId);
      console.log('Player ID:', data.playerId);
      console.log('Opponent ID:', data.opponentId);
      console.log('Participants:', data.participants);
      
      setIsSearching(false);
      setError(null);
      toast.success('Match found! Starting game...');
      onMatchFound(data);
    };

    const handleMatchmakingError = (error) => {
      console.error('Matchmaking error:', error);
      setIsSearching(false);
      setError(error.message || 'Matchmaking failed');
      toast.error(`Matchmaking failed: ${error.message}`);
    };

    const handleMatchmakingUpdate = (data) => {
      setPlayersFound(data.playersFound || 0);
      setEstimatedWaitTime(data.estimatedWaitTime || '30 seconds');
    };

    socket.on('match-found', handleMatchFound);
    socket.on('matchmaking-error', handleMatchmakingError);
    socket.on('matchmaking-update', handleMatchmakingUpdate);

    return () => {
      socket.off('match-found', handleMatchFound);
      socket.off('matchmaking-error', handleMatchmakingError);
      socket.off('matchmaking-update', handleMatchmakingUpdate);
    };
  }, [socket, onMatchFound]);

  const startMatchmaking = useCallback(() => {
    if (!socket || !connected) {
      setError('Not connected to server. Please check your connection.');
      toast.error('Not connected to server. Please check your connection.');
      return false;
    }

    if (!user) {
      setError('Please log in to play multiplayer games.');
      toast.error('Please log in to play multiplayer games.');
      return false;
    }

    if (!gameId) {
      setError('Game not found. Please try again.');
      toast.error('Game not found. Please try again.');
      return false;
    }

    setIsSearching(true);
    setSearchTime(0);
    setPlayersFound(0);
    setError(null);

    // Send matchmaking request with proper game ID
    socket.emit('find-match', {
      userId: user.id,
      gameId: gameId,
      skillLevel: user.skillLevel || 1
    });

    toast.success('Searching for opponents...');
    return true;
  }, [socket, connected, user, gameId]);

  const cancelMatchmaking = useCallback(() => {
    if (socket && gameId) {
      socket.emit('cancel-matchmaking', {
        userId: user?.id,
        gameId: gameId
      });
    }
    setIsSearching(false);
    setError(null);
    toast.info('Matchmaking cancelled');
    onCancel();
  }, [socket, gameId, user, onCancel]);

  const formatTime = useCallback((seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }, []);

  const reset = useCallback(() => {
    setIsSearching(false);
    setSearchTime(0);
    setPlayersFound(0);
    setEstimatedWaitTime('30 seconds');
    setError(null);
  }, []);

  return {
    // State
    isSearching,
    searchTime,
    playersFound,
    estimatedWaitTime,
    error,
    
    // Actions
    startMatchmaking,
    cancelMatchmaking,
    formatTime,
    reset,
    
    // Computed
    canStartMatchmaking: connected && user && gameId && !isSearching,
    isConnected: connected,
    hasUser: !!user,
    hasGameId: !!gameId,
  };
};
