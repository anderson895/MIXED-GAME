/* eslint-disable no-unused-vars */
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  Play, 
  Trophy, 
  Users, 
  Star, 
  ArrowRight,
  Gamepad2,
  Zap,
  Heart
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../context/AuthContext.jsx';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import { useLanguage } from '../context/LanguageContext.jsx';

// Helper function to get game image path
const getGameImage = (gameName) => {
  const gameImages = {
    'luksong-baka': '/luksong-baka.png',
    'patintero': '/patintero.png',
    'tumbang-preso': '/tumbang-preso.png',
  };
  return gameImages[gameName] || '/logo.png';
};

const HomePage = () => {
  const [currentTrivia, setCurrentTrivia] = useState(null);
  const { t } = useLanguage();

  // Fetch games
  const { data: gamesData, isLoading: gamesLoading } = useQuery({
    queryKey: ['games'],
    queryFn: async () => {
      const response = await api.get('/games');
      return response.data.games;
    }
  });

  // Fetch random trivia
  const { data: triviaData } = useQuery({
    queryKey: ['random-trivia'],
    queryFn: async () => {
      const response = await api.get('/trivia/random?count=1');
      return response.data.trivia[0];
    },
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  useEffect(() => {
    if (triviaData) {
      setCurrentTrivia(triviaData);
    }
  }, [triviaData]);

  const features = [
    {
      icon: Gamepad2,
      title: t('traditionalGames'),
      description: t('traditionalGamesDesc'),
    },
    {
      icon: Users,
      title: t('multiplayerFun'),
      description: t('multiplayerFunDesc'),
    },
    {
      icon: Trophy,
      title: t('leaderboards'),
      description: t('leaderboardsDesc'),
    },
    {
      icon: Zap,
      title: t('aiFeatures'),
      description: t('aiFeaturesDesc'),
    },
  ];

  const stats = [
    { label: t('activePlayers'), value: '1,234', icon: Users },
    { label: t('gamesPlayed'), value: '45,678', icon: Play },
    { label: t('culturalFacts'), value: '500+', icon: Star },
    { label: t('happyPlayers'), value: '98%', icon: Heart },
  ];

  if (gamesLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative bg-gradient-to-br from-primary-50 via-white to-secondary-50 py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <h1 className="text-4xl md:text-6xl font-bold text-gray-900 mb-6">
                {t('welcome')} {' '}
                <span className="text-gradient">Sari-Saring Laro</span>
              </h1>
              <p className="text-xl text-gray-600 mb-8 max-w-3xl mx-auto">
                {t('heroSubtitle')}
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Link
                  to="/games"
                  className="btn-primary inline-flex items-center space-x-2"
                >
                  <Play className="h-5 w-5" />
                  <span>{t('getStarted')}</span>
                </Link>
                <Link
                  to="/leaderboard"
                  className="btn-outline inline-flex items-center space-x-2"
                >
                  <Trophy className="h-5 w-5" />
                  <span>{t('leaderboardText')}</span>
                </Link>
              </div>
            </motion.div>
          </div>
        </div>

        {/* Floating elements */}
        <div className="absolute top-20 left-10 animate-float">
          <div className="w-16 h-16 bg-primary-200 rounded-full opacity-20"></div>
        </div>
        <div className="absolute bottom-20 right-10 animate-float" style={{ animationDelay: '1s' }}>
          <div className="w-12 h-12 bg-secondary-200 rounded-full opacity-20"></div>
        </div>
      </section>

      {/* Games Section */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              {t('discoverGames')}
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              {t('traditionalGamesDesc')}
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {gamesData?.map((game, index) => (
              <motion.div
                key={game.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: index * 0.1 }}
                viewport={{ once: true }}
                className="game-card group"
              >
                <div className="text-center">
                  <div className="w-20 h-20 mx-auto mb-4 rounded-full overflow-hidden group-hover:scale-110 transition-transform duration-300 shadow-lg">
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
                    <span>{t('playNow')}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              {t('heroTitle')}
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              {t('heroSubtitle')}
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {features.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <motion.div
                  key={feature.title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  viewport={{ once: true }}
                  className="text-center"
                >
                  <div className="w-16 h-16 bg-gradient-to-r from-primary-500 to-secondary-500 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Icon className="h-8 w-8 text-white" />
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 mb-2">
                    {feature.title}
                  </h3>
                  <p className="text-gray-600">
                    {feature.description}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-20 bg-gradient-to-r from-primary-500 to-secondary-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
              {t('communityText')}
            </h2>
            <p className="text-xl text-primary-100 max-w-2xl mx-auto">
              {t('footerDescription')}
            </p>
          </motion.div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {stats.map((stat, index) => {
              const Icon = stat.icon;
              return (
                <motion.div
                  key={stat.label}
                  initial={{ opacity: 0, scale: 0.8 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  viewport={{ once: true }}
                  className="text-center"
                >
                  <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Icon className="h-8 w-8 text-white" />
                  </div>
                  <div className="text-3xl font-bold text-white mb-2">
                    {stat.value}
                  </div>
                  <div className="text-primary-100">
                    {stat.label}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Cultural Trivia Section */}
      {currentTrivia && (
        <section className="py-20 bg-white">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              viewport={{ once: true }}
              className="text-center"
            >
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-8">
                {t('learnMore')}
              </h2>
              <div className="bg-gradient-to-r from-primary-50 to-secondary-50 rounded-2xl p-8 border border-primary-100">
                <div className="flex items-center justify-center mb-4">
                  <Star className="h-8 w-8 text-primary-500" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-4">
                  {currentTrivia.question}
                </h3>
                <p className="text-lg text-gray-600">
                  {currentTrivia.game?.displayName} • {currentTrivia.difficulty}
                </p>
              </div>
              <p className="text-sm text-gray-500 mt-4">
                {t('loading')}
              </p>
            </motion.div>
          </div>
        </section>
      )}

      {/* CTA Section */}
      <section className="py-20 bg-gray-900">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
              {t('readyToPlay')}
            </h2>
            <p className="text-xl text-gray-300 mb-8">
              {t('heroSubtitle')}
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                to="/register"
                className="btn-primary bg-white text-gray-900 hover:bg-gray-100"
              >
                {t('signUp')}
              </Link>
              <Link
                to="/games"
                className="btn-outline border-white text-white hover:bg-white hover:text-gray-900"
              >
                {t('exploreGames')}
              </Link>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  );
};

export default HomePage;
