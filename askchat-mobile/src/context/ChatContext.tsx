import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Conversation, Message, ToolType, ToolCall } from '../types';
import { apiService } from '../services/api';
import { useAuth } from './AuthContext';

interface ChatContextType {
  conversations: Conversation[];
  currentConversationId: string | null;
  isLoading: boolean;
  activeToolCalls: ToolCall[];
  selectedTool: ToolType;
  showPaywall: boolean;
  setShowPaywall: (show: boolean) => void;
  createConversation: () => Promise<Conversation>;
  selectConversation: (id: string) => void;
  deleteConversation: (id: string) => Promise<void>;
  sendMessage: (message: string, imageUri?: string, documentUri?: string) => Promise<void>;
  setSelectedTool: (tool: ToolType) => void;
  loadConversations: () => Promise<void>;
  hasStartedStreaming: boolean;
  setHasStartedStreaming: (started: boolean) => void;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

export const useChat = () => {
  const context = useContext(ChatContext);
  if (context === undefined) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return context;
};

interface ChatProviderProps {
  children: ReactNode;
}

export const ChatProvider: React.FC<ChatProviderProps> = ({ children }) => {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [activeToolCalls, setActiveToolCalls] = useState<ToolCall[]>([]);
  const [selectedTool, setSelectedTool] = useState<ToolType>('normal');
  const [showPaywall, setShowPaywall] = useState(false);
  const [hasStartedStreaming, setHasStartedStreaming] = useState(false);
  const { fetchUserUsage, isPremiumUser, hasRunOutOfMessages } = useAuth();

  useEffect(() => {
    // Only load conversations if user is authenticated
    const checkAndLoadConversations = async () => {
      try {
        const token = await AsyncStorage.getItem('authToken');
        if (token) {
          loadConversations();
        }
      } catch (error) {
        console.error('Error checking auth token:', error);
      }
    };
    
    checkAndLoadConversations();
  }, []);

  const loadConversations = useCallback(async () => {
    try {
      setIsLoading(true);
      const loadedConversations = await apiService.getConversations();
      setConversations(loadedConversations);
      
      // Select the first conversation if none is selected
      if (loadedConversations.length > 0 && !currentConversationId) {
        setCurrentConversationId(loadedConversations[0].id);
      }
    } catch (error) {
      console.error('Error loading conversations:', error);
    } finally {
      setIsLoading(false);
    }
  }, [currentConversationId]);

  const createConversation = async (): Promise<Conversation> => {
    console.log('[ChatContext] createConversation called');
    setIsLoading(true);
    try {
      const newConversation = await apiService.createConversation();
      console.log('[ChatContext] New conversation from API:', newConversation.id);
      setConversations(prev => [newConversation, ...prev]);
      setCurrentConversationId(newConversation.id);
      console.log('[ChatContext] Set current conversation ID to:', newConversation.id);
      // Reset any transient streaming/tool state for the fresh conversation
      setActiveToolCalls([]);
      setHasStartedStreaming(false);
      return newConversation;
    } catch (error) {
      console.error('Error creating conversation:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const selectConversation = useCallback((id: string) => {
    console.log('[ChatContext] selectConversation called with ID:', id);
    setCurrentConversationId(id);
  }, []);

  const deleteConversation = async (id: string) => {
    try {
      await apiService.deleteConversation(id);
      setConversations(prev => prev.filter(conv => conv.id !== id));
      
      // If we deleted the current conversation, select another one
      if (currentConversationId === id) {
        const remainingConversations = conversations.filter(conv => conv.id !== id);
        if (remainingConversations.length > 0) {
          setCurrentConversationId(remainingConversations[0].id);
        } else {
          setCurrentConversationId(null);
        }
      }
    } catch (error) {
      console.error('Error deleting conversation:', error);
    }
  };

  const sendMessage = async (message: string, imageUri?: string, documentUri?: string) => {
    // Check if user is logged in
    if (!isPremiumUser()) {
      // Check if user has run out of messages
      if (hasRunOutOfMessages()) {
        setShowPaywall(true);
        return;
      }
      
      // Also check with the server to ensure consistency
      try {
        await fetchUserUsage();
        if (hasRunOutOfMessages()) {
          setShowPaywall(true);
          return;
        }
      } catch (error) {
        console.error('Error checking usage:', error);
        // If we can't check usage, allow the message to proceed
      }
    }
    
    if (!currentConversationId) {
      await createConversation();
      return;
    }

    // Add AI message placeholder with a unique ID outside try block for error handling
    const aiMessageId = `ai_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    try {
      // Ensure any prior stream is canceled to avoid duplicate requests
      apiService.cancelStreaming();
      // Add user message to conversation
      const userMessage: Message = {
        id: Date.now().toString(),
        text: message,
        isUser: true,
        timestamp: new Date(),
        attachedImageUri: imageUri || null,
        attachedDocumentName: documentUri ? 'Document' : null,
      };

      setConversations(prev => prev.map(conv => 
        conv.id === currentConversationId 
          ? { ...conv, messages: [...conv.messages, userMessage] }
          : conv
      ));

      // Add AI message placeholder
      const aiMessage: Message = {
        id: aiMessageId,
        text: '',
        isUser: false,
        timestamp: new Date(),
        isReasoningStreaming: true,
        imageUrl: null,
      };

      setConversations(prev => prev.map(conv => 
        conv.id === currentConversationId 
          ? { ...conv, messages: [...conv.messages, aiMessage] }
          : conv
      ));

      // Send message to API and handle streaming directly
      // Compute previous AI image URL from history for image edits
      let previousImageUrl: string | null = null;
      if (selectedTool === 'image') {
        const conv = conversations.find(c => c.id === currentConversationId);
        if (conv && conv.messages?.length) {
          for (let i = conv.messages.length - 1; i >= 0; i--) {
            const m = conv.messages[i];
            if (!m.isUser && m.imageUrl) { previousImageUrl = m.imageUrl; break; }
          }
        }
      }

      const response = await apiService.sendMessageWithStreaming(
        currentConversationId,
        message,
        selectedTool,
        imageUri,
        documentUri,
        previousImageUrl,
        aiMessageId,
        setConversations,
        (toolName: string, status: 'starting' | 'running' | 'completed' | 'error') => {
          // Handle tool call updates
          setActiveToolCalls(prev => {
            const existing = prev.find(tool => tool.name === toolName);
            if (existing) {
              return prev.map(tool => 
                tool.name === toolName 
                  ? { ...tool, status: status === 'starting' ? 'running' : status, progress: status === 'running' || status === 'starting' ? 50 : status === 'completed' ? 100 : 0 }
                  : tool
              );
            } else {
              return [...prev, { name: toolName, status: status === 'starting' ? 'running' : status, progress: 0 }];
            }
          });
        },
        (reasoning: string, isStreaming: boolean) => {
          // Handle reasoning updates
          setHasStartedStreaming(true);
        },
        () => {
          // Stream has begun: hide loading bubble + tool indicators
          setHasStartedStreaming(true);
          setActiveToolCalls([]);
        }
      );

      // Refresh usage after sending message (for free users)
      if (!isPremiumUser()) {
        // Wait longer for the server to record the usage, then refresh
        setTimeout(() => {
          fetchUserUsage();
        }, 2500);
      }

      // Final update to mark streaming as complete
      console.log('[ChatContext] Final response:', { 
        message: response.message?.substring(0, 50), 
        imageUrl: response.imageUrl, 
        sources: response.sources 
      });
      
      setConversations(prev => prev.map(conv => 
        conv.id === currentConversationId 
          ? {
              ...conv,
              messages: conv.messages.map(msg => 
                msg.id === aiMessageId 
                  ? {
                      ...msg,
                      text: response.message || msg.text || '',
                      imageUrl: response.imageUrl !== undefined ? response.imageUrl : (msg.imageUrl ?? null),
                      sources: response.sources !== undefined ? response.sources : (msg.sources ?? null),
                      isReasoningStreaming: false,
                    }
                  : msg
              )
            }
          : conv
      ));
      
      // Clear tool calls and streaming state
      setActiveToolCalls([]);
      setHasStartedStreaming(false);

    } catch (error: any) {
      console.error('Error sending message:', error);
      
      // Check if this is a usage limit error
      if (error.message && error.message.includes('status: 429')) {
        setShowPaywall(true);
      }
      
      // Remove the AI message placeholder if there was an error
      setConversations(prev => prev.map(conv => 
        conv.id === currentConversationId 
          ? { ...conv, messages: conv.messages.filter(msg => msg.id !== aiMessageId) }
          : conv
      ));
    }
  };

  const value: ChatContextType = useMemo(() => ({
    conversations,
    currentConversationId,
    isLoading,
    activeToolCalls,
    selectedTool,
    showPaywall,
    setShowPaywall,
    createConversation,
    selectConversation,
    deleteConversation,
    sendMessage,
    setSelectedTool,
    loadConversations,
    hasStartedStreaming,
    setHasStartedStreaming,
  }), [
    conversations,
    currentConversationId,
    isLoading,
    activeToolCalls,
    selectedTool,
    showPaywall,
    selectConversation,
    loadConversations,
    hasStartedStreaming,
  ]);

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}; 