import { useState, useCallback } from 'react';
import { useSocket } from '../context/SocketContext.jsx';

export const useChat = (gameId, matchId, matchData, user) => {
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const { socket, connected, sendChatMessage } = useSocket();

  // Determine if this is a multiplayer match
  const isMultiplayerMatch = matchId && matchData;
  const chatRoom = isMultiplayerMatch ? `match-chat-${matchId}` : `game-${gameId}`;

  const handleSendMessage = useCallback((e) => {
    e.preventDefault();
    if (!newMessage.trim() || !connected || !user) return;

    const messageText = newMessage.trim();
    setNewMessage('');

    // Send message via socket
    if (isMultiplayerMatch) {
      // Send to match chat room
      socket.emit('chat-message', {
        userId: user.id,
        gameId,
        message: messageText,
        room: chatRoom
      });
    } else {
      // Use existing sendChatMessage for regular game chat
      sendChatMessage(gameId, messageText);
    }
  }, [newMessage, connected, user, isMultiplayerMatch, socket, gameId, chatRoom, sendChatMessage]);

  const addMessage = useCallback((message) => {
    setMessages(prev => [...prev, message]);
  }, []);

  const setMessagesFromHistory = useCallback((historyMessages) => {
    setMessages(historyMessages);
  }, []);

  const formatTime = useCallback((timestamp) => {
    try {
      const date = new Date(timestamp);
      if (isNaN(date.getTime())) {
        return new Date().toLocaleTimeString([], { 
          hour: '2-digit', 
          minute: '2-digit' 
        });
      }
      return date.toLocaleTimeString([], { 
        hour: '2-digit', 
        minute: '2-digit' 
      });
    } catch {
      return new Date().toLocaleTimeString([], { 
        hour: '2-digit', 
        minute: '2-digit' 
      });
    }
  }, []);

  const getInitials = useCallback((username) => {
    return username?.charAt(0).toUpperCase();
  }, []);

  return {
    messages,
    newMessage,
    setNewMessage,
    handleSendMessage,
    addMessage,
    setMessagesFromHistory,
    formatTime,
    getInitials,
    connected,
    isMultiplayerMatch,
    chatRoom
  };
};
