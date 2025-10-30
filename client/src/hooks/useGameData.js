import { useQuery } from '@tanstack/react-query';
import { api } from '../context/AuthContext.jsx';

export const useGameData = (gameId) => {
  const { data: gameData, isLoading } = useQuery({
    queryKey: ['game', gameId],
    queryFn: async () => {
      const response = await api.get(`/games/${gameId}`);
      return response.data;
    },
    enabled: !!gameId
  });

  const { data: leaderboardData } = useQuery({
    queryKey: ['game-leaderboard', gameId],
    queryFn: async () => {
      const response = await api.get(`/games/${gameId}/leaderboard?limit=10`);
      return response.data.leaderboard;
    },
    enabled: !!gameId
  });

  const { data: matchesData } = useQuery({
    queryKey: ['game-matches', gameId],
    queryFn: async () => {
      const response = await api.get(`/games/${gameId}/matches?status=WAITING&limit=5`);
      return response.data.matches;
    },
    enabled: !!gameId,
    refetchInterval: 5000
  });

  return {
    gameData,
    isLoading,
    leaderboardData,
    matchesData
  };
};
