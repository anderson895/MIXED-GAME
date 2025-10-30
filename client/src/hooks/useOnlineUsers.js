import { useState, useCallback } from 'react';

export const useOnlineUsers = () => {
  const [onlineUsers, setOnlineUsers] = useState([]);

  const addUser = useCallback((userData) => {
    setOnlineUsers(prev => {
      // Avoid duplicates
      if (prev.find(u => u.id === userData.id)) return prev;
      return [...prev, userData];
    });
  }, []);

  const removeUser = useCallback((userData) => {
    setOnlineUsers(prev => prev.filter(u => u.id !== userData.id));
  }, []);

  const setUsers = useCallback((users) => {
    setOnlineUsers(users);
  }, []);

  const createSystemMessage = useCallback((message, type = 'system') => ({
    id: Date.now(),
    type,
    message,
    timestamp: new Date()
  }), []);

  return {
    onlineUsers,
    addUser,
    removeUser,
    setUsers,
    createSystemMessage
  };
};
