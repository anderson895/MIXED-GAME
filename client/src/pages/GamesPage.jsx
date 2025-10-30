/* eslint-disable no-unused-vars */
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  Play, 
  Users, 
  Trophy, 
  Star, 
  Search,
  Filter,
  Gamepad2,
  Clock,
  Target,
  Wifi
} from 'lucide-react';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import LobbyPanel from '../components/games/LobbyPanel';
import { useGamesPage } from '../hooks/useGamesPage';
import { useLobbyManagement } from '../hooks/useLobbyManagement';
import { useGameSearch } from '../hooks/useGameSearch';
import { useGameUtils } from '../hooks/useGameUtils';
import { useLanguage } from '../context/LanguageContext';

// Helper function to get game image path
const getGameImage = (gameName) => {
  const gameImages = {
    'luksong-baka': '/luksong-baka.png',
    'patintero': '/patintero.png',
    'tumbang-preso': '/tumbang-preso.png',
  };
  return gameImages[gameName] || '/logo.png';
};

const GamesPage = () => {
  const { t } = useLanguage();
  const { gamesData, isLoading } = useGamesPage();
  const { 
    showLobby, 
    selectedGame, 
    handleStartLobby, 
    handleJoinLobby, 
    handleCancelLobby 
  } = useLobbyManagement();
  const { 
    searchTerm, 
    setSearchTerm, 
    sortBy, 
    setSortBy, 
    sortedGames 
  } = useGameSearch(gamesData);
  const { supportsMultiplayer, getGameStats } = useGameUtils();

  const gameStats = getGameStats(gamesData);
  const gameStatsWithIcons = gameStats.map((stat, index) => ({
    ...stat,
    icon: [Gamepad2, Users, Clock, Target][index]
  }));

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {showLobby && selectedGame && (
        <LobbyPanel
          gameId={selectedGame.id}
          gameName={selectedGame.displayName}
          onJoinLobby={handleJoinLobby}
          onCancel={handleCancelLobby}
        />
      )}
      
      <section className="bg-gradient-to-r from-primary-500 to-secondary-500 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center"
          >
            <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">
              {t('discoverGames')}
            </h1>
            <p className="text-xl text-primary-100 max-w-2xl mx-auto">
              {t('traditionalGamesDesc')}
            </p>
          </motion.div>
        </div>
      </section>
      <section className="py-12 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {gameStatsWithIcons.map((stat, index) => {
              const Icon = stat.icon;
              return (
                <motion.div
                  key={stat.label}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  className="text-center"
                >
                  <div className="w-16 h-16 bg-gradient-to-r from-primary-500 to-secondary-500 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Icon className="h-8 w-8 text-white" />
                  </div>
                  <div className="text-3xl font-bold text-gray-900 mb-2">
                    {stat.value}
                  </div>
                  <div className="text-gray-600">
                    {stat.label}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row gap-4 mb-8">
            <div className="flex-1 relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-5 w-5 text-gray-400" />
              </div>
              <input
                type="text"
                placeholder="Search games..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="input-field pl-10"
              />
            </div>
            <div className="flex items-center space-x-2">
              <Filter className="h-5 w-5 text-gray-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="input-field"
              >
                <option value="name">Sort by Name</option>
                <option value="players">Sort by Players</option>
              </select>
            </div>
          </div>
          {sortedGames.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {sortedGames.map((game, index) => (
                <motion.div
                  key={game.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  className="game-card group hover:scale-105 transition-transform duration-300"
                >
                  <div className="text-center">
                    {/* Game Image */}
                    <div className="w-20 h-20 mx-auto mb-6 rounded-full overflow-hidden group-hover:scale-110 transition-transform duration-300 shadow-lg">
                      <img 
                        src={getGameImage(game.name)} 
                        alt={game.displayName}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    {/* Game Info */}
                    <h3 className="text-2xl font-bold text-gray-900 mb-3">
                      {game.displayName}
                    </h3>
                    <p className="text-gray-600 mb-6">
                      {game.description || 'Experience this traditional Filipino game with modern gameplay.'}
                    </p>

                    {/* Game Stats */}
                    <div className="flex justify-center items-center space-x-6 mb-6 text-sm text-gray-500">
                      <div className="flex items-center space-x-1">
                        <Users className="h-4 w-4" />
                        <span>{game.minPlayers}-{game.maxPlayers} {t('players')}</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <Star className="h-4 w-4" />
                        <span>4.8 {t('rating')}</span>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="space-y-3">
                      <Link
                        to={`/games/${game.id}`}
                        className="w-full btn-primary inline-flex items-center justify-center space-x-2"
                      >
                        <Play className="h-5 w-5" />
                        <span>{t('playSolo')}</span>
                      </Link>
                      
                      {supportsMultiplayer(game) && (
                        <button
                          onClick={() => handleStartLobby(game)}
                          className="w-full bg-gradient-to-r from-primary-500 to-secondary-500 hover:from-primary-600 hover:to-secondary-600 text-white font-semibold py-3 px-6 rounded-lg transition-all duration-300 inline-flex items-center justify-center space-x-2"
                        >
                          <Wifi className="h-5 w-5" />
                          <span>{t('playOnline')}</span>
                        </button>
                      )}
                      
                      <div className="flex space-x-2">
                        <Link
                          to={`/games/${game.id}#leaderboard`}
                          className="flex-1 btn-outline text-sm py-2 inline-flex items-center justify-center space-x-1"
                        >
                          <Trophy className="h-4 w-4" />
                          <span>{t('leaderboardText')}</span>
                        </Link>
                        <Link
                          to={`/games/${game.id}#how-to-play`}
                          className="flex-1 btn-outline text-sm py-2 inline-flex items-center justify-center space-x-1"
                        >
                          <span>{t('howToPlay')}</span>
                        </Link>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="text-center py-16">
              <Gamepad2 className="h-16 w-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-900 mb-2">
                {t('noGamesFound')}
              </h3>
              <p className="text-gray-600">
                {searchTerm ? t('tryAdjustingSearch') : t('noGamesAvailable')}
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              {t('featuredGames')}
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              {t('startWithPopular')}
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {gamesData?.slice(0, 3).map((game, index) => (
              <motion.div
                key={game.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: index * 0.1 }}
                viewport={{ once: true }}
                className="bg-gradient-to-br from-primary-50 to-secondary-50 rounded-2xl p-8 border border-primary-100"
              >
                <div className="text-center">
                  <div className="w-16 h-16 mx-auto mb-4 rounded-full overflow-hidden">
                    <img 
                      src={getGameImage(game.name)} 
                      alt={game.displayName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 mb-2">
                    {game.displayName}
                  </h3>
                  <p className="text-gray-600 mb-6">
                    {game.description || 'Experience this traditional Filipino game with modern gameplay.'}
                  </p>
                  <Link
                    to={`/games/${game.id}`}
                    className="btn-primary inline-flex items-center space-x-2"
                  >
                    <Play className="h-4 w-4" />
                    <span>{t('playNow')}</span>
                  </Link>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default GamesPage;
