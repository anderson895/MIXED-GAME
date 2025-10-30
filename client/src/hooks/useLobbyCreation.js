import { useState, useCallback } from 'react';
import { api } from '../context/AuthContext.jsx';

/**
 * Custom hook for managing lobby creation logic
 */
export const useLobbyCreation = (gameId, user, onSuccess) => {
  const [isCreating, setIsCreating] = useState(false);
  const [createForm, setCreateForm] = useState({
    maxPlayers: 4,
    lobbyName: '',
    isPrivate: false,
    password: ''
  });

  const updateFormField = useCallback((field, value) => {
    setCreateForm(prev => ({
      ...prev,
      [field]: value
    }));
  }, []);

  const resetForm = useCallback(() => {
    setCreateForm({
      maxPlayers: 4,
      lobbyName: '',
      isPrivate: false,
      password: ''
    });
  }, []);

  const createLobby = useCallback(async () => {
    if (!user) {
      throw new Error('Please log in to create a lobby');
    }

    if (!createForm.lobbyName.trim()) {
      throw new Error('Please enter a lobby name');
    }

    try {
      setIsCreating(true);
      const response = await api.post('/matches', {
        gameId,
        mode: 'MULTIPLAYER',
        maxPlayers: createForm.maxPlayers,
        lobbyName: createForm.lobbyName,
        isPrivate: createForm.isPrivate,
        password: createForm.password
      });

      // Call success callback with lobby data
      if (onSuccess) {
        onSuccess({
          matchId: response.data.match.id,
          playerId: user.id,
          match: response.data.match
        });
      }

      // Reset form after successful creation
      resetForm();
      
      return response.data.match;
    } catch (error) {
      console.error('Failed to create lobby:', error);
      throw error;
    } finally {
      setIsCreating(false);
    }
  }, [gameId, user, createForm, onSuccess, resetForm]);

  return {
    createForm,
    isCreating,
    updateFormField,
    resetForm,
    createLobby
  };
};
