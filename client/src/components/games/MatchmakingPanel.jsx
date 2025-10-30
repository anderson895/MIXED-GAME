import React from 'react';
import { useMatchmaking } from '../../hooks/useMatchmaking';
import { useGames } from '../../hooks/useGames';
import LoadingSpinner from '../ui/LoadingSpinner';

const MatchmakingPanel = ({ gameName, onMatchFound, onCancel }) => {
  const { getGameIdByName } = useGames();
  const gameId = getGameIdByName(gameName);
  
  const {
    isSearching,
    searchTime,
    playersFound,
    estimatedWaitTime,
    error,
    startMatchmaking,
    cancelMatchmaking,
    formatTime,
    canStartMatchmaking,
    isConnected,
    hasUser,
    hasGameId,
  } = useMatchmaking(gameId, onMatchFound, onCancel);

  if (!isConnected) {
    return (
      <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50">
        <div className="bg-gradient-to-br from-primary-50 to-secondary-50 border-2 border-primary-500 rounded-2xl p-8 max-w-md w-full mx-4 text-center shadow-2xl">
          <h2 className="text-2xl font-bold text-primary-600 mb-4 font-display">
            Connecting to Server...
          </h2>
          <LoadingSpinner size="lg" className="mb-4" />
          <p className="text-gray-600">
            Please wait while we connect to the matchmaking server.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50">
      <div className="bg-gradient-to-br from-primary-50 to-secondary-50 border-2 border-primary-500 rounded-2xl p-8 max-w-lg w-full mx-4 text-center shadow-2xl">
        <h2 className="text-3xl font-bold text-primary-600 mb-6 font-display">
          Find Match - {gameName.charAt(0).toUpperCase() + gameName.slice(1)}
        </h2>
        
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <p className="text-red-600 font-medium">{error}</p>
          </div>
        )}
        
        {!isSearching ? (
          <div className="space-y-6">
            <div className="bg-primary-100/50 border border-primary-300 rounded-xl p-6 text-left">
              <h3 className="text-xl font-semibold text-primary-700 mb-4 text-center font-display">
                Game Mode: Competitive
              </h3>
              <div className="space-y-2 text-gray-700">
                <p className="flex items-center">
                  <span className="w-2 h-2 bg-primary-500 rounded-full mr-3"></span>
                  Race against another player
                </p>
                <p className="flex items-center">
                  <span className="w-2 h-2 bg-primary-500 rounded-full mr-3"></span>
                  First to reach 3 points wins
                </p>
                <p className="flex items-center">
                  <span className="w-2 h-2 bg-primary-500 rounded-full mr-3"></span>
                  Same defenders, different strategies
                </p>
              </div>
            </div>
            
            <div className="space-y-4">
              <button 
                className={`btn-primary w-full py-4 text-lg font-semibold ${
                  !canStartMatchmaking ? 'opacity-50 cursor-not-allowed' : ''
                }`}
                onClick={startMatchmaking}
                disabled={!canStartMatchmaking}
              >
                {!hasUser ? 'Login Required' : !hasGameId ? 'Loading Game...' : 'Find Match'}
              </button>
              
              <button 
                className="btn-secondary w-full py-3"
                onClick={onCancel}
              >
                Back to Menu
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="space-y-4">
              <LoadingSpinner size="lg" className="mx-auto" />
              <h3 className="text-xl font-semibold text-primary-600 font-display">
                Searching for Opponent...
              </h3>
            </div>
            
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-primary-100/50 border border-primary-300 rounded-lg p-4">
                <div className="text-sm text-gray-600 mb-1">Search Time</div>
                <div className="text-lg font-bold text-primary-600">
                  {formatTime(searchTime)}
                </div>
              </div>
              
              <div className="bg-primary-100/50 border border-primary-300 rounded-lg p-4">
                <div className="text-sm text-gray-600 mb-1">Players Found</div>
                <div className="text-lg font-bold text-primary-600">
                  {playersFound}
                </div>
              </div>
              
              <div className="bg-primary-100/50 border border-primary-300 rounded-lg p-4">
                <div className="text-sm text-gray-600 mb-1">Est. Wait Time</div>
                <div className="text-lg font-bold text-primary-600">
                  {estimatedWaitTime}
                </div>
              </div>
            </div>
            
            <div className="bg-accent-100/50 border border-accent-300 rounded-lg p-4 text-left">
              <h4 className="text-accent-700 font-semibold mb-3 text-center font-display">
                Tips while waiting:
              </h4>
              <ul className="space-y-2 text-gray-700 text-sm">
                <li className="flex items-start">
                  <span className="w-2 h-2 bg-accent-500 rounded-full mr-3 mt-2 flex-shrink-0"></span>
                  Practice your timing in single player
                </li>
                <li className="flex items-start">
                  <span className="w-2 h-2 bg-accent-500 rounded-full mr-3 mt-2 flex-shrink-0"></span>
                  Learn defender movement patterns
                </li>
                <li className="flex items-start">
                  <span className="w-2 h-2 bg-accent-500 rounded-full mr-3 mt-2 flex-shrink-0"></span>
                  Master the art of deception
                </li>
              </ul>
            </div>
            
            <button 
              className="btn-danger w-full py-3"
              onClick={cancelMatchmaking}
            >
              Cancel Search
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default MatchmakingPanel;
