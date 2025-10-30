/**
 * Utility functions for lobby-related operations
 */
export const lobbyUtils = {
  /**
   * Format time ago string
   */
  formatTimeAgo: (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInSeconds = Math.floor((now - date) / 1000);
    
    if (diffInSeconds < 60) return 'Just now';
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
    return `${Math.floor(diffInSeconds / 86400)}d ago`;
  },

  /**
   * Get status color class
   */
  getStatusColor: (status) => {
    switch (status) {
      case 'WAITING': return 'text-yellow-500';
      case 'IN_PROGRESS': return 'text-green-500';
      case 'FINISHED': return 'text-gray-500';
      case 'COMPLETED': return 'text-green-500';
      default: return 'text-gray-500';
    }
  },

  /**
   * Get status badge variant
   */
  getStatusBadgeVariant: (status) => {
    switch (status) {
      case 'WAITING': return 'warning';
      case 'IN_PROGRESS': return 'success';
      case 'FINISHED': return 'secondary';
      case 'COMPLETED': return 'success';
      default: return 'secondary';
    }
  },

  /**
   * Check if lobby is joinable
   */
  isJoinable: (lobby) => {
    return lobby.status === 'WAITING' && lobby.currentPlayers < lobby.maxPlayers;
  },

  /**
   * Get lobby display name
   */
  getLobbyDisplayName: (lobby) => {
    return lobby.lobbyName || `Lobby ${lobby.id.slice(-6)}`;
  },

  /**
   * Validate lobby creation form
   */
  validateLobbyForm: (form) => {
    const errors = {};
    
    if (!form.lobbyName.trim()) {
      errors.lobbyName = 'Lobby name is required';
    }
    
    if (form.lobbyName.length > 50) {
      errors.lobbyName = 'Lobby name must be 50 characters or less';
    }
    
    if (form.maxPlayers < 2 || form.maxPlayers > 8) {
      errors.maxPlayers = 'Max players must be between 2 and 8';
    }
    
    if (form.isPrivate && form.password && form.password.length < 4) {
      errors.password = 'Password must be at least 4 characters';
    }
    
    return {
      isValid: Object.keys(errors).length === 0,
      errors
    };
  }
};
