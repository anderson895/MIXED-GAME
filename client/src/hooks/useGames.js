import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext.jsx';

export const useGames = () => {
  const { api } = useAuth();

  const {
    data: gamesData,
    isLoading,
    error,
    refetch
  } = useQuery({
    queryKey: ['games'],
    queryFn: async () => {
      const response = await api.get('/games');
      return response.data.games;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    cacheTime: 10 * 60 * 1000, // 10 minutes
  });

  const getGameById = (gameId) => {
    return gamesData?.find(game => game.id === gameId);
  };

  const getGameByName = (gameName) => {
    return gamesData?.find(game => game.name === gameName);
  };

  const getGameIdByName = (gameName) => {
    return getGameByName(gameName)?.id;
  };

  return {
    games: gamesData || [],
    isLoading,
    error,
    refetch,
    getGameById,
    getGameByName,
    getGameIdByName,
  };
};
