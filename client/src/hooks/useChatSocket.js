import { useEffect } from 'react';
import { useSocket } from '../context/SocketContext.jsx';

export const useChatSocket = (gameId, matchId, isMultiplayerMatch, user, addMessage, addUser, removeUser, setUsers, createSystemMessage) => {
  const { socket } = useSocket();

  useEffect(() => {
    if (!socket || !user) return;

    const handleChatMessage = (message) => {
      addMessage(message);
    };

    const handleUserJoined = (userData) => {
      addUser(userData);
      const systemMessage = createSystemMessage(`${userData.username} joined the match`);
      addMessage(systemMessage);
    };

    const handleUserLeft = (userData) => {
      removeUser(userData);
      const systemMessage = createSystemMessage(`${userData.username} left the match`);
      addMessage(systemMessage);
    };

    const handleOnlineUsers = (users) => {
      setUsers(users);
    };

    // Join match chat room if this is a multiplayer match
    if (isMultiplayerMatch) {
      socket.emit('join-match-chat', {
        matchId,
        userId: user.id
      });
    }

    socket.on('chat-message', handleChatMessage);
    socket.on('user-joined-chat', handleUserJoined);
    socket.on('user-left-chat', handleUserLeft);
    socket.on('online-users-chat', handleOnlineUsers);

    return () => {
      // Leave match chat room on cleanup
      if (isMultiplayerMatch) {
        socket.emit('leave-match-chat', {
          matchId,
          userId: user.id
        });
      }
      
      socket.off('chat-message', handleChatMessage);
      socket.off('user-joined-chat', handleUserJoined);
      socket.off('user-left-chat', handleUserLeft);
      socket.off('online-users-chat', handleOnlineUsers);
    };
  }, [socket, user, matchId, isMultiplayerMatch, addMessage, addUser, removeUser, setUsers, createSystemMessage]);
};
