import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  Play, 
  Users, 
  Trophy, 
  Star, 
  ArrowLeft,
  Gamepad2,
  MessageCircle,
  Settings,
  Globe,
  X,
  BookOpen
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useGameData } from '../hooks/useGameData';
import { useMatchLogic } from '../hooks/useMatchLogic';
import { useGameState } from '../hooks/useGameState';
import { useSocket } from '../context/SocketContext.jsx';
import { useLobbyActions } from '../hooks/useLobbyActions';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import GameCanvas from '../components/games/GameCanvas';
import ChatPanel from '../components/games/ChatPanel';
import LobbyPanel from '../components/games/LobbyPanel';

// Helper function to get game image path
const getGameImage = (gameName) => {
  const gameImages = {
    'luksong-baka': '/luksong-baka.png',
    'patintero': '/patintero.png',
    'tumbang-preso': '/tumbang-preso.png',
  };
  return gameImages[gameName] || '/logo.png';
};

const GamePage = () => {
  const { gameId } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { gameData, isLoading, leaderboardData, matchesData } = useGameData(gameId);
  const { matchData, isGameActive, handleFindMatch, connected } = useMatchLogic(gameId);
  const [showTutorial, setShowTutorial] = useState(false);
  
  const { gameCanvasRef, handleGameStateUpdate } = useGameState(matchData);
  const { socket, connected: socketConnected } = useSocket();
  const [activeTab, setActiveTab] = useState('play');
  const [showLobbyPanel, setShowLobbyPanel] = useState(false);
  
  // Use the proper lobby joining mechanism
  const { joinLobby } = useLobbyActions(socket, user, (lobbyData) => {
    console.log('GamePage: === LOBBY JOINED CALLBACK ===');
    console.log('GamePage: Received lobby data:', lobbyData);
    console.log('GamePage: Navigating to game screen');
    
    navigate(`/games/${gameId}?match=${lobbyData.matchId}&player=${lobbyData.playerId}`, {
      state: { matchData: lobbyData.match }
    });
    
    console.log('GamePage: Navigation completed');
  }, (error) => {
    console.error('GamePage: Lobby join error:', error);
    alert(error.message || 'Failed to join lobby');
  });

  const handleJoinExistingMatch = async (match) => {
    
    if (!isAuthenticated) {
      console.log('GamePage: Not authenticated, redirecting to login');
      navigate('/login');
      return;
    }

    if (!socketConnected) {
      console.log('GamePage: Not connected, showing alert');
      alert('Please wait for connection to server');
      return;
    }

    if (match.currentPlayers >= match.maxPlayers) {
      console.log('GamePage: Match is full, showing alert');
      alert('This match is full');
      return;
    }

    try {
      console.log('GamePage: Calling joinLobby with matchId:', match.id);
      await joinLobby(match.id);
      console.log('GamePage: joinLobby completed - navigation will happen via callback');
    } catch (error) {
      console.error('GamePage: Failed to join lobby:', error);
      alert(error.message || 'Failed to join lobby');
    }
  };



  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!gameData?.game) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Gamepad2 className="h-16 w-16 text-gray-400 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Game Not Found</h2>
          <p className="text-gray-600 mb-4">The requested game could not be found.</p>
          <Link to="/games" className="btn-primary">
            Browse Games
          </Link>
        </div>
      </div>
    );
  }

  const { game, gameStats, topPlayers } = gameData;

  // Game-specific tutorial content
  const getTutorialContent = () => {
    const tutorials = {
      'patintero': {
        title: 'How to Play Patintero',
        objective: 'Score 3 successful round trips by reaching the end zone and returning to the start zone without being tagged',
        controls: [
          'WASD or Arrow Keys - Move your character in any direction',
          'Stay within the start zone until you\'re ready to run',
          'Move quickly across the grid lanes',
          'Return to the start zone after reaching the end zone'
        ],
        rules: [
          'You play as the RUNNER (attacker) trying to cross the grid',
          'AI-controlled DEFENDERS (guards) patrol the horizontal lines on the grid',
          'Defenders can only move left and right along their lane lines',
          'Your goal is to cross from START ZONE to END ZONE and back to START ZONE',
          'This counts as 1 successful round - you need 3 rounds to win',
          'If a defender tags you while you\'re on a lane line, you\'re caught and the round resets',
          'You can move freely anywhere in the zones, but must cross the dangerous lane lines',
          'Watch the defenders\' movement patterns before making your move',
          'The game gets harder with each successful round',
          'First to complete 3 rounds wins the game'
        ],
        gameplay: [
          'Start: Begin in the green START ZONE at the bottom',
          'Cross: Move across the 4 grid lanes to reach the RED END ZONE',
          'Return: Once you reach the end zone, you must return to the START ZONE',
          'Complete: Round is complete when you return to START after reaching END',
          'Repeat: Do this 3 times to win'
        ],
        tips: [
          'Watch defender movement patterns - they move back and forth predictably',
          'Wait for defenders to move away before crossing their lane',
          'Use quick, decisive movements - hesitation gets you caught',
          'There are 4 lanes to cross - time each lane crossing carefully',
          'You can pause in zones safely, but lanes are dangerous',
          'Coordinate with teammates in multiplayer to create distractions',
          'Defenders have AI that learns your patterns - vary your approach',
          'Speed is important, but timing is everything',
          'Look for gaps when defenders change direction',
          'Practice timing before attempting multiple successful rounds'
        ]
      },
      'tumbang-preso': {
        title: 'How to Play Tumbang Preso',
        objective: 'Knock down the can with your slipper while avoiding the guard (IT)',
        controls: [
          'Mouse Drag - Aim and throw your slipper (drag from player to target)',
          'WASD or Arrow Keys - Move your character to collect thrown slippers',
          'Mouse Click - Throw slipper when ready',
          'Trajectory Line - Shows the path your slipper will take',
          'Collect thrown slippers from the ground before guard tags you'
        ],
        rules: [
          'You play as one of the throwers trying to knock down the can',
          'An AI guard (IT) protects the can in the center of the field',
          'Drag from your player to aim the slipper trajectory',
          'You have limited slippers - collect them from the ground after throwing',
          'The guard will try to tag you while you retrieve your slipper',
          'If you\'re tagged while retrieving your slipper, you lose a life',
          'Each round gives you opportunities to throw at the can',
          'Successfully knock down the can to score points',
          'The game has multiple rounds with increasing difficulty',
          'You have 3 lives - don\'t get tagged too many times'
        ],
        gameplay: [
          'Position yourself near the can at a good throwing angle',
          'Drag your mouse to aim - watch the trajectory line',
          'Release to throw your slipper toward the can',
          'Move quickly to collect your slipper from the ground',
          'Avoid the guard who patrols and tries to tag you',
          'Repeat until you knock down the can or run out of lives',
          'Score points for successful can knockdowns'
        ],
        tips: [
          'Aim for the can\'s center - direct hits are more effective',
          'The trajectory line shows exactly where your slipper will go',
          'Don\'t wait too long to collect your slipper - guard will come for you',
          'Watch guard movement patterns before throwing',
          'Throw from different angles to confuse the guard',
          'Multiple quick throws are better than waiting for perfect aim',
          'Move strategically - you\'re safer when guard is away',
          'Retrieve slippers immediately after throwing',
          'Coordinate with teammates to distract the guard',
          'Speed is key when collecting slippers',
          'Practice trajectory aiming to improve accuracy'
        ]
      },
      'luksong-baka': {
        title: 'How to Play Luksong Baka',
        objective: 'Jump over the AI obstacle (the baka/calf) without touching it as it swings under your feet',
        controls: [
          'SPACE or UP Arrow - Jump over the swinging obstacle',
          'Time your jump to clear the obstacle at the right moment',
          'Jump higher for slower-moving obstacles',
          'Practice timing for consistent successful jumps'
        ],
        rules: [
          'You\'re the jumper standing over the obstacle',
          'An AI-controlled obstacle swings back and forth under your feet',
          'You must jump when the obstacle approaches to clear it',
          'The obstacle has increased height each round',
          'If the obstacle touches you, you fail that round',
          'You have multiple attempts per round',
          'Each successful jump adds to your score',
          'The game gets progressively harder with higher obstacles',
          'Win by completing all rounds without being tagged by the obstacle',
          'Last player to successfully clear all rounds wins'
        ],
        gameplay: [
          'Round 1: Low obstacle height - easy to jump over',
          'Round 2: Medium height - requires better timing',
          'Round 3+: High obstacles - precise timing essential',
          'The obstacle swings at different speeds',
          'Watch the obstacle\'s movement pattern',
          'Jump at the right moment to clear it successfully',
          'Complete all rounds to maximize your score'
        ],
        tips: [
          'Watch the obstacle\'s movement speed - it varies',
          'Jump just before the obstacle reaches your position',
          'Higher obstacles require jumping earlier',
          'Don\'t jump too early or too late - timing is critical',
          'The obstacle speed increases with difficulty',
          'Stay calm and focus on the rhythm',
          'Practice the timing in early rounds',
          'Each round gets progressively more challenging',
          'Consistent successful jumps win the game',
          'Master the timing to score high points'
        ]
      }
    };

    return tutorials[gameId] || {
      title: `How to Play ${game?.displayName}`,
      objective: 'Follow the on-screen instructions',
      controls: [
        'WASD or Arrow Keys - Move',
        'SPACE - Jump or interact',
        'Mouse Click - Additional actions'
      ],
      rules: [
        'Follow the game objectives',
        'Work with your team if multiplayer',
        'Have fun playing!'
      ],
      gameplay: [
        'Watch the tutorial',
        'Learn the controls',
        'Start playing'
      ],
      tips: [
        'Read the instructions',
        'Practice makes perfect',
        'Enjoy the game!'
      ]
    };
  };

  const tutorialContent = getTutorialContent();

  const tabs = [
    { id: 'play', name: 'Play', icon: Play },
    { id: 'leaderboard', name: 'Leaderboard', icon: Trophy },
    { id: 'chat', name: 'Chat', icon: MessageCircle },
  ];

  const handleLobbyJoined = (lobbyData) => {
    console.log('GamePage: === LOBBY JOINED CALLBACK ===');
    console.log('GamePage: Received lobby data:', lobbyData);
    console.log('GamePage: Navigating to game screen');
    
    navigate(`/games/${gameId}?match=${lobbyData.matchId}&player=${lobbyData.playerId}`, {
      state: { matchData: lobbyData.match }
    });
    
    console.log('GamePage: Navigation completed');
    setShowLobbyPanel(false);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Lobby Panel */}
      {showLobbyPanel && (
        <LobbyPanel 
          gameId={gameId}
          gameName={gameData?.game?.displayName || gameId}
          onJoinLobby={handleLobbyJoined}
          onCancel={() => setShowLobbyPanel(false)}
        />
      )}
      {/* Header */}
      <div className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-4">
            <div className="flex items-center space-x-4">
              <Link
                to="/games"
                className="flex items-center space-x-2 text-gray-600 hover:text-primary-600 transition-colors duration-200"
              >
                <ArrowLeft className="h-5 w-5" />
                <span>Back to Games</span>
              </Link>
              <div className="h-6 w-px bg-gray-300" />
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 rounded-lg overflow-hidden flex items-center justify-center">
                  <img 
                    src={getGameImage(game.name)} 
                    alt={game.displayName}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-gray-900">
                    {game.displayName}
                  </h1>
                  <p className="text-gray-600">
                    {game.minPlayers}-{game.maxPlayers} players
                  </p>
                </div>
              </div>
            </div>

            {/* Game Stats */}
            <div className="hidden md:flex items-center space-x-6 text-sm text-gray-600">
              <div className="flex items-center space-x-1">
                <Users className="h-4 w-4" />
                <span>{gameStats?.gamesPlayed || 0} games played</span>
              </div>
              <div className="flex items-center space-x-1">
                <Trophy className="h-4 w-4" />
                <span>{gameStats?.wins || 0} wins</span>
              </div>
              <div className="flex items-center space-x-1">
                <Star className="h-4 w-4" />
                <span>{gameStats?.winRate?.toFixed(1) || 0}% win rate</span>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex space-x-8">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center space-x-2 py-2 px-1 border-b-2 font-medium text-sm transition-colors duration-200 ${
                    activeTab === tab.id
                      ? 'border-primary-500 text-primary-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-3">
            {activeTab === 'play' && (
              <div className="space-y-6">
                {/* Game Canvas */}
                <div className="bg-white rounded-xl shadow-lg overflow-hidden">
                  <div className="p-6 border-b border-gray-200">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xl font-bold text-gray-900">
                        {game.displayName}
                      </h2>
                      <div className="flex items-center space-x-2">
                        {!socketConnected && (
                          <div className="flex items-center space-x-2 text-yellow-600">
                            <div className="w-2 h-2 bg-yellow-500 rounded-full animate-pulse" />
                            <span className="text-sm">Connecting...</span>
                          </div>
                        )}
                        {socketConnected && (
                          <div className="flex items-center space-x-2 text-green-600">
                            <div className="w-2 h-2 bg-green-500 rounded-full" />
                            <span className="text-sm">Connected</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  <div className="p-6">
                    
                    {isGameActive && matchData ? (
                      <GameCanvas
                        ref={gameCanvasRef}
                        gameId={gameId}
                        gameName={game.name}
                        matchData={matchData}
                        onGameStateUpdate={handleGameStateUpdate}
                        socket={socket}
                      />
                    ) : (
                      <div className="text-center py-16">
                        <Gamepad2 className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                        <h3 className="text-xl font-semibold text-gray-900 mb-2">
                          Ready to Play?
                        </h3>
                        <p className="text-gray-600 mb-6">
                          Start a new game or join an existing match
                        </p>
                        <div className="flex flex-col sm:flex-row gap-4 justify-center">
                          {isAuthenticated ? (
                            <button
                              onClick={() => handleFindMatch(user?.level || 1)}
                              disabled={!connected}
                              className="btn-primary inline-flex items-center space-x-2 disabled:opacity-50"
                            >
                              <Play className="h-5 w-5" />
                              <span>Find Match</span>
                            </button>
                          ) : (
                            <Link
                              to="/login"
                              className="btn-primary inline-flex items-center space-x-2"
                            >
                              <Play className="h-5 w-5" />
                              <span>Login to Play</span>
                            </Link>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Active Matches */}
                {matchesData && matchesData.length > 0 && (
                  <div className="bg-white rounded-xl shadow-lg p-6">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">
                      Active Matches
                    </h3>
                    <div className="space-y-3">
                      {matchesData.map((match) => (
                        <div
                          key={match.id}
                          className="flex items-center justify-between p-4 bg-gray-50 rounded-lg"
                        >
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 bg-primary-100 rounded-full flex items-center justify-center">
                              <Users className="h-4 w-4 text-primary-600" />
                            </div>
                            <div>
                              <p className="font-medium text-gray-900">
                                Match #{match.id.slice(-6)}
                              </p>
                              <p className="text-sm text-gray-600">
                                {match.currentPlayers}/{match.maxPlayers} players
                              </p>
                              <p className="text-xs text-gray-500">
                                Status: {match.status === 'WAITING' ? 'Waiting for players' : 'In Progress'}
                              </p>
                            </div>
                          </div>
                          <button 
                            onClick={() => handleJoinExistingMatch(match)}
                            className="btn-primary text-sm py-2 px-4"
                          >
                            {match.status === 'WAITING' ? 'Join Match' : 'Join Game'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'leaderboard' && (
              <div className="bg-white rounded-xl shadow-lg p-6">
                <h2 className="text-xl font-bold text-gray-900 mb-6">
                  {game.displayName} Leaderboard
                </h2>
                {leaderboardData && leaderboardData.length > 0 ? (
                  <div className="space-y-4">
                    {leaderboardData.map((player, index) => (
                      <div
                        key={player.user.id}
                        className="flex items-center justify-between p-4 bg-gray-50 rounded-lg"
                      >
                        <div className="flex items-center space-x-4">
                          <div className="flex items-center justify-center w-8 h-8 bg-gradient-to-r from-primary-500 to-secondary-500 rounded-full text-white font-bold text-sm">
                            {index + 1}
                          </div>
                          <div className="flex items-center space-x-3">
                            {player.user.avatar ? (
                              <img
                                src={player.user.avatar}
                                alt={player.user.username}
                                className="w-10 h-10 rounded-full"
                              />
                            ) : (
                              <div className="w-10 h-10 bg-gray-300 rounded-full flex items-center justify-center">
                                <span className="text-sm font-medium text-gray-600">
                                  {player.user.username.charAt(0).toUpperCase()}
                                </span>
                              </div>
                            )}
                            <div>
                              <p className="font-medium text-gray-900">
                                {player.user.username}
                              </p>
                              <p className="text-sm text-gray-600">
                                Level {player.user.level}
                              </p>
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-gray-900">
                            {player.winRate.toFixed(1)}% win rate
                          </p>
                          <p className="text-sm text-gray-600">
                            {player.gamesPlayed} games
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <Trophy className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600">No leaderboard data available yet.</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'chat' && (
              <ChatPanel 
                gameId={gameId} 
                matchId={matchData?.matchId}
                matchData={matchData}
              />
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Game Info */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                Game Information
              </h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Players:</span>
                  <span className="font-medium">{game.minPlayers}-{game.maxPlayers}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Difficulty:</span>
                  <span className="font-medium">Medium</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Duration:</span>
                  <span className="font-medium">5-10 min</span>
                </div>
              </div>
            </div>

            {/* Top Players */}
            {topPlayers && topPlayers.length > 0 && (
              <div className="bg-white rounded-xl shadow-lg p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  Top Players
                </h3>
                <div className="space-y-3">
                  {topPlayers.slice(0, 5).map((player, index) => (
                    <div key={player.user.id} className="flex items-center space-x-3">
                      <div className="flex items-center justify-center w-6 h-6 bg-gradient-to-r from-primary-500 to-secondary-500 rounded-full text-white font-bold text-xs">
                        {index + 1}
                      </div>
                      <div className="flex-1">
                        <p className="font-medium text-gray-900 text-sm">
                          {player.user.username}
                        </p>
                        <p className="text-xs text-gray-600">
                          {player.winRate.toFixed(1)}% win rate
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* How to Play */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                How to Play
              </h3>
              <div className="space-y-3 text-sm text-gray-600">
                <p>
                  Learn the traditional rules and modern gameplay mechanics of {game.displayName}.
                </p>
                <button 
                  onClick={() => setShowTutorial(true)}
                  className="btn-outline w-full text-sm py-2 inline-flex items-center justify-center space-x-2"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>View Tutorial</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tutorial Modal */}
      {showTutorial && (
          <div className="fixed inset-0 z-50 overflow-y-auto">
            {/* Background overlay */}
            <div 
              className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" 
              onClick={() => setShowTutorial(false)}
            />
            
            {/* Modal container */}
            <div className="flex items-center justify-center min-h-screen px-4 py-4">
              {/* Modal panel */}
              <div
                className="relative bg-white rounded-lg text-left overflow-hidden shadow-xl w-full max-w-3xl animate-in fade-in-0 zoom-in-95 duration-200"
              >
                {/* Header */}
                <div className="bg-gradient-to-r from-primary-500 to-secondary-500 px-6 py-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center">
                        <BookOpen className="h-6 w-6 text-primary-600" />
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-white">{tutorialContent.title}</h3>
                        <p className="text-primary-100 text-sm">{game?.displayName}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setShowTutorial(false)}
                      className="text-white hover:bg-white/20 rounded-full p-1 transition-colors"
                    >
                      <X className="h-6 w-6" />
                    </button>
                  </div>
                </div>

                {/* Content */}
                <div className="px-6 py-4 max-h-96 overflow-y-auto">
                  {/* Objective */}
                  <div className="mb-6">
                    <h4 className="text-lg font-semibold text-gray-900 mb-2 flex items-center space-x-2">
                      <Trophy className="h-5 w-5 text-yellow-500" />
                      <span>Objective</span>
                    </h4>
                    <p className="text-gray-700">{tutorialContent.objective}</p>
                  </div>

                  {/* Controls */}
                  <div className="mb-6">
                    <h4 className="text-lg font-semibold text-gray-900 mb-2 flex items-center space-x-2">
                      <Gamepad2 className="h-5 w-5 text-blue-500" />
                      <span>Controls</span>
                    </h4>
                    <ul className="space-y-2">
                      {tutorialContent.controls.map((control, index) => (
                        <li key={index} className="flex items-start space-x-2 text-gray-700">
                          <span className="text-primary-500 mt-1">•</span>
                          <span>{control}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Rules */}
                  <div className="mb-6">
                    <h4 className="text-lg font-semibold text-gray-900 mb-2 flex items-center space-x-2">
                      <BookOpen className="h-5 w-5 text-green-500" />
                      <span>Rules</span>
                    </h4>
                    <ul className="space-y-2">
                      {tutorialContent.rules.map((rule, index) => (
                        <li key={index} className="flex items-start space-x-2 text-gray-700">
                          <span className="text-primary-500 mt-1">•</span>
                          <span>{rule}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Gameplay Flow */}
                  {tutorialContent.gameplay && (
                    <div className="mb-6">
                      <h4 className="text-lg font-semibold text-gray-900 mb-2 flex items-center space-x-2">
                        <Play className="h-5 w-5 text-purple-500" />
                        <span>Gameplay Flow</span>
                      </h4>
                      <ul className="space-y-2">
                        {tutorialContent.gameplay.map((step, index) => (
                          <li key={index} className="flex items-start space-x-2 text-gray-700">
                            <span className="text-purple-500 mt-1">→</span>
                            <span><strong>{step.split(':')[0]}:</strong> {step.split(':').slice(1).join(':')}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Tips */}
                  <div className="mb-6">
                    <h4 className="text-lg font-semibold text-gray-900 mb-2 flex items-center space-x-2">
                      <Star className="h-5 w-5 text-yellow-500" />
                      <span>Pro Tips</span>
                    </h4>
                    <ul className="space-y-2">
                      {tutorialContent.tips.map((tip, index) => (
                        <li key={index} className="flex items-start space-x-2 text-gray-700">
                          <span className="text-primary-500 mt-1">•</span>
                          <span>{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Footer */}
                <div className="bg-gray-50 px-6 py-4 flex justify-end space-x-3">
                  <button
                    onClick={() => setShowTutorial(false)}
                    className="btn-primary inline-flex items-center space-x-2"
                  >
                    <Play className="h-4 w-4" />
                    <span>Got it! Let's play</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
    </div>
  );
};

export default GamePage;
