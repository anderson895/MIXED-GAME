/* eslint-disable no-unused-vars */
import { useState, useEffect, useRef } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Send, MessageCircle, Users, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { motion } from 'framer-motion';
import { useChat } from '../../hooks/useChat';
import { useOnlineUsers } from '../../hooks/useOnlineUsers';
import { useChatHistory } from '../../hooks/useChatHistory';
import { useChatSocket } from '../../hooks/useChatSocket';

const ChatPanel = ({ gameId, matchId, matchData }) => {
  const [isOpen, setIsOpen] = useState(false);
  const { user } = useAuth();
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  // Custom hooks for chat functionality
  const {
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
  } = useChat(gameId, matchId, matchData, user);

  const {
    onlineUsers,
    addUser,
    removeUser,
    setUsers,
    createSystemMessage
  } = useOnlineUsers();

  const { fetchChatHistory } = useChatHistory();

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Load chat history on component mount (only if user is authenticated)
  useEffect(() => {
    if (user && gameId) {
      console.log('Loading chat history for user:', user.username, 'game:', gameId);
      const loadHistory = async () => {
        const historyMessages = await fetchChatHistory(gameId, matchId, isMultiplayerMatch, chatRoom, user);
        setMessagesFromHistory(historyMessages);
      };
      loadHistory();
    } else {
      console.log('Skipping chat history load - no user or gameId:', { user: !!user, gameId });
    }
  }, [fetchChatHistory, user, gameId, matchId, isMultiplayerMatch, chatRoom, setMessagesFromHistory]);

  // Socket event handling
  useChatSocket(gameId, matchId, isMultiplayerMatch, user, addMessage, addUser, removeUser, setUsers, createSystemMessage);

  // Enhanced handleSendMessage to include focus management
  const handleSendMessageWithFocus = (e) => {
    handleSendMessage(e);
    // Focus input again
    inputRef.current?.focus();
  };

  return (
    <div className="bg-white rounded-xl shadow-lg overflow-hidden">
      {/* Chat Header */}
      <div className="bg-gradient-to-r from-primary-500 to-secondary-500 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <MessageCircle className="h-6 w-6 text-white" />
            <div>
              <h3 className="text-lg font-semibold text-white">
                {isMultiplayerMatch ? 'Match Chat' : 'Game Chat'}
              </h3>
              <div className="flex items-center space-x-2 text-primary-100">
                <div className={`w-2 h-2 rounded-full ${connected ? 'bg-green-400' : 'bg-red-400'}`} />
                <span className="text-sm">
                  {connected ? `${onlineUsers.length} players online` : 'Connecting...'}
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="text-white hover:text-primary-100 transition-colors duration-200"
          >
            {isOpen ? <X className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="flex"
          >
            {/* Chat Messages */}
            <div className="flex-1 flex flex-col h-96">
              {/* Messages Container */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.length === 0 ? (
                  <div className="text-center text-gray-500 py-8">
                    <MessageCircle className="h-12 w-12 mx-auto mb-2 text-gray-300" />
                    <p>No messages yet. Start the conversation!</p>
                  </div>
                ) : (
                  messages.map((message) => (
                    <motion.div
                      key={message.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2 }}
                      className={`flex ${message.userId === user?.id ? 'justify-end' : 'justify-start'}`}
                    >
                      {message.type === 'system' ? (
                        <div className="text-center w-full">
                          <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded-full">
                            {message.message}
                          </span>
                        </div>
                      ) : (
                        <div className={`flex items-start space-x-2 max-w-xs ${message.userId === user?.id ? 'flex-row-reverse space-x-reverse' : ''}`}>
                          {/* Avatar */}
                          <div className="flex-shrink-0">
                            {message.avatar ? (
                              <img
                                src={message.avatar}
                                alt={message.username}
                                className="w-8 h-8 rounded-full"
                              />
                            ) : (
                              <div className="w-8 h-8 bg-gradient-to-r from-primary-500 to-secondary-500 rounded-full flex items-center justify-center">
                                <span className="text-white text-sm font-medium">
                                  {getInitials(message.username)}
                                </span>
                              </div>
                            )}
                          </div>
                          
                          {/* Message */}
                          <div className={`flex flex-col ${message.userId === user?.id ? 'items-end' : 'items-start'}`}>
                            <div className={`px-3 py-2 rounded-lg ${
                              message.userId === user?.id
                                ? 'bg-primary-500 text-white'
                                : 'bg-gray-100 text-gray-900'
                            }`}>
                              <p className="text-sm">{message.message}</p>
                            </div>
                            <div className="flex items-center space-x-1 mt-1">
                              <span className="text-xs text-gray-500">
                                {message.username}
                              </span>
                              <span className="text-xs text-gray-400">
                                {formatTime(message.timestamp)}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  ))
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Input */}
              {user && connected ? (
                <form onSubmit={handleSendMessageWithFocus} className="p-4 border-t border-gray-200">
                  <div className="flex space-x-2">
                    <input
                      ref={inputRef}
                      type="text"
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      placeholder="Type a message..."
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                      maxLength={200}
                    />
                    <button
                      type="submit"
                      disabled={!newMessage.trim()}
                      className="px-4 py-2 bg-primary-500 text-white rounded-lg hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    {newMessage.length}/200 characters
                  </p>
                </form>
              ) : (
                <div className="p-4 border-t border-gray-200 text-center">
                  {!user ? (
                    <p className="text-sm text-gray-500">
                      <a href="/login" className="text-primary-600 hover:text-primary-500">
                        Login
                      </a> to join the chat
                    </p>
                  ) : (
                    <p className="text-sm text-gray-500">
                      Connecting to chat...
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Online Users Sidebar */}
            <div className="w-48 border-l border-gray-200 bg-gray-50">
              <div className="p-4 border-b border-gray-200">
                <div className="flex items-center space-x-2">
                  <Users className="h-4 w-4 text-gray-600" />
                  <h4 className="font-medium text-gray-900">Online Users</h4>
                </div>
              </div>
              
              <div className="p-2 space-y-2 max-h-80 overflow-y-auto">
                {onlineUsers.length === 0 ? (
                  <p className="text-sm text-gray-500 text-center py-4">
                    No users online
                  </p>
                ) : (
                  onlineUsers.map((onlineUser) => (
                    <div key={onlineUser.id} className="flex items-center space-x-2 p-2 rounded-lg hover:bg-gray-100">
                      {onlineUser.avatar ? (
                        <img
                          src={onlineUser.avatar}
                          alt={onlineUser.username}
                          className="w-6 h-6 rounded-full"
                        />
                      ) : (
                        <div className="w-6 h-6 bg-gradient-to-r from-primary-500 to-secondary-500 rounded-full flex items-center justify-center">
                          <span className="text-white text-xs font-medium">
                            {getInitials(onlineUser.username)}
                          </span>
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {onlineUser.username}
                        </p>
                        <div className="flex items-center space-x-1">
                          <div className="w-2 h-2 bg-green-400 rounded-full" />
                          <span className="text-xs text-gray-500">Online</span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ChatPanel;
