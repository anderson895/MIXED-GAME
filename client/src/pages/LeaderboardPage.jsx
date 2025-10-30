/* eslint-disable no-unused-vars */
import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { 
  Trophy, 
  Medal, 
  Crown, 
  Star,
  Users,
  Gamepad2,
  ArrowLeft,
  Filter
} from 'lucide-react';
import { api } from '../context/AuthContext.jsx';
import LoadingSpinner from '../components/ui/LoadingSpinner';

const LeaderboardPage = () => {
  const { gameId } = useParams();
  const [timeFilter, setTimeFilter] = useState('all');

  // Fetch leaderboard data
  const { data: leaderboardData, isLoading, error } = useQuery({
    queryKey: ['leaderboard', gameId, timeFilter],
    queryFn: async () => {
      try {
        const endpoint = gameId 
          ? `/games/${gameId}/leaderboard?limit=100`
          : `/users/leaderboard?limit=100`;
        const response = await api.get(endpoint);
        console.log('Leaderboard API response:', response.data);
        return response.data.leaderboard || [];
      } catch (error) {
        console.error('Leaderboard fetch error:', error);
        return [];
      }
    }
  });

  // Fetch game data if viewing game-specific leaderboard
  const { data: gameData } = useQuery({
    queryKey: ['game', gameId],
    queryFn: async () => {
      const response = await api.get(`/games/${gameId}`);
      return response.data.game;
    },
    enabled: !!gameId
  });

  const getRankIcon = (rank) => {
    switch (rank) {
      case 1:
        return <Crown className="h-6 w-6 text-yellow-500" />;
      case 2:
        return <Medal className="h-6 w-6 text-gray-400" />;
      case 3:
        return <Medal className="h-6 w-6 text-amber-600" />;
      default:
        return <span className="text-lg font-bold text-gray-600">#{rank}</span>;
    }
  };

  const getRankBadge = (rank) => {
    switch (rank) {
      case 1:
        return 'bg-gradient-to-r from-yellow-400 to-yellow-600 text-white';
      case 2:
        return 'bg-gradient-to-r from-gray-300 to-gray-500 text-white';
      case 3:
        return 'bg-gradient-to-r from-amber-500 to-amber-700 text-white';
      default:
        return 'bg-gray-100 text-gray-600';
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  // Handle error state
  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 mb-4">Error loading leaderboard</p>
          <p className="text-gray-600">{error.message || 'An error occurred'}</p>
        </div>
      </div>
    );
  }

  const displayData = leaderboardData || [];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-primary-500 to-secondary-500 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center space-x-4 mb-6">
            {gameId && (
              <Link
                to="/leaderboard"
                className="flex items-center space-x-2 text-primary-100 hover:text-white transition-colors duration-200"
              >
                <ArrowLeft className="h-5 w-5" />
                <span>All Games</span>
              </Link>
            )}
          </div>
          
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center"
          >
            <div className="flex items-center justify-center space-x-3 mb-4">
              <Trophy className="h-8 w-8 text-white" />
              <h1 className="text-4xl md:text-5xl font-bold text-white">
                {gameId ? `${gameData?.displayName} Leaderboard` : 'Global Leaderboard'}
              </h1>
            </div>
            <p className="text-xl text-primary-100 max-w-2xl mx-auto">
              {gameId 
                ? `See who's dominating ${gameData?.displayName}`
                : 'Discover the top players across all traditional Filipino games'
              }
            </p>
          </motion.div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="flex items-center space-x-4">
              <Filter className="h-5 w-5 text-gray-400" />
              <select
                value={timeFilter}
                onChange={(e) => setTimeFilter(e.target.value)}
                className="input-field"
              >
                <option value="all">All Time</option>
                <option value="week">This Week</option>
                <option value="month">This Month</option>
                <option value="year">This Year</option>
              </select>
            </div>
            
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-600">
                {displayData.length} players
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Leaderboard */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {displayData && displayData.length > 0 ? (
          <div className="space-y-4">
            {/* Top 3 Podium */}
            {displayData.slice(0, 3).length > 0 && (
              <div className="bg-white rounded-xl shadow-lg p-8 mb-8">
                <h2 className="text-2xl font-bold text-gray-900 mb-6 text-center">Top Players</h2>
                <div className="flex items-end justify-center space-x-4">
                  {/* 2nd Place */}
                  {displayData[1] && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.6, delay: 0.2 }}
                      className="text-center"
                    >
                      <div className="w-20 h-20 bg-gradient-to-r from-gray-300 to-gray-500 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Medal className="h-8 w-8 text-white" />
                      </div>
                      <div className="bg-gray-50 rounded-lg p-4 w-48">
                        <div className="flex items-center justify-center mb-2">
                          {displayData[1].user.avatar ? (
                            <img
                              src={displayData[1].user.avatar}
                              alt={displayData[1].user.username}
                              className="w-12 h-12 rounded-full"
                            />
                          ) : (
                            <div className="w-12 h-12 bg-gray-300 rounded-full flex items-center justify-center">
                              <span className="text-lg font-medium text-gray-600">
                                {displayData[1].user.username.charAt(0).toUpperCase()}
                              </span>
                            </div>
                          )}
                        </div>
                        <h3 className="font-semibold text-gray-900">{displayData[1].user.username}</h3>
                        <p className="text-sm text-gray-600">Level {displayData[1].user.level}</p>
                        <div className="mt-2">
                          {gameId ? (
                            <p className="text-lg font-bold text-gray-900">
                              {displayData[1].winRate?.toFixed(1)}% win rate
                            </p>
                          ) : (
                            <p className="text-lg font-bold text-gray-900">
                              {displayData[1].xp} XP
                            </p>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* 1st Place */}
                  {displayData[0] && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.6, delay: 0.1 }}
                      className="text-center"
                    >
                      <div className="w-24 h-24 bg-gradient-to-r from-yellow-400 to-yellow-600 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Crown className="h-10 w-10 text-white" />
                      </div>
                      <div className="bg-gradient-to-br from-yellow-50 to-yellow-100 rounded-lg p-4 w-52 border-2 border-yellow-200">
                        <div className="flex items-center justify-center mb-2">
                          {displayData[0].user.avatar ? (
                            <img
                              src={displayData[0].user.avatar}
                              alt={displayData[0].user.username}
                              className="w-12 h-12 rounded-full"
                            />
                          ) : (
                            <div className="w-12 h-12 bg-yellow-300 rounded-full flex items-center justify-center">
                              <span className="text-lg font-medium text-yellow-800">
                                {displayData[0].user.username.charAt(0).toUpperCase()}
                              </span>
                            </div>
                          )}
                        </div>
                        <h3 className="font-semibold text-gray-900">{displayData[0].user.username}</h3>
                        <p className="text-sm text-gray-600">Level {displayData[0].user.level}</p>
                        <div className="mt-2">
                          {gameId ? (
                            <p className="text-lg font-bold text-gray-900">
                              {displayData[0].winRate?.toFixed(1)}% win rate
                            </p>
                          ) : (
                            <p className="text-lg font-bold text-gray-900">
                              {displayData[0].xp} XP
                            </p>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* 3rd Place */}
                  {displayData[2] && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.6, delay: 0.3 }}
                      className="text-center"
                    >
                      <div className="w-20 h-20 bg-gradient-to-r from-amber-500 to-amber-700 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Medal className="h-8 w-8 text-white" />
                      </div>
                      <div className="bg-gray-50 rounded-lg p-4 w-48">
                        <div className="flex items-center justify-center mb-2">
                          {displayData[2].user.avatar ? (
                            <img
                              src={displayData[2].user.avatar}
                              alt={displayData[2].user.username}
                              className="w-12 h-12 rounded-full"
                            />
                          ) : (
                            <div className="w-12 h-12 bg-gray-300 rounded-full flex items-center justify-center">
                              <span className="text-lg font-medium text-gray-600">
                                {displayData[2].user.username.charAt(0).toUpperCase()}
                              </span>
                            </div>
                          )}
                        </div>
                        <h3 className="font-semibold text-gray-900">{displayData[2].user.username}</h3>
                        <p className="text-sm text-gray-600">Level {displayData[2].user.level}</p>
                        <div className="mt-2">
                          {gameId ? (
                            <p className="text-lg font-bold text-gray-900">
                              {displayData[2].winRate?.toFixed(1)}% win rate
                            </p>
                          ) : (
                            <p className="text-lg font-bold text-gray-900">
                              {displayData[2].xp} XP
                            </p>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </div>
              </div>
            )}

            {/* Full Leaderboard */}
            <div className="bg-white rounded-xl shadow-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-200">
                <h2 className="text-xl font-semibold text-gray-900">Full Leaderboard</h2>
              </div>
              
              <div className="divide-y divide-gray-200">
                {displayData.map((player, index) => (
                  <motion.div
                    key={player.user.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: index * 0.05 }}
                    className="flex items-center justify-between p-6 hover:bg-gray-50 transition-colors duration-200"
                  >
                    <div className="flex items-center space-x-4">
                      {/* Rank */}
                      <div className={`w-12 h-12 rounded-full flex items-center justify-center ${getRankBadge(index + 1)}`}>
                        {getRankIcon(index + 1)}
                      </div>

                      {/* Avatar */}
                      <div className="flex-shrink-0">
                        {player.user.avatar ? (
                          <img
                            src={player.user.avatar}
                            alt={player.user.username}
                            className="w-12 h-12 rounded-full"
                          />
                        ) : (
                          <div className="w-12 h-12 bg-gradient-to-r from-primary-500 to-secondary-500 rounded-full flex items-center justify-center">
                            <span className="text-white font-medium">
                              {player.user.username.charAt(0).toUpperCase()}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* User Info */}
                      <div>
                        <div className="flex items-center space-x-2">
                          <h3 className="font-semibold text-gray-900">{player.user.username}</h3>
                          <div className="flex items-center space-x-1">
                            <Star className="h-4 w-4 text-yellow-500" />
                            <span className="text-sm text-gray-600">Level {player.user.level}</span>
                          </div>
                        </div>
                        <p className="text-sm text-gray-600">
                          {gameId ? `${player.gamesPlayed} games played` : 'Active player'}
                        </p>
                      </div>
                    </div>

                    {/* Stats */}
                    <div className="text-right">
                      {gameId ? (
                        <div>
                          <p className="font-semibold text-gray-900">
                            {player.winRate?.toFixed(1)}% win rate
                          </p>
                          <p className="text-sm text-gray-600">
                            Best: {player.bestScore} points
                          </p>
                        </div>
                      ) : (
                        <div>
                          <p className="font-semibold text-gray-900">
                            {player.xp} XP
                          </p>
                          <p className="text-sm text-gray-600">
                            {player.totalWins} wins
                          </p>
                        </div>
                      )}
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="text-center py-16">
            <Trophy className="h-16 w-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-900 mb-2">No Leaderboard Data</h3>
            <p className="text-gray-600">
              {gameId ? 'No players have played this game yet.' : 'No players found.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default LeaderboardPage;
