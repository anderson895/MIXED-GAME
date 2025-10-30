import { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';

/**
 * Custom hook for managing lobby data fetching and state
 */
export const useLobbyData = (gameId, user) => {
  const [lobbies, setLobbies] = useState([]);
  const [myLobbies, setMyLobbies] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const { socket } = useSocket();
  
  // Track if initial load has completed
  const initialLoadComplete = useRef(false);
  const isManualRefresh = useRef(false);

  const fetchLobbies = useCallback(async (showLoading = false) => {
    try {
      if (showLoading || !initialLoadComplete.current) {
        setIsLoading(true);
      }
      setError(null);
      const response = await api.get(`/matches?gameId=${gameId}&status=WAITING&limit=20`);
      setLobbies(response.data.matches || []);
    } catch (error) {
      console.error('Failed to fetch lobbies:', error);
      setError('Failed to fetch lobbies');
    } finally {
      setIsLoading(false);
      initialLoadComplete.current = true;
    }
  }, [gameId]);

  const fetchMyLobbies = useCallback(async () => {
    if (!user) return;
    
    try {
      setError(null);
      const response = await api.get(`/matches/my-lobbies?gameId=${gameId}&status=ALL`);
      setMyLobbies(response.data.matches || []);
    } catch (error) {
      console.error('Failed to fetch my lobbies:', error);
      setError('Failed to fetch your lobbies');
    }
  }, [gameId, user]);

  // Helper function to check if user is participant in lobby
  const isUserParticipant = useCallback((lobby) => {
    if (!user) return false;
    return lobby.participants?.some(participant => participant.userId === user.id);
  }, [user]);

  // Manual refresh function that shows loading
  const refreshLobbies = useCallback(async () => {
    isManualRefresh.current = true;
    await fetchLobbies(true);
    if (user) {
      await fetchMyLobbies();
    }
    isManualRefresh.current = false;
  }, [fetchLobbies, fetchMyLobbies, user]);

  // Fetch lobbies on component mount
  useEffect(() => {
    fetchLobbies();
    if (user) {
      fetchMyLobbies();
    }
  }, [gameId, user, fetchLobbies, fetchMyLobbies]);

  // Refresh lobbies every 5 seconds (silent refresh)
  useEffect(() => {
    const interval = setInterval(() => {
      if (!isManualRefresh.current) {
        fetchLobbies(false); // Silent refresh
        if (user) {
          fetchMyLobbies();
        }
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [gameId, user, fetchLobbies, fetchMyLobbies]);

  // Listen to real-time socket events for lobby updates
  useEffect(() => {
    if (!socket) return;

    const handleLobbyPlayerJoined = (data) => {
      console.log('useLobbyData: Player joined lobby:', data);
      
      // Update lobbies list
      setLobbies(prevLobbies => 
        prevLobbies.map(lobby => 
          lobby.id === data.match.id 
            ? { ...lobby, currentPlayers: data.match.currentPlayers, participants: data.match.participants }
            : lobby
        )
      );
      
      // Update my lobbies list
      setMyLobbies(prevMyLobbies => 
        prevMyLobbies.map(lobby => 
          lobby.id === data.match.id 
            ? { ...lobby, currentPlayers: data.match.currentPlayers, participants: data.match.participants }
            : lobby
        )
      );
    };

    const handleLobbyPlayerLeft = (data) => {
      console.log('useLobbyData: Player left lobby:', data);
      
      // Update lobbies list
      setLobbies(prevLobbies => 
        prevLobbies.map(lobby => 
          lobby.id === data.matchId 
            ? { ...lobby, currentPlayers: Math.max(0, lobby.currentPlayers - 1) }
            : lobby
        )
      );
      
      // Update my lobbies list
      setMyLobbies(prevMyLobbies => 
        prevMyLobbies.map(lobby => 
          lobby.id === data.matchId 
            ? { ...lobby, currentPlayers: Math.max(0, lobby.currentPlayers - 1) }
            : lobby
        )
      );
    };

    const handlePlayerLeftMatchmaking = (data) => {
      console.log('useLobbyData: Player left matchmaking:', data);
      
      // Update lobbies list
      setLobbies(prevLobbies => 
        prevLobbies.map(lobby => 
          lobby.id === data.matchId 
            ? { ...lobby, currentPlayers: Math.max(0, lobby.currentPlayers - 1) }
            : lobby
        )
      );
      
      // Update my lobbies list
      setMyLobbies(prevMyLobbies => 
        prevMyLobbies.map(lobby => 
          lobby.id === data.matchId 
            ? { ...lobby, currentPlayers: Math.max(0, lobby.currentPlayers - 1) }
            : lobby
        )
      );
    };

    // Add event listeners
    socket.on('lobby-player-joined', handleLobbyPlayerJoined);
    socket.on('lobby-player-left', handleLobbyPlayerLeft);
    socket.on('player-left-matchmaking', handlePlayerLeftMatchmaking);

    // Cleanup event listeners
    return () => {
      socket.off('lobby-player-joined', handleLobbyPlayerJoined);
      socket.off('lobby-player-left', handleLobbyPlayerLeft);
      socket.off('player-left-matchmaking', handlePlayerLeftMatchmaking);
    };
  }, [socket]);

  return {
    lobbies,
    myLobbies,
    isLoading,
    error,
    fetchLobbies: refreshLobbies, // Use refreshLobbies for manual refresh
    fetchMyLobbies,
    isUserParticipant
  };
};
