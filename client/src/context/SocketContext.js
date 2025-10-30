import { useState, useEffect, createContext, useContext } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext();

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [connectionAttempts, setConnectionAttempts] = useState(0);
  const [maxRetries] = useState(5);
  const { user } = useAuth();

  useEffect(() => {
    const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
    
    // Check server health before connecting
    const checkServerHealth = async () => {
      try {
        const response = await fetch(`${socketUrl}/socket-health`);
        if (!response.ok) {
          throw new Error(`Server health check failed: ${response.status}`);
        }
        const health = await response.json();
        console.log('Server health check:', health);

        return true;
      } catch (error) {
        console.error('Server health check failed:', error);
        return false;
      }
    };
    
    const newSocket = io(socketUrl, {
      autoConnect: false,
      transports: ['websocket', 'polling'],
      timeout: 20000, // 20 seconds timeout
      reconnection: true,
      reconnectionDelay: 1000, // Start with 1 second delay
      reconnectionDelayMax: 5000, // Max 5 seconds delay
      maxReconnectionAttempts: maxRetries,
      forceNew: true, // Force new connection
    });

    // Connection events
    newSocket.on('connect', () => {

      setConnected(true);
      setConnectionAttempts(0); // Reset attempts on successful connection
      
      // Authenticate with user data if available
      if (user) {
        newSocket.emit('authenticate', { userId: user.id });
      }
    });

    newSocket.on('disconnect', (reason) => {

      setConnected(false);
      
      // Don't show error for intentional disconnects
      if (reason !== 'io client disconnect') {
        console.warn('Unexpected disconnect:', reason);
      }
    });

    newSocket.on('connect_error', (error) => {
      console.error('Connection error:', error);
      setConnected(false);
      setConnectionAttempts(prev => prev + 1);
      
      // Log specific error types
      if (error.message.includes('timeout')) {
        console.error('Connection timeout - server may be unavailable');
      } else if (error.message.includes('ECONNREFUSED')) {
        console.error('Connection refused - server is not running');
      } else if (error.message.includes('ENOTFOUND')) {
        console.error('Server not found - check URL configuration');
      }
    });

    newSocket.on('reconnect', () => {

      setConnected(true);
      setConnectionAttempts(0);
    });

    newSocket.on('reconnect_attempt', () => {

    });

    newSocket.on('reconnect_error', (error) => {
      console.error('Reconnection error:', error);
    });

    newSocket.on('reconnect_failed', () => {
      console.error('Failed to reconnect after maximum attempts');
      setConnected(false);
    });

    // Authentication events
    newSocket.on('authenticated', () => {

    });

    newSocket.on('authentication_error', (error) => {
      console.error('Authentication error:', error);
    });

    // Matchmaking events
    newSocket.on('match-found', () => {

    });

    newSocket.on('matchmaking-error', (error) => {
      console.error('Matchmaking error:', error);
    });

    newSocket.on('match-start', () => {

    });

    // Game events
    newSocket.on('game-state-update', () => {

    });

    // Chat events
    newSocket.on('chat-message', () => {

    });

    newSocket.on('chat-error', (error) => {
      console.error('Chat error:', error);
    });

    setSocket(newSocket);

    // Connect if user is authenticated
    if (user) {
      checkServerHealth().then(isHealthy => {
        if (isHealthy) {
          newSocket.connect();
        } else {
          console.warn('Server health check failed, skipping socket connection');
        }
      });
    }

    return () => {
      newSocket.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [user, maxRetries]);

  // Reconnect when user changes
  useEffect(() => {
    if (socket) {
      if (user) {
        // Check server health before reconnecting
        const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
        fetch(`${socketUrl}/socket-health`)
          .then(response => response.ok)
          .then(isHealthy => {
            if (isHealthy) {
              socket.connect();
            } else {
              console.warn('Server health check failed, skipping reconnection');
            }
          })
          .catch(error => {
            console.error('Server health check failed:', error);
          });
      } else {
        socket.disconnect();
      }
    }
  }, [user, socket]);

  const joinGame = (gameId) => {
    if (socket && connected) {
      socket.emit('join-game', gameId);
    }
  };

  const leaveGame = (gameId) => {
    if (socket && connected) {
      socket.emit('leave-game', gameId);
    }
  };

  const findMatch = (gameId, skillLevel = 1) => {
    if (socket && connected && user) {
      socket.emit('find-match', {
        userId: user.id,
        gameId,
        skillLevel,
      });
    }
  };

  const updateGameState = (matchId, gameState) => {
    if (socket && connected) {
      socket.emit('game-state-update', {
        matchId,
        gameState,
      });
    }
  };

  const sendChatMessage = (gameId, message, room = null) => {
    if (socket && connected && user) {
      socket.emit('chat-message', {
        userId: user.id,
        gameId,
        message,
        room: room || `game-${gameId}`,
      });
    }
  };

  const connect = () => {
    if (socket && !connected) {

      socket.connect();
    }
  };

  const disconnect = () => {
    if (socket && connected) {

      socket.disconnect();
    }
  };

  const value = {
    socket,
    connected,
    connectionAttempts,
    maxRetries,
    connect,
    disconnect,
    joinGame,
    leaveGame,
    findMatch,
    updateGameState,
    sendChatMessage,
  };

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
};
