import { useState, useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { useSocket } from '../context/SocketContext.jsx';

export const useMatchLogic = (gameId) => {
  const location = useLocation();
  const { socket, connected, findMatch, joinGame, leaveGame } = useSocket();
  
  // Parse URL parameters immediately
  const urlParams = new URLSearchParams(window.location.search);
  const matchId = urlParams.get('match');
  const playerId = urlParams.get('player');
  const opponentId = urlParams.get('opponent');
  const stateMatchData = location.state?.matchData;
  
  // Compute initial match data based on URL parameters and location state
  const initialMatchData = useMemo(() => {
    if (stateMatchData) {
      return {
        ...stateMatchData,
        matchId: stateMatchData.id,
        playerId: playerId,
        socket
      };
    } else if (matchId && playerId) {
      return {
        matchId,
        playerId,
        opponentId,
        socket
      };
    }
    return null;
  }, [stateMatchData, matchId, playerId, opponentId, socket]);
  
  // Initialize state
  const [isGameActive, setIsGameActive] = useState(() => {
    return !!(stateMatchData || (matchId && playerId));
  });
  
  const [matchData, setMatchData] = useState(null);

  // Set match data when initialMatchData is available
  useEffect(() => {
    if (initialMatchData && !matchData) {
      console.log('useMatchLogic: Setting initial match data:', initialMatchData);
      setMatchData(initialMatchData);
    }
  }, [initialMatchData, matchData]);

  // Set window.matchData for game logic
  useEffect(() => {
    if (matchData) {
      window.matchData = {
        matchId: matchData.matchId,
        playerId: matchData.playerId,
        opponentId: matchData.opponentId,
        socket,
        currentPlayers: matchData.currentPlayers,
        maxPlayers: matchData.maxPlayers
      };
      console.log('useMatchLogic: window.matchData set:', window.matchData);
    }
  }, [matchData, socket]);

  useEffect(() => {
    if (!socket) return;

    const handleLobbyPlayerJoined = (data) => {
      if (matchData && data.match.id === matchData.matchId) {
        const updatedMatchData = {
          ...matchData,
          currentPlayers: data.match.currentPlayers,
          maxPlayers: data.match.maxPlayers
        };
        
        setMatchData(updatedMatchData);
        
        // Update window.matchData for game logic
        if (window.matchData) {
          window.matchData.currentPlayers = data.match.currentPlayers;
          window.matchData.maxPlayers = data.match.maxPlayers;
        }
      }
    };

    const handleLobbyPlayerLeft = (data) => {
      if (matchData && data.match.id === matchData.matchId) {
        const updatedMatchData = {
          ...matchData,
          currentPlayers: data.match.currentPlayers,
          maxPlayers: data.match.maxPlayers
        };
        
        setMatchData(updatedMatchData);
        
        // Update window.matchData for game logic
        if (window.matchData) {
          window.matchData.currentPlayers = data.match.currentPlayers;
          window.matchData.maxPlayers = data.match.maxPlayers;
        }
      }
    };

    const handleMatchFound = (data) => {
      setMatchData(data.match);
      setIsGameActive(true);
    };

    const handleMatchStart = (data) => {
      setMatchData(data.match);
      setIsGameActive(true);
    };

    const handleLobbyJoined = (data) => {
      setMatchData(data.match);
      setIsGameActive(true);
    };

    socket.on('lobby-player-joined', handleLobbyPlayerJoined);
    socket.on('lobby-player-left', handleLobbyPlayerLeft);
    socket.on('match-found', handleMatchFound);
    socket.on('match-start', handleMatchStart);
    socket.on('lobby-joined', handleLobbyJoined);

    return () => {
      socket.off('lobby-player-joined', handleLobbyPlayerJoined);
      socket.off('lobby-player-left', handleLobbyPlayerLeft);
      socket.off('match-found', handleMatchFound);
      socket.off('match-start', handleMatchStart);
      socket.off('lobby-joined', handleLobbyJoined);
    };
  }, [socket, matchData]);

  useEffect(() => {
    if (gameId && connected) {
      joinGame(gameId);
    }

    return () => {
      if (gameId && connected) {
        leaveGame(gameId);
      }
    };
  }, [gameId, connected, joinGame, leaveGame]);

  const handleFindMatch = (userLevel = 1) => {
    if (connected) {
      findMatch(gameId, userLevel);
    }
  };

  console.log('useMatchLogic: === RETURN VALUES ===');
  console.log('useMatchLogic: matchData:', matchData);
  console.log('useMatchLogic: isGameActive:', isGameActive);
  console.log('useMatchLogic: connected:', connected);
  
  return {
    matchData,
    isGameActive,
    setIsGameActive,
    handleFindMatch,
    connected
  };
};
