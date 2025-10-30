import { useCallback } from 'react';
import api from '../utils/api';

export const useChatHistory = () => {
  const fetchChatHistory = useCallback(async (gameId, matchId, isMultiplayerMatch, chatRoom, user) => {
    try {
      // Don't fetch if no user or gameId
      if (!user || !gameId) {
        console.log('Skipping chat history fetch - missing user or gameId');
        return [];
      }

      let url;
      if (isMultiplayerMatch) {
        url = `/chat/match/${matchId}`;
      } else {
        url = `/chat/${gameId}?room=${chatRoom}`;
      }
      
      console.log('Fetching chat history from:', url);
      console.log('Game ID:', gameId);
      console.log('Match ID:', matchId);
      console.log('Chat Room:', chatRoom);
      console.log('Is Multiplayer Match:', isMultiplayerMatch);
      
      const response = await api.get(url);
      
      console.log('Response status:', response.status);
      console.log('Chat history data:', response.data);
      
      if (response.data.success && response.data.messages) {
        const formattedMessages = response.data.messages.map(msg => ({
          id: msg.id,
          userId: msg.userId,
          username: msg.user.username,
          avatar: msg.user.avatar,
          message: msg.message,
          timestamp: msg.createdAt,
          type: 'user'
        }));
        console.log('Loaded', formattedMessages.length, 'messages');
        return formattedMessages;
      } else {
        console.log('No messages found or invalid response format');
        return [];
      }
    } catch (error) {
      console.error('Failed to fetch chat history:', error);
      // Don't show error to user, just log it
      // Don't let chat errors cause logout
      return [];
    }
  }, []);

  return {
    fetchChatHistory
  };
};
