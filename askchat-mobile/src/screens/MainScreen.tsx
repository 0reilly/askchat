import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Dimensions,
  Animated,
  PanResponder,
  Modal,
  TextInput,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '../context/AuthContext';
import { useChat } from '../context/ChatContext';
import { useTheme } from '../context/ThemeContext';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../../App';
import { Ionicons } from '@expo/vector-icons';
import ChatScreen from './ChatScreen';
import OnboardingModal from '../components/OnboardingModal';

const { width: screenWidth } = Dimensions.get('window');
const SIDEBAR_WIDTH = 280;

type MainScreenNavigationProp = StackNavigationProp<RootStackParamList, 'Main'>;

const MainScreen: React.FC = () => {
  const { user, logout, isPremiumUser, userUsage, fetchUserUsage } = useAuth();
  const { 
    conversations, 
    isLoading, 
    createConversation, 
    deleteConversation, 
    loadConversations,
    currentConversationId,
    selectConversation 
  } = useChat();
  const { isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<MainScreenNavigationProp>();
  
  const [showSidebar, setShowSidebar] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const sidebarAnimation = useRef(new Animated.Value(-SIDEBAR_WIDTH)).current;
  const isAnimating = useRef(false);

  // Swipe gesture for sidebar
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        // Only respond to horizontal swipes from the left edge
        return gestureState.dx > 20 && gestureState.dy < 50 && !showSidebar;
      },
      onPanResponderGrant: () => {
        // Optional: Add haptic feedback here
      },
      onPanResponderMove: (evt, gestureState) => {
        if (gestureState.dx > 0 && !showSidebar) {
          // Limit the drag to the sidebar width
          const newValue = Math.min(gestureState.dx - SIDEBAR_WIDTH, 0);
          sidebarAnimation.setValue(newValue);
        }
      },
      onPanResponderRelease: (evt, gestureState) => {
        if (gestureState.dx > SIDEBAR_WIDTH / 2 && !showSidebar) {
          // Swipe was far enough, open sidebar
          setShowSidebar(true);
          Animated.spring(sidebarAnimation, {
            toValue: 0,
            useNativeDriver: false,
            tension: 100,
            friction: 8,
          }).start(() => {
            isAnimating.current = false;
          });
        } else {
          // Swipe wasn't far enough, close sidebar
          Animated.spring(sidebarAnimation, {
            toValue: -SIDEBAR_WIDTH,
            useNativeDriver: false,
            tension: 100,
            friction: 8,
          }).start(() => {
            isAnimating.current = false;
          });
        }
      },
    })
  ).current;

  useEffect(() => {
    // Only load conversations if user is authenticated
    if (user) {
      loadConversations();
    }
  }, [user]);

  // Fetch usage data when screen loads
  useEffect(() => {
    if (user && !isPremiumUser()) {
      fetchUserUsage();
    }
  }, [user, fetchUserUsage]);

  // Auto-select first conversation or create one if none exist
  useEffect(() => {
    console.log('[MainScreen] Auto-selection effect:', { 
      conversationsLength: conversations.length, 
      currentConversationId, 
      isLoading, 
      hasUser: !!user 
    });
    
    if (conversations.length > 0 && !currentConversationId) {
      console.log('[MainScreen] Auto-selecting first conversation:', conversations[0].id);
      selectConversation(conversations[0].id);
    } else if (conversations.length === 0 && !isLoading && user) {
      console.log('[MainScreen] Creating default conversation');
      // Create a default conversation
      handleNewChat();
    }
  }, [conversations, currentConversationId, isLoading, user, selectConversation]);

  // Show onboarding when user reaches message limit
  useEffect(() => {
    if (user && !isPremiumUser() && userUsage?.isLimitReached) {
      setShowOnboarding(true);
    }
  }, [user, userUsage?.isLimitReached]);

  const toggleSidebar = useCallback(() => {
    if (isAnimating.current) return; // Prevent multiple animations
    
    const toValue = showSidebar ? -SIDEBAR_WIDTH : 0;
    isAnimating.current = true;
    
    // When opening, update state immediately for better UX
    if (!showSidebar) {
      setShowSidebar(true);
    }
    
    // Start animation
    Animated.spring(sidebarAnimation, {
      toValue,
      useNativeDriver: false,
      tension: 100,
      friction: 8,
    }).start(() => {
      // When closing, update state after animation completes
      if (showSidebar) {
        setShowSidebar(false);
      }
      isAnimating.current = false;
    });
  }, [showSidebar, sidebarAnimation]);

  const closeSidebar = useCallback(() => {
    if (showSidebar && !isAnimating.current) {
      isAnimating.current = true;
      Animated.spring(sidebarAnimation, {
        toValue: -SIDEBAR_WIDTH,
        useNativeDriver: false,
        tension: 100,
        friction: 8,
      }).start(() => {
        setShowSidebar(false);
        setSearchQuery(''); // Clear search when sidebar closes
        isAnimating.current = false;
      });
    }
  }, [showSidebar, sidebarAnimation]);

  const handleNewChat = async () => {
    console.log('[MainScreen] handleNewChat called');
    
    // Check if user has reached their message limit
    if (!isPremiumUser() && userUsage?.isLimitReached) {
      setShowOnboarding(true);
      return;
    }
    
    try {
      // Create new conversation - the ChatContext will handle setting it as current
      const newConversation = await createConversation();
      console.log('[MainScreen] New conversation created:', newConversation.id);
      // Close sidebar after creation - no need to call selectConversation again
      closeSidebar();
    } catch (error) {
      console.error('[MainScreen] Error creating conversation:', error);
      Alert.alert('Error', 'Failed to create new conversation');
    }
  };

  const handleSelectConversation = (conversationId: string) => {
    selectConversation(conversationId);
    closeSidebar();
  };

  const handleDeleteConversation = (conversationId: string) => {
    Alert.alert(
      'Delete Conversation',
      'Are you sure you want to delete this conversation?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteConversation(conversationId);
            // If deleting current conversation, select another or create new
            if (conversationId === currentConversationId) {
              const remainingConversations = conversations.filter(c => c.id !== conversationId);
              if (remainingConversations.length > 0) {
                selectConversation(remainingConversations[0].id);
              } else {
                handleNewChat();
              }
            }
          },
        },
      ]
    );
  };

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Logout', 
          style: 'destructive', 
          onPress: async () => { 
            await logout(); 
            navigation.reset({ index: 0, routes: [{ name: 'Login' }] }); 
          } 
        },
      ]
    );
  };

  // Filter conversations based on search query
  const filteredConversations = conversations.filter(conversation => {
    if (!searchQuery.trim()) return true;
    
    const query = searchQuery.toLowerCase();
    const title = conversation.title?.toLowerCase() || '';
    const preview = conversation.messages.length > 0 
      ? conversation.messages[conversation.messages.length - 1].text?.toLowerCase() || ''
      : '';
    
    return title.includes(query) || preview.includes(query);
  });

  const renderConversation = ({ item }: { item: any }) => (
    <TouchableOpacity
      style={[
        styles.conversationItem,
        {
          backgroundColor: currentConversationId === item.id 
            ? (isDark ? '#374151' : '#e5e7eb')
            : (isDark ? '#1f2937' : '#f8fafc'),
          borderColor: isDark ? '#374151' : '#e2e8f0',
        }
      ]}
      onPress={() => handleSelectConversation(item.id)}
    >
      <View style={styles.conversationContent}>
        <Text
          style={[
            styles.conversationTitle,
            { color: isDark ? '#fff' : '#000' }
          ]}
          numberOfLines={1}
        >
          {item.title || 'New Conversation'}
        </Text>
        <Text
          style={[
            styles.conversationPreview,
            { color: isDark ? '#9ca3af' : '#6b7280' }
          ]}
          numberOfLines={2}
        >
          {item.messages.length > 0
            ? item.messages[item.messages.length - 1].text
            : 'No messages yet'}
        </Text>
      </View>
      
      <TouchableOpacity
        style={styles.deleteButton}
        onPress={() => handleDeleteConversation(item.id)}
      >
        <Ionicons
          name="trash-outline"
          size={18}
          color={isDark ? '#ef4444' : '#dc2626'}
        />
      </TouchableOpacity>
    </TouchableOpacity>
  );

  const renderSidebar = () => (
    <Animated.View
      style={[
        styles.sidebar,
        {
          backgroundColor: isDark ? '#111827' : '#ffffff',
          transform: [{ translateX: sidebarAnimation }],
        }
      ]}
    >
      <SafeAreaView style={styles.sidebarContent}>
        {/* Sidebar Header */}
        <View style={styles.sidebarHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={[styles.sidebarTitle, { color: isDark ? '#fff' : '#000' }]}>
              AskChat
            </Text>
            {isPremiumUser() && (
              <Ionicons
                name="ribbon"
                size={16}
                color={isDark ? '#fbbf24' : '#f59e0b'}
              />
            )}
          </View>
          <TouchableOpacity onPress={closeSidebar}>
            <Ionicons
              name="close"
              size={24}
              color={isDark ? '#fff' : '#000'}
            />
          </TouchableOpacity>
        </View>

        {/* Usage Info for non-premium users */}
        {!isPremiumUser() && userUsage && (
          <View style={[styles.usageContainer, { backgroundColor: isDark ? '#1f2937' : '#f1f5f9' }]}>
            <Text style={[styles.usageText, { color: isDark ? '#9ca3af' : '#6b7280' }]}>
              {Math.max(0, userUsage.messagesUsed || 0)}/{Math.max(10, userUsage.messagesLimit || 10)} messages used (12h)
            </Text>
          </View>
        )}

        {/* Search Bar */}
        <View style={[styles.searchContainer, { backgroundColor: isDark ? '#1f2937' : '#f1f5f9' }]}>
          <View style={[styles.searchInputContainer, { backgroundColor: isDark ? '#374151' : '#ffffff', borderColor: isDark ? '#4b5563' : '#d1d5db' }]}>
            <Ionicons
              name="search"
              size={16}
              color={isDark ? '#9ca3af' : '#6b7280'}
              style={styles.searchIcon}
            />
            <TextInput
              style={[styles.searchInput, { color: isDark ? '#f3f4f6' : '#1f2937' }]}
              placeholder="Search conversations..."
              placeholderTextColor={isDark ? '#9ca3af' : '#6b7280'}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearchQuery('')}
                style={styles.clearButton}
              >
                <Ionicons
                  name="close-circle"
                  size={16}
                  color={isDark ? '#9ca3af' : '#6b7280'}
                />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* New Chat Button */}
        <TouchableOpacity
          style={[styles.newChatButton, { backgroundColor: isDark ? '#3b82f6' : '#2563eb' }]}
          onPress={handleNewChat}
        >
          <Ionicons name="add" size={20} color="#fff" />
          <Text style={styles.newChatText}>New Chat</Text>
        </TouchableOpacity>

        {/* Conversations List */}
        {filteredConversations.length === 0 && searchQuery.trim() !== '' ? (
          <View style={styles.noResultsContainer}>
            <Ionicons
              name="search-outline"
              size={32}
              color={isDark ? '#6b7280' : '#9ca3af'}
            />
            <Text style={[styles.noResultsText, { color: isDark ? '#6b7280' : '#9ca3af' }]}>
              No conversations found
            </Text>
            <Text style={[styles.noResultsSubtext, { color: isDark ? '#9ca3af' : '#6b7280' }]}>
              Try a different search term
            </Text>
          </View>
        ) : (
          <FlatList
            data={filteredConversations}
            renderItem={renderConversation}
            keyExtractor={(item) => item.id}
            style={styles.conversationsList}
            contentContainerStyle={styles.conversationsContent}
            showsVerticalScrollIndicator={false}
          />
        )}

        {/* Sidebar Footer */}
        <View style={styles.sidebarFooter}>
          <TouchableOpacity
            style={styles.footerButton}
            onPress={() => navigation.navigate('Settings')}
          >
            <Ionicons
              name="settings-outline"
              size={20}
              color={isDark ? '#fff' : '#000'}
            />
            <Text style={[styles.footerButtonText, { color: isDark ? '#fff' : '#000' }]}>
              Settings
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={styles.footerButton}
            onPress={handleLogout}
          >
            <Ionicons
              name="log-out-outline"
              size={20}
              color={isDark ? '#fff' : '#000'}
            />
            <Text style={[styles.footerButtonText, { color: isDark ? '#fff' : '#000' }]}>
              Logout
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Animated.View>
  );

  return (
    <View style={[styles.container, { backgroundColor: isDark ? '#0f172a' : '#ffffff' }]}>
      {/* Main Chat Area */}
      <View style={styles.chatContainer} {...panResponder.panHandlers}>
        {currentConversationId ? (
          <View style={{ flex: 1 }}>
            <ChatScreen 
              conversationId={currentConversationId}
              onToggleSidebar={toggleSidebar}
              isEmbedded={true}
            />
          </View>
        ) : isLoading ? (
          <View style={styles.loadingContainer}>
            <Text style={[styles.loadingText, { color: isDark ? '#fff' : '#000' }]}>
              Loading conversations...
            </Text>
          </View>
        ) : (
          <View style={styles.loadingContainer}>
            <Text style={[styles.loadingText, { color: isDark ? '#fff' : '#000' }]}>
              No conversations yet
            </Text>
            <TouchableOpacity
              style={[styles.newChatButton, { backgroundColor: isDark ? '#3b82f6' : '#2563eb', marginTop: 16 }]}
              onPress={handleNewChat}
            >
              <Ionicons name="add" size={20} color="#fff" />
              <Text style={styles.newChatText}>Start Your First Chat</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Sidebar */}
      {renderSidebar()}

      {/* Sidebar Overlay */}
      <Animated.View
        style={[
          styles.overlay,
          {
            opacity: sidebarAnimation.interpolate({
              inputRange: [-SIDEBAR_WIDTH, 0],
              outputRange: [0, 0.5],
              extrapolate: 'clamp',
            }),
            pointerEvents: showSidebar ? 'auto' : 'none',
          }
        ]}
      >
        <TouchableOpacity
          style={{ flex: 1 }}
          onPress={closeSidebar}
          activeOpacity={1}
        />
      </Animated.View>

      {/* Onboarding Modal */}
      <OnboardingModal
        isVisible={showOnboarding}
        onClose={() => setShowOnboarding(false)}
        onSkip={() => setShowOnboarding(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  chatContainer: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    fontWeight: '500',
  },
  sidebar: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: SIDEBAR_WIDTH,
    height: '100%',
    zIndex: 1000,
    shadowColor: '#000',
    shadowOffset: {
      width: 2,
      height: 0,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  sidebarContent: {
    flex: 1,
    paddingHorizontal: 16,
  },
  sidebarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    marginBottom: 16,
  },
  sidebarTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  usageContainer: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  usageText: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
  searchContainer: {
    marginBottom: 16,
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 4,
  },
  clearButton: {
    padding: 4,
    marginLeft: 8,
  },
  noResultsContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  noResultsText: {
    fontSize: 16,
    fontWeight: '500',
    marginTop: 12,
    marginBottom: 4,
  },
  noResultsSubtext: {
    fontSize: 14,
    textAlign: 'center',
  },
  newChatButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  newChatText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
    marginLeft: 6,
    textAlign: 'center',
  },
  conversationsList: {
    flex: 1,
  },
  conversationsContent: {
    paddingBottom: 16,
  },
  conversationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    marginBottom: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  conversationContent: {
    flex: 1,
    marginRight: 8,
  },
  conversationTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  conversationPreview: {
    fontSize: 12,
    lineHeight: 16,
  },
  deleteButton: {
    padding: 4,
  },
  sidebarFooter: {
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    paddingTop: 16,
    gap: 8,
  },
  footerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
  },
  footerButtonText: {
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 8,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    zIndex: 999,
  },
});

export default MainScreen;