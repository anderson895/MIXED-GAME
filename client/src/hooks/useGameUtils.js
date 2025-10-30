export const useGameUtils = () => {
  const supportsMultiplayer = (game) => {
    if (!game) return false;
    
    const gameId = game.id?.toLowerCase();
    const gameName = game.displayName?.toLowerCase() || '';
    
    const supportedGames = ['patintero', 'luksong-baka', 'tumbang-preso'];
    const isSupported = supportedGames.includes(gameId) || 
      gameName.includes('patintero') || 
      gameName.includes('luksong baka') ||
      gameName.includes('tumbang preso');
    
    return isSupported;
  };

  const getGameStats = (gamesData) => [
    { label: 'Total Games', value: gamesData?.length || 0 },
    { label: 'Active Players', value: '1,234' },
    { label: 'Matches Today', value: '456' },
    { label: 'High Scores', value: '789' },
  ];

  return {
    supportsMultiplayer,
    getGameStats
  };
};
