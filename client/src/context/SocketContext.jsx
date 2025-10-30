/* eslint-disable react-refresh/only-export-components */
import { useState, useEffect, createContext, useContext } from 'react';
import { io } from 'socket.io-client';
import Cookies from 'js-cookie';
import { useAuth } from './AuthContext.jsx';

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
      auth: {
        token: Cookies.get('authToken')
      }
    });

    // Connection events
    newSocket.on('connect', () => {
      console.log('Socket connected successfully');
      setConnected(true);
      setConnectionAttempts(0); // Reset attempts on successful connection
    });

    newSocket.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason);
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
      } else if (error.message.includes('Authentication token required')) {
        console.error('Authentication failed - token may be expired or invalid');
        // Clear potentially invalid tokens
        Cookies.remove('authToken');
        Cookies.remove('refreshToken');
      }
    });

    newSocket.on('reconnect', () => {
      console.log('Socket reconnected successfully');
      setConnected(true);
      setConnectionAttempts(0);
    });

    newSocket.on('reconnect_attempt', () => {
      console.log('Attempting to reconnect...');
    });

    newSocket.on('reconnect_error', (error) => {
      console.error('Reconnection error:', error);
    });

    newSocket.on('reconnect_failed', () => {
      console.error('Failed to reconnect after maximum attempts');
      setConnected(false);
    });

    // Authentication events
    newSocket.on('authenticated', (data) => {
      console.log('Socket authentication successful:', data);
    });

    newSocket.on('authentication_error', (error) => {
      console.error('Authentication error:', error);
    });

    newSocket.on('auth-required', (error) => {
      console.error('Auth required error:', error);
    });

    // Matchmaking events
    newSocket.on('match-found', (data) => {
      console.log('Match found:', data);
    });

    newSocket.on('matchmaking-error', async (error) => {
      console.error('Matchmaking error:', error);
      
      // If the error allows abandoning and there's an existing match ID, abandon it
      if (error.canAbandon && error.existingMatchId) {
        try {
          console.log('Attempting to abandon match:', error.existingMatchId);
          const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
          const response = await fetch(`${apiUrl}/matches/${error.existingMatchId}/abandon`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${Cookies.get('authToken')}`
            }
          });
          
          if (response.ok) {
            console.log('Successfully abandoned match, retrying matchmaking...');
            // Try to find the game ID from the original matchmaking call
            // This would require storing the last gameId called
            // For now, just log that the match was abandoned
            // The user can try again
          } else {
            console.error('Failed to abandon match:', await response.text());
          }
        } catch (err) {
          console.error('Error abandoning match:', err);
        }
      } else if (error.error || error.message) {
        // Log the actual error details for debugging
        console.error('Matchmaking error details:', error.error || error.message);
      }
    });

    newSocket.on('match-start', (data) => {
      console.log('Match started:', data);
    });

    // Game events
    newSocket.on('game-state-update', (data) => {
      console.log('Game state update:', data);
    });

    // Lobby events
    newSocket.on('lobby-joined', (data) => {
      console.log('Lobby joined:', data);
    });

    newSocket.on('lobby-left', (data) => {
      console.log('Lobby left:', data);
    });

    newSocket.on('lobby-player-joined', (data) => {
      console.log('Player joined lobby:', data);
    });

    newSocket.on('lobby-player-left', (data) => {
      console.log('Player left lobby:', data);
    });

    newSocket.on('lobby-error', (error) => {
      console.error('Lobby error:', error);
    });

    newSocket.on('player-left-matchmaking', (data) => {
      console.log('Player left matchmaking:', data);
    });

    setSocket(newSocket);

    // Connect if user is authenticated and has a valid token
    const authToken = Cookies.get('authToken');
    
    // Check if token is expired
    let tokenExpired = false;
    if (authToken) {
      try {
        const payload = JSON.parse(atob(authToken.split('.')[1]));
        const now = Math.floor(Date.now() / 1000);
        tokenExpired = payload.exp < now;
        console.log('Token expiration check:', {
          exp: payload.exp,
          now: now,
          expired: tokenExpired,
          expiresIn: payload.exp - now
        });
      } catch (error) {
        console.error('Error parsing token:', error);
        tokenExpired = true;
      }
    }
    
    console.log('SocketContext: Attempting connection', {
      hasUser: !!user,
      hasToken: !!authToken,
      tokenLength: authToken ? authToken.length : 0,
      tokenPreview: authToken ? authToken.substring(0, 20) + '...' : 'No token',
      tokenExpired: tokenExpired,
      socketAuth: newSocket.auth
    });
    
    if (user && authToken && !tokenExpired) {
      checkServerHealth().then(isHealthy => {
        if (isHealthy) {
          // Update auth data before connecting
          newSocket.auth = {
            token: authToken
          };
          console.log('SocketContext: Connecting with auth token:', {
            token: authToken.substring(0, 20) + '...',
            authData: newSocket.auth
          });
          newSocket.connect();
        } else {
          console.warn('Server health check failed, skipping socket connection');
        }
      });
    } else {
      console.log('SocketContext: Not connecting - missing user, token, or token expired', {
        hasUser: !!user,
        hasToken: !!authToken,
        tokenExpired: tokenExpired
      });
      
      // Navigate to login if missing user or token
      if (!user || !authToken || tokenExpired) {
        // Only redirect if we're not already on login/register pages
        const currentPath = window.location.pathname;
        if (!currentPath.startsWith('/login') && !currentPath.startsWith('/register')) {
          console.log('Redirecting to login due to missing authentication');
          setTimeout(() => {
            window.location.href = '/login';
          }, 100);
        }
      }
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
      const currentToken = Cookies.get('authToken');
      if (user && currentToken) {
        // Update auth data for reconnection
        socket.auth = {
          token: currentToken
        };
        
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

  const joinLobby = (matchId) => {
    if (socket && connected) {
      console.log('Joining lobby:', matchId);
      socket.emit('join-lobby', { matchId });
    }
  };

  const leaveLobby = (matchId) => {
    if (socket && connected) {
      console.log('Leaving lobby:', matchId);
      socket.emit('leave-lobby', { matchId });
    }
  };

  const getLobbyInfo = (matchId) => {
    if (socket && connected) {
      console.log('Getting lobby info:', matchId);
      socket.emit('get-lobby-info', { matchId });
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
      console.log('Manually connecting socket...');
      socket.connect();
    }
  };

  const disconnect = () => {
    if (socket && connected) {
      console.log('Manually disconnecting socket...');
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
    joinLobby,
    leaveLobby,
    getLobbyInfo,
  };

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
};
