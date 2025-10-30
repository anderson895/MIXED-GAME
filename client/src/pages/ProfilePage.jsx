/* eslint-disable no-unused-vars */
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { 
  User, 
  Trophy, 
  Star, 
  Settings,
  Edit,
  Gamepad2,
  Calendar,
  Target
} from 'lucide-react';
import { api, useAuth } from '../context/AuthContext.jsx';
import LoadingSpinner from '../components/ui/LoadingSpinner';

const ProfilePage = () => {
  const { userId } = useParams();
  const { user: currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');

  // Fetch user profile
  const { data: profileData, isLoading } = useQuery({
    queryKey: ['user-profile', userId || currentUser?.id],
    queryFn: async () => {
      const response = await api.get(`/users/${userId || currentUser?.id}`);
      return response.data;
    },
    enabled: !!(userId || currentUser?.id)
  });

  // Fetch user's recent matches
  const { data: matchHistory } = useQuery({
    queryKey: ['user-matches', userId || currentUser?.id],
    queryFn: async () => {
      const response = await api.get(`/users/${userId || currentUser?.id}/matches?limit=5`);
      return response.data.matches;
    },
    enabled: !!(userId || currentUser?.id)
  });

  const isOwnProfile = !userId || userId === currentUser?.id;
  const user = profileData?.user;
  const gameStats = profileData?.gameStats || [];
  const achievements = profileData?.achievements || [];

  const tabs = [
    { id: 'overview', name: 'Overview', icon: User },
    { id: 'games', name: 'Games', icon: Gamepad2 },
    { id: 'achievements', name: 'Achievements', icon: Trophy },
    { id: 'history', name: 'History', icon: Calendar },
  ];

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <User className="h-16 w-16 text-gray-400 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">User Not Found</h2>
          <p className="text-gray-600">The requested user could not be found.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center space-x-6">
            {/* Avatar */}
            <div className="flex-shrink-0">
              {user.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.username}
                  className="w-24 h-24 rounded-full"
                />
              ) : (
                <div className="w-24 h-24 bg-gradient-to-r from-primary-500 to-secondary-500 rounded-full flex items-center justify-center">
                  <User className="h-12 w-12 text-white" />
                </div>
              )}
            </div>

            {/* User Info */}
            <div className="flex-1">
              <div className="flex items-center space-x-4">
                <h1 className="text-3xl font-bold text-gray-900">
                  {user.firstName} {user.lastName}
                </h1>
                {isOwnProfile && (
                  <button className="p-2 text-gray-400 hover:text-gray-600 transition-colors duration-200">
                    <Edit className="h-5 w-5" />
                  </button>
                )}
              </div>
              <p className="text-xl text-gray-600">@{user.username}</p>
              <div className="flex items-center space-x-6 mt-2">
                <div className="flex items-center space-x-2">
                  <Star className="h-5 w-5 text-yellow-500" />
                  <span className="text-gray-600">Level {user.level}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Target className="h-5 w-5 text-primary-500" />
                  <span className="text-gray-600">{user.xp} XP</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Gamepad2 className="h-5 w-5 text-secondary-500" />
                  <span className="text-gray-600">{user.totalGamesPlayed} games played</span>
                </div>
              </div>
            </div>

            {/* Stats */}
            <div className="hidden md:flex items-center space-x-8">
              <div className="text-center">
                <div className="text-2xl font-bold text-gray-900">{user.totalWins}</div>
                <div className="text-sm text-gray-600">Wins</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-gray-900">{user.totalLosses}</div>
                <div className="text-sm text-gray-600">Losses</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-gray-900">
                  {user.totalGamesPlayed > 0 ? Math.round((user.totalWins / user.totalGamesPlayed) * 100) : 0}%
                </div>
                <div className="text-sm text-gray-600">Win Rate</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Main Content */}
          <div className="flex-1">
            {/* Tabs */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-6">
              <div className="flex border-b border-gray-200">
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex items-center space-x-2 px-6 py-4 font-medium text-sm transition-colors duration-200 ${
                        activeTab === tab.id
                          ? 'border-b-2 border-primary-500 text-primary-600'
                          : 'text-gray-500 hover:text-gray-700 hover:border-gray-300'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{tab.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* Tab Content */}
              <div className="p-6">
                {activeTab === 'overview' && (
                  <div className="space-y-6">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900 mb-4">About</h3>
                      <p className="text-gray-600">
                        {user.firstName} {user.lastName} has been playing traditional Filipino games since {new Date(user.createdAt).getFullYear()}. 
                        {user.isFamilyMode && ' They prefer family-friendly gameplay.'}
                      </p>
                    </div>

                    <div>
                      <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Activity</h3>
                      <div className="space-y-3">
                        {matchHistory && matchHistory.length > 0 ? (
                          matchHistory.map((matchParticipant) => {
                            const match = matchParticipant.match;
                            const isWinner = match.winnerId === user?.id;
                            const timeAgo = new Date(matchParticipant.joinedAt).toLocaleDateString();
                            
                            return (
                              <div key={matchParticipant.id} className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                                <Gamepad2 className={`h-5 w-5 ${isWinner ? 'text-green-500' : 'text-gray-500'}`} />
                                <div className="flex-1">
                                  <p className="font-medium text-gray-900">
                                    Played {match.game.displayName}
                                    {isWinner && <span className="text-green-600 ml-2">(Won)</span>}
                                  </p>
                                  <p className="text-sm text-gray-600">
                                    Score: {matchParticipant.score} • {timeAgo}
                                  </p>
                                </div>
                                {isWinner && (
                                  <Trophy className="h-4 w-4 text-yellow-500" />
                                )}
                              </div>
                            );
                          })
                        ) : (
                          <div className="text-center py-4">
                            <Gamepad2 className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                            <p className="text-gray-600 text-sm">No recent activity</p>
                          </div>
                        )}
                        
                        {/* Show recent achievements */}
                        {achievements && achievements.length > 0 && (
                          <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                            <Trophy className="h-5 w-5 text-yellow-500" />
                            <div>
                              <p className="font-medium text-gray-900">Latest Achievement</p>
                              <p className="text-sm text-gray-600">{achievements[0].achievement.name}</p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'games' && (
                  <div className="space-y-4">
                    {gameStats.length > 0 ? (
                      gameStats.map((stat) => (
                        <div key={stat.game.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                          <div className="flex items-center space-x-4">
                            <div className="w-12 h-12 bg-gradient-to-r from-primary-500 to-secondary-500 rounded-lg flex items-center justify-center">
                              <Gamepad2 className="h-6 w-6 text-white" />
                            </div>
                            <div>
                              <h4 className="font-semibold text-gray-900">{stat.game.displayName}</h4>
                              <p className="text-sm text-gray-600">{stat.gamesPlayed} games played</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold text-gray-900">{stat.winRate.toFixed(1)}% win rate</p>
                            <p className="text-sm text-gray-600">Best: {stat.bestScore} points</p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-8">
                        <Gamepad2 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                        <p className="text-gray-600">No games played yet.</p>
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'achievements' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {achievements.length > 0 ? (
                      achievements.map((achievement) => (
                        <div key={achievement.achievement.id} className="p-4 bg-gray-50 rounded-lg">
                          <div className="flex items-center space-x-3 mb-2">
                            <Trophy className="h-6 w-6 text-yellow-500" />
                            <h4 className="font-semibold text-gray-900">{achievement.achievement.name}</h4>
                          </div>
                          <p className="text-sm text-gray-600 mb-2">{achievement.achievement.description}</p>
                          <p className="text-xs text-gray-500">
                            Unlocked {new Date(achievement.unlockedAt).toLocaleDateString()}
                          </p>
                        </div>
                      ))
                    ) : (
                      <div className="col-span-full text-center py-8">
                        <Trophy className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                        <p className="text-gray-600">No achievements unlocked yet.</p>
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'history' && (
                  <div className="space-y-4">
                    {matchHistory && matchHistory.length > 0 ? (
                      matchHistory.map((matchParticipant) => {
                        const match = matchParticipant.match;
                        const isWinner = match.winnerId === user?.id;
                        const matchDate = new Date(matchParticipant.joinedAt).toLocaleDateString();
                        const matchTime = new Date(matchParticipant.joinedAt).toLocaleTimeString();
                        
                        return (
                          <div key={matchParticipant.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                            <div className="flex items-center space-x-4">
                              <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${
                                isWinner ? 'bg-green-100' : 'bg-gray-100'
                              }`}>
                                <Gamepad2 className={`h-6 w-6 ${isWinner ? 'text-green-600' : 'text-gray-600'}`} />
                              </div>
                              <div>
                                <h4 className="font-semibold text-gray-900">{match.game.displayName}</h4>
                                <p className="text-sm text-gray-600">
                                  {matchDate} at {matchTime}
                                </p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className={`font-semibold ${isWinner ? 'text-green-600' : 'text-gray-900'}`}>
                                {matchParticipant.score} points
                              </p>
                              <p className="text-sm text-gray-600">
                                {isWinner ? 'Victory' : 'Defeat'}
                              </p>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="text-center py-8">
                        <Calendar className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                        <p className="text-gray-600">No match history yet.</p>
                        <p className="text-sm text-gray-500 mt-2">Start playing games to see your history here!</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="w-full lg:w-80 space-y-6">
            {/* Quick Stats */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Stats</h3>
              <div className="space-y-4">
                <div className="flex justify-between">
                  <span className="text-gray-600">Total Games</span>
                  <span className="font-semibold">{user.totalGamesPlayed}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Wins</span>
                  <span className="font-semibold text-green-600">{user.totalWins}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Losses</span>
                  <span className="font-semibold text-red-600">{user.totalLosses}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Win Rate</span>
                  <span className="font-semibold">
                    {user.totalGamesPlayed > 0 ? Math.round((user.totalWins / user.totalGamesPlayed) * 100) : 0}%
                  </span>
                </div>
              </div>
            </div>

            {/* Member Since */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Member Since</h3>
              <p className="text-gray-600">
                {new Date(user.createdAt).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
