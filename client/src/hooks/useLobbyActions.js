import { useCallback } from 'react';
import { api } from '../context/AuthContext.jsx';

/**
 * Custom hook for managing lobby actions (join, leave)
 */
export const useLobbyActions = (socket, user, onJoinSuccess, onError) => {
  const joinLobby = useCallback(async (matchId) => {
    console.log('useLobbyActions: joinLobby called with matchId:', matchId);
    
    if (!user) {
      console.error('useLobbyActions: No user found');
      throw new Error('Please log in to join a lobby');
    }

    if (!socket || !socket.connected) {
      console.error('useLobbyActions: Socket not connected', {
        hasSocket: !!socket,
        connected: socket?.connected
      });
      throw new Error('Not connected to server');
    }

    try {
      console.log('useLobbyActions: Emitting join-lobby event');
      // Join the match via socket
      socket.emit('join-lobby', {
        matchId
      });

      // Wait for lobby join confirmation
      console.log('useLobbyActions: Setting up lobby-joined event listener...');
      socket.once('lobby-joined', (data) => {
        console.log('useLobbyActions: === LOBBY JOINED EVENT RECEIVED ===');
        console.log('useLobbyActions: Received lobby-joined event:', data);
        console.log('useLobbyActions: Socket connected:', socket.connected);
        console.log('useLobbyActions: onJoinSuccess callback available:', !!onJoinSuccess);
        
        if (onJoinSuccess) {
          console.log('useLobbyActions: Calling onJoinSuccess callback with data:', data);
          onJoinSuccess(data);
          console.log('useLobbyActions: onJoinSuccess callback completed');
        } else {
          console.error('useLobbyActions: No onJoinSuccess callback provided!');
        }
      });
      
      // Add a timeout to detect if the event is not received
      setTimeout(() => {
        console.log('useLobbyActions: === TIMEOUT CHECK ===');
        console.log('useLobbyActions: 5 seconds passed, checking if lobby-joined event was received...');
        console.log('useLobbyActions: Socket connected:', socket.connected);
        console.log('useLobbyActions: Socket listeners:', socket.listeners('lobby-joined'));
      }, 5000);

      socket.once('lobby-error', (error) => {
        console.error('useLobbyActions: Received lobby-error event:', error);
        if (onError) {
          onError(error);
        }
      });
    } catch (error) {
      console.error('Failed to join lobby:', error);
      throw error;
    }
  }, [socket, user, onJoinSuccess, onError]);

  const leaveLobby = useCallback(async (matchId) => {
    if (!user) {
      throw new Error('Please log in to leave a lobby');
    }

    try {
      await api.post(`/matches/${matchId}/leave`);
      return true;
    } catch (error) {
      console.error('Failed to leave lobby:', error);
      throw error;
    }
  }, [user]);

  return {
    joinLobby,
    leaveLobby
  };
};
