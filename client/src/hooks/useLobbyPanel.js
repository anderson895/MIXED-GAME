import { useState, useCallback } from 'react';

/**
 * Custom hook for managing lobby panel UI state and interactions
 */
export const useLobbyPanel = () => {
  const [activeTab, setActiveTab] = useState('browse'); // 'browse', 'create', or 'my-lobbies'
  const [notifications, setNotifications] = useState([]);

  const setTab = useCallback((tab) => {
    setActiveTab(tab);
  }, []);

  const addNotification = useCallback((message, type = 'info') => {
    const notification = {
      id: Date.now(),
      message,
      type,
      timestamp: new Date()
    };
    
    setNotifications(prev => [...prev, notification]);
    
    // Auto-remove notification after 5 seconds
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== notification.id));
    }, 5000);
  }, []);

  const removeNotification = useCallback((id) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  return {
    activeTab,
    notifications,
    setTab,
    addNotification,
    removeNotification,
    clearNotifications
  };
};
