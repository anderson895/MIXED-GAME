import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export const useLobbyManagement = () => {
  const navigate = useNavigate();
  const [showLobby, setShowLobby] = useState(false);
  const [selectedGame, setSelectedGame] = useState(null);

  const handleStartLobby = (game) => {
    if (!game || !game.id) {
      return;
    }
    setSelectedGame(game);
    setShowLobby(true);
  };

  const handleJoinLobby = (lobbyData) => {
    console.log('useLobbyManagement: === HANDLE JOIN LOBBY CALLED ===');
    console.log('useLobbyManagement: handleJoinLobby called with:', lobbyData);
    console.log('useLobbyManagement: selectedGame:', selectedGame);
    console.log('useLobbyManagement: showLobby:', showLobby);
    
    setShowLobby(false);
    
    if (selectedGame) {
      const url = `/games/${selectedGame.id}?match=${lobbyData.matchId}&player=${lobbyData.playerId}`;
      console.log('useLobbyManagement: Navigating to:', url);
      console.log('useLobbyManagement: matchData:', lobbyData.match);
      
      navigate(url, { 
        state: { 
          matchData: lobbyData.match 
        } 
      });
      
      console.log('useLobbyManagement: Navigation completed');
    } else {
      console.error('useLobbyManagement: No selectedGame found - cannot navigate');
    }
  };

  const handleCancelLobby = () => {
    setShowLobby(false);
    setSelectedGame(null);
  };

  return {
    showLobby,
    selectedGame,
    handleStartLobby,
    handleJoinLobby,
    handleCancelLobby
  };
};
