import { useRef, useEffect } from 'react';
import { useSocket } from '../context/SocketContext.jsx';

export const useGameState = (matchData) => {
  const { socket, connected } = useSocket();
  const gameCanvasRef = useRef(null);

  useEffect(() => {
    if (!socket) return;

    const handleGameStateUpdate = (gameState) => {
      if (gameCanvasRef.current) {
        gameCanvasRef.current.updateGameState(gameState);
      }
    };

    socket.on('game-state-update', handleGameStateUpdate);

    return () => {
      socket.off('game-state-update', handleGameStateUpdate);
    };
  }, [socket]);

  const handleGameStateUpdate = (gameState) => {
    if (socket && connected && matchData) {
      socket.emit('game-state-update', {
        matchId: matchData.id,
        gameState
      });
    }
  };

  return {
    gameCanvasRef,
    handleGameStateUpdate
  };
};
