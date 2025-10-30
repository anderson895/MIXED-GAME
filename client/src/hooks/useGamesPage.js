import { useQuery } from '@tanstack/react-query';
import { api } from '../context/AuthContext.jsx';

export const useGamesPage = () => {
  const { data: gamesData, isLoading, error } = useQuery({
    queryKey: ['games'],
    queryFn: async () => {
      const response = await api.get('/games');
      return response.data.games;
    }
  });

  return {
    gamesData,
    isLoading,
    error
  };
};
