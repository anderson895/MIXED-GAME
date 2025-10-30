import { useState, useMemo } from 'react';

export const useGameSearch = (gamesData) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('name');

  const filteredGames = useMemo(() => {
    if (!gamesData) return [];
    
    return gamesData.filter(game =>
      game.displayName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      game.description?.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [gamesData, searchTerm]);

  const sortedGames = useMemo(() => {
    return [...filteredGames].sort((a, b) => {
      switch (sortBy) {
        case 'name':
          return a.displayName.localeCompare(b.displayName);
        case 'players':
          return b.maxPlayers - a.maxPlayers;
        default:
          return 0;
      }
    });
  }, [filteredGames, sortBy]);

  return {
    searchTerm,
    setSearchTerm,
    sortBy,
    setSortBy,
    filteredGames,
    sortedGames
  };
};
