/* eslint-disable no-unused-vars */
import { motion } from 'framer-motion';
import { Users, Gamepad2, Trophy, Activity, TrendingUp, UserPlus, GamepadIcon } from 'lucide-react';
import LoadingSpinner from '../../components/ui/LoadingSpinner';

const DashboardOverview = ({ data }) => {
  if (!data) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const stats = data?.statistics || {};
  const chartData = data?.chartData || {};
  
  const statCards = [
    {
      title: 'Total Users',
      value: stats.users?.total || 0,
      change: '+12%',
      changeType: 'positive',
      icon: Users,
      color: 'blue'
    },
    {
      title: 'Active Games',
      value: stats.games?.active || 0,
      change: '+5%',
      changeType: 'positive',
      icon: Gamepad2,
      color: 'green'
    },
    {
      title: 'Matches Today',
      value: stats.matches?.today || 0,
      change: '+23%',
      changeType: 'positive',
      icon: Activity,
      color: 'purple'
    },
    {
      title: 'Trivia Questions',
      value: stats.trivia?.active || 0,
      change: '+8%',
      changeType: 'positive',
      icon: Trophy,
      color: 'yellow'
    }
  ];

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        {statCards.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={stat.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: index * 0.1 }}
              className="bg-white rounded-lg shadow-sm border border-gray-200 p-6"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">{stat.title}</p>
                  <p className="text-3xl font-bold text-gray-900">{stat.value}</p>
                  <div className="flex items-center mt-2">
                    <TrendingUp className="h-4 w-4 text-green-500" />
                    <span className="text-sm text-green-600 ml-1">{stat.change}</span>
                    <span className="text-sm text-gray-500 ml-1">from last month</span>
                  </div>
                </div>
                <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${
                  stat.color === 'blue' ? 'bg-blue-100' : 
                  stat.color === 'green' ? 'bg-green-100' : 
                  stat.color === 'purple' ? 'bg-purple-100' : 
                  'bg-yellow-100'
                }`}>
                  <Icon className={`h-6 w-6 ${
                    stat.color === 'blue' ? 'text-blue-600' : 
                    stat.color === 'green' ? 'text-green-600' : 
                    stat.color === 'purple' ? 'text-purple-600' : 
                    'text-yellow-600'
                  }`} />
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Charts Section */}
      {chartData.userRegistrations && chartData.userRegistrations.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* User Registrations Chart */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">User Registrations (Last 7 Days)</h3>
            <div className="h-[300px] flex flex-col justify-end">
              <div className="flex items-end gap-2 h-full border-b border-gray-300">
                {chartData.userRegistrations.map((item, idx) => {
                  const maxCount = Math.max(...chartData.userRegistrations.map(d => d.count), 1);
                  const height = Math.max((item.count / maxCount) * 100, 5);
                  return (
                    <div key={idx} className="flex-1 flex flex-col items-center gap-1">
                      <div 
                        className="w-full bg-blue-500 rounded-t transition-all hover:bg-blue-600"
                        style={{ height: `${height}%` }}
                        title={`${item.count} users on ${new Date(item.date).toLocaleDateString()}`}
                      />
                      <span className="text-xs text-gray-500 mt-1">
                        {new Date(item.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Matches Played Chart */}
          {chartData.matchesPlayed && chartData.matchesPlayed.length > 0 && (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Matches Played (Last 7 Days)</h3>
              <div className="h-[300px] flex flex-col justify-end">
                <div className="flex items-end gap-2 h-full border-b border-gray-300">
                  {chartData.matchesPlayed.map((item, idx) => {
                    const maxCount = Math.max(...chartData.matchesPlayed.map(d => d.count), 1);
                    const height = Math.max((item.count / maxCount) * 100, 5);
                    return (
                      <div key={idx} className="flex-1 flex flex-col items-center gap-1">
                        <div 
                          className="w-full bg-green-500 rounded-t transition-all hover:bg-green-600"
                          style={{ height: `${height}%` }}
                          title={`${item.count} matches on ${new Date(item.date).toLocaleDateString()}`}
                        />
                        <span className="text-xs text-gray-500 mt-1">
                          {new Date(item.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Game Popularity Chart */}
      {chartData.gamePopularity && chartData.gamePopularity.length > 0 && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Game Popularity</h3>
          <div className="h-[300px] flex flex-col gap-4">
            {chartData.gamePopularity.map((game, idx) => {
              const maxMatches = Math.max(...chartData.gamePopularity.map(g => g.matches));
              const width = maxMatches > 0 ? (game.matches / maxMatches) * 100 : 0;
              return (
                <div key={idx} className="flex items-center gap-3">
                  <div className="w-32 text-sm font-medium text-gray-700">{game.name}</div>
                  <div className="flex-1 bg-gray-200 rounded-full h-8 relative overflow-hidden">
                    <div 
                      className="bg-purple-500 h-full rounded-full flex items-center justify-center text-white text-xs font-medium transition-all"
                      style={{ width: `${width}%` }}
                    >
                      {width > 20 && `${game.matches} matches`}
                    </div>
                  </div>
                  <div className="w-20 text-right text-sm font-semibold text-gray-900">
                    {game.matches}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent Activity */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Recent Activity</h2>
        </div>
        <div className="p-6">
          <div className="space-y-4">
            {data?.recentActivity?.users?.slice(0, 3).map((user) => (
              <div key={user.id} className="flex items-center space-x-4">
              <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                <UserPlus className="h-4 w-4 text-green-600" />
              </div>
              <div>
                  <p className="font-medium text-gray-900">New user registered: {user.username}</p>
                  <p className="text-sm text-gray-600">
                    {new Date(user.createdAt).toLocaleString()}
                  </p>
              </div>
            </div>
            ))}
            {data?.recentActivity?.matches?.slice(0, 3).map((match) => (
              <div key={match.id} className="flex items-center space-x-4">
              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                <GamepadIcon className="h-4 w-4 text-blue-600" />
              </div>
              <div>
                  <p className="font-medium text-gray-900">
                    Match started: {match.game?.displayName || 'Unknown Game'}
                  </p>
                  <p className="text-sm text-gray-600">
                    {match.participants?.length || 0} participants
                  </p>
              </div>
            </div>
            ))}
            {(!data?.recentActivity?.users?.length && !data?.recentActivity?.matches?.length) && (
              <p className="text-gray-500 text-center py-8">No recent activity</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardOverview;

