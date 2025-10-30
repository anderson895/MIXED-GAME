import React from 'react';
import { useSocket } from '../../context/SocketContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLobbyData } from '../../hooks/useLobbyData';
import { useLobbyCreation } from '../../hooks/useLobbyCreation';
import { useLobbyActions } from '../../hooks/useLobbyActions';
import { useLobbyPanel } from '../../hooks/useLobbyPanel';
import { lobbyUtils } from '../../hooks/lobbyUtils';
import LoadingSpinner from '../ui/LoadingSpinner';
import { 
  Users, 
  Plus, 
  RefreshCw, 
  Clock, 
  User, 
  Settings,
  Play,
  X,
  AlertCircle,
  CheckCircle
} from 'lucide-react';

const LobbyPanel = ({ gameId, gameName, onJoinLobby, onCancel }) => {
  const { socket, connected } = useSocket();
  const { user } = useAuth();
  
  // Custom hooks for separated logic
  const { activeTab, notifications, setTab, addNotification, removeNotification } = useLobbyPanel();
  const { lobbies, myLobbies, isLoading, error, fetchLobbies, fetchMyLobbies, isUserParticipant } = useLobbyData(gameId, user);
  const { createForm, isCreating, updateFormField, createLobby } = useLobbyCreation(gameId, user, onJoinLobby);
  const { joinLobby, leaveLobby } = useLobbyActions(socket, user, onJoinLobby, (error) => {
    addNotification(error.message || 'Failed to join lobby', 'error');
  });

  // Event handlers
  const handleJoinLobby = async (matchId) => {
    try {
      await joinLobby(matchId);
    } catch (error) {
      addNotification(error.message || 'Failed to join lobby', 'error');
    }
  };

  const handleLeaveLobby = async (matchId) => {
    try {
      await leaveLobby(matchId);
      // Refresh both lobby lists after leaving
      await Promise.all([fetchMyLobbies(), fetchLobbies()]);
      addNotification('Successfully left lobby', 'success');
    } catch (error) {
      addNotification(error.message || 'Failed to leave lobby', 'error');
    }
  };

  const handleCreateLobby = async () => {
    try {
      await createLobby();
      addNotification('Lobby created successfully!', 'success');
    } catch (error) {
      addNotification(error.message || 'Failed to create lobby', 'error');
    }
  };

  if (!connected) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-xl p-8 max-w-md mx-4 text-center">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Connecting to Server...</h2>
          <LoadingSpinner size="lg" />
          <p className="text-gray-600 mt-4">Please wait while we connect to the lobby server.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-primary-500 to-secondary-500 text-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold">Lobbies - {gameName}</h2>
            <button 
              onClick={onCancel}
              className="text-white hover:text-gray-200 transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
          
          {/* Tabs */}
          <div className="flex gap-2 mt-4">
            <button 
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                activeTab === 'browse' 
                  ? 'bg-white text-primary-600' 
                  : 'text-white hover:bg-white hover:bg-opacity-20'
              }`}
              onClick={() => setTab('browse')}
            >
              <Users className="w-4 h-4" />
              Browse Lobbies
            </button>
            <button 
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                activeTab === 'my-lobbies' 
                  ? 'bg-white text-primary-600' 
                  : 'text-white hover:bg-white hover:bg-opacity-20'
              }`}
              onClick={() => setTab('my-lobbies')}
            >
              <User className="w-4 h-4" />
              My Lobbies
            </button>
            <button 
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                activeTab === 'create' 
                  ? 'bg-white text-primary-600' 
                  : 'text-white hover:bg-white hover:bg-opacity-20'
              }`}
              onClick={() => setTab('create')}
            >
              <Plus className="w-4 h-4" />
              Create Lobby
            </button>
          </div>
        </div>

        {/* Notifications */}
        {notifications.length > 0 && (
          <div className="p-4 space-y-2">
            {notifications.map((notification) => (
              <div 
                key={notification.id}
                className={`flex items-center gap-2 p-3 rounded-lg ${
                  notification.type === 'error' 
                    ? 'bg-red-50 text-red-800 border border-red-200' 
                    : notification.type === 'success'
                    ? 'bg-green-50 text-green-800 border border-green-200'
                    : 'bg-blue-50 text-blue-800 border border-blue-200'
                }`}
              >
                {notification.type === 'error' ? (
                  <AlertCircle className="w-4 h-4" />
                ) : notification.type === 'success' ? (
                  <CheckCircle className="w-4 h-4" />
                ) : (
                  <AlertCircle className="w-4 h-4" />
                )}
                <span className="flex-1">{notification.message}</span>
                <button 
                  onClick={() => removeNotification(notification.id)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[60vh]">

          {activeTab === 'browse' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-semibold text-gray-900">Available Lobbies</h3>
                <button 
                  className="btn-secondary flex items-center gap-2"
                  onClick={fetchLobbies}
                  disabled={isLoading}
                >
                  <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg">
                  {error}
                </div>
              )}

              {isLoading ? (
                <div className="text-center py-8">
                  <LoadingSpinner size="lg" />
                  <p className="text-gray-600 mt-4">Loading lobbies...</p>
                </div>
              ) : lobbies.length === 0 ? (
                <div className="text-center py-12">
                  <Users className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">No Active Lobbies</h3>
                  <p className="text-gray-600">Be the first to create a lobby!</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {lobbies.map((lobby) => (
                    <LobbyCard
                      key={lobby.id}
                      lobby={lobby}
                      isUserParticipant={isUserParticipant(lobby)}
                      onJoin={() => handleJoinLobby(lobby.id)}
                      onLeave={() => handleLeaveLobby(lobby.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'my-lobbies' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-semibold text-gray-900">My Lobbies</h3>
                <button 
                  className="btn-secondary flex items-center gap-2"
                  onClick={fetchMyLobbies}
                  disabled={isLoading}
                >
                  <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>

              {!user ? (
                <div className="text-center py-12">
                  <User className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">Login Required</h3>
                  <p className="text-gray-600">Please log in to view your lobbies</p>
                </div>
              ) : myLobbies.length === 0 ? (
                <div className="text-center py-12">
                  <User className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">No Lobbies Created</h3>
                  <p className="text-gray-600">You haven't created any lobbies yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {myLobbies.map((lobby) => (
                    <LobbyCard
                      key={lobby.id}
                      lobby={lobby}
                      isUserParticipant={isUserParticipant(lobby)}
                      onJoin={() => handleJoinLobby(lobby.id)}
                      onLeave={() => handleLeaveLobby(lobby.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'create' && (
            <CreateLobbyForm
              form={createForm}
              isCreating={isCreating}
              user={user}
              onUpdateField={updateFormField}
              onSubmit={handleCreateLobby}
            />
          )}
        </div>

        {/* Footer */}
        <div className="bg-gray-50 px-6 py-4 border-t border-gray-200">
          <div className="flex justify-end">
            <button 
              className="btn-secondary flex items-center gap-2"
              onClick={onCancel}
            >
              <X className="w-4 h-4" />
              Back to Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// Lobby Card Component
const LobbyCard = ({ lobby, isUserParticipant, onJoin, onLeave }) => {
  const statusBadgeVariant = lobbyUtils.getStatusBadgeVariant(lobby.status);
  const isJoinable = lobbyUtils.isJoinable(lobby);
  const displayName = lobbyUtils.getLobbyDisplayName(lobby);

  const getStatusBadgeClass = (variant) => {
    switch (variant) {
      case 'warning': return 'bg-yellow-100 text-yellow-800';
      case 'success': return 'bg-green-100 text-green-800';
      case 'secondary': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-md transition-shadow">
      <div className="flex justify-between items-start">
        <div className="flex-1">
          <div className="flex items-center justify-between mb-2">
            <h4 className="font-semibold text-gray-900">{displayName}</h4>
            <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusBadgeClass(statusBadgeVariant)}`}>
              {lobby.status}
            </span>
          </div>
          
          <div className="flex items-center gap-4 text-sm text-gray-600 mb-3">
            <div className="flex items-center gap-1">
              <Users className="w-4 h-4" />
              <span>{lobby.currentPlayers}/{lobby.maxPlayers} players</span>
            </div>
            <div className="flex items-center gap-1">
              <Clock className="w-4 h-4" />
              <span>{lobbyUtils.formatTimeAgo(lobby.createdAt)}</span>
            </div>
            {lobby.isPrivate && (
              <div className="flex items-center gap-1">
                <Settings className="w-4 h-4" />
                <span>Private</span>
              </div>
            )}
          </div>
        </div>
        
        <div className="ml-4 flex items-center gap-2">
          {lobby.status === 'WAITING' ? (
            <>
              {isUserParticipant ? (
                <button 
                  onClick={onJoin}
                  className="btn-primary flex items-center gap-2"
                >
                  <Play className="w-4 h-4" />
                  Play
                </button>
              ) : (
                <button 
                  onClick={onJoin}
                  disabled={!isJoinable}
                  className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Play className="w-4 h-4" />
                  {isJoinable ? 'Join' : 'Full'}
                </button>
              )}
              {isUserParticipant && (
                <button 
                  onClick={onLeave}
                  className="btn-danger flex items-center gap-2"
                >
                  <X className="w-4 h-4" />
                  Leave
                </button>
              )}
            </>
          ) : lobby.status === 'IN_PROGRESS' ? (
            <>
              {isUserParticipant ? (
                <>
                  <button 
                    onClick={onJoin}
                    className="btn-primary flex items-center gap-2"
                  >
                    <Play className="w-4 h-4" />
                    Enter Game
                  </button>
                  <button 
                    onClick={onLeave}
                    className="btn-danger flex items-center gap-2"
                  >
                    <X className="w-4 h-4" />
                    Exit
                  </button>
                </>
              ) : (
                <span className="text-yellow-600 font-medium text-sm">
                  In Progress
                </span>
              )}
            </>
          ) : lobby.status === 'COMPLETED' ? (
            <span className="text-green-600 font-medium text-sm">
              Completed
            </span>
          ) : (
            <span className="text-gray-500 font-medium text-sm">
              {lobby.status}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

// Create Lobby Form Component
const CreateLobbyForm = ({ form, isCreating, user, onUpdateField, onSubmit }) => {
  const validation = lobbyUtils.validateLobbyForm(form);

  return (
    <div className="max-w-md mx-auto">
      <h3 className="text-lg font-semibold text-gray-900 mb-6">Create New Lobby</h3>
      
      <div className="space-y-4">
        <div>
          <label htmlFor="lobbyName" className="block text-sm font-medium text-gray-700 mb-2">
            Lobby Name *
          </label>
          <input
            id="lobbyName"
            type="text"
            value={form.lobbyName}
            onChange={(e) => onUpdateField('lobbyName', e.target.value)}
            placeholder="Enter lobby name..."
            maxLength={50}
            className="input-field"
          />
          {validation.errors.lobbyName && (
            <p className="text-red-600 text-sm mt-1">{validation.errors.lobbyName}</p>
          )}
        </div>

        <div>
          <label htmlFor="maxPlayers" className="block text-sm font-medium text-gray-700 mb-2">
            Max Players
          </label>
          <select
            id="maxPlayers"
            value={form.maxPlayers}
            onChange={(e) => onUpdateField('maxPlayers', parseInt(e.target.value))}
            className="input-field"
          >
            <option value={2}>2 Players</option>
            <option value={3}>3 Players</option>
            <option value={4}>4 Players</option>
            <option value={6}>6 Players</option>
            <option value={8}>8 Players</option>
          </select>
          {validation.errors.maxPlayers && (
            <p className="text-red-600 text-sm mt-1">{validation.errors.maxPlayers}</p>
          )}
        </div>

        <div className="flex items-center">
          <input
            id="isPrivate"
            type="checkbox"
            checked={form.isPrivate}
            onChange={(e) => onUpdateField('isPrivate', e.target.checked)}
            className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
          />
          <label htmlFor="isPrivate" className="ml-2 block text-sm text-gray-700">
            Private Lobby
          </label>
        </div>

        {form.isPrivate && (
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
              Password (Optional)
            </label>
            <input
              id="password"
              type="password"
              value={form.password}
              onChange={(e) => onUpdateField('password', e.target.value)}
              placeholder="Enter password..."
              className="input-field"
            />
            {validation.errors.password && (
              <p className="text-red-600 text-sm mt-1">{validation.errors.password}</p>
            )}
          </div>
        )}

        <button 
          onClick={onSubmit}
          disabled={isCreating || !user || !validation.isValid}
          className="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isCreating ? (
            <>
              <LoadingSpinner size="sm" />
              Creating...
            </>
          ) : (
            <>
              <Plus className="w-4 h-4" />
              Create Lobby
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default LobbyPanel;
