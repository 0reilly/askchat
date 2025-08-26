import React, { useState, useRef, useEffect, useCallback, memo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Image,
  Animated,
  Linking,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { useRoute, useNavigation } from '@react-navigation/native';
import { RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as Clipboard from 'expo-clipboard';
import * as Sharing from 'expo-sharing';
import { Ionicons } from '@expo/vector-icons';
import Markdown from 'react-native-markdown-display';
import { LinearGradient } from 'expo-linear-gradient';
import * as FileSystem from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';

import { useAuth } from '../context/AuthContext';
import { useChat } from '../context/ChatContext';
import { useTheme } from '../context/ThemeContext';
import { RootStackParamList } from '../../App';
import { Message, ToolType } from '../types';
import AnimatedStreamingText, { AnimatedTextChunk } from '../components/AnimatedStreamingText';
import PromotionalMessage from '../components/PromotionalMessage';
import { apiService, API_BASE_URL } from '../services/api';

type ChatScreenRouteProp = RouteProp<RootStackParamList, 'Chat'>;
type ChatScreenNavigationProp = StackNavigationProp<RootStackParamList, 'Chat'>;

interface ChatScreenProps {
  conversationId?: string;
  onToggleSidebar?: () => void;
  isEmbedded?: boolean;
}

const ChatScreen: React.FC<ChatScreenProps> = ({ 
  conversationId: propConversationId, 
  onToggleSidebar, 
  isEmbedded = false 
}) => {
  const route = useRoute<ChatScreenRouteProp>();
  const navigation = useNavigation<ChatScreenNavigationProp>();
  
  // Use prop conversationId if embedded, otherwise get from route (with safe fallback)
  const conversationId = isEmbedded ? propConversationId : (route.params?.conversationId || null);
  
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [attachedDocument, setAttachedDocument] = useState<string | null>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);

  const streamingAnimation = useRef(new Animated.Value(0)).current;
  
  const { user, isPremiumUser, userUsage, fetchUserUsage } = useAuth();

  const isAdminUser = () => {
    return user?.email && ['adamoreilly@gmail.com', 'admin@askchat.app', 'test@askchat.app'].includes(user.email);
  };

  const formatTimeUntilReset = (milliseconds: number): string => {
    if (milliseconds <= 0) return 'Resetting...';
    
    const hours = Math.floor(milliseconds / (60 * 60 * 1000));
    const minutes = Math.floor((milliseconds % (60 * 60 * 1000)) / (60 * 1000));
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    } else {
      return `${minutes}m`;
    }
  };
  const { 
    conversations, 
    selectedTool, 
    setSelectedTool, 
    sendMessage,
    activeToolCalls,
    hasStartedStreaming,
    selectConversation,
    createConversation
  } = useChat();
  const { isDark } = useTheme();
  const insets = useSafeAreaInsets();
  
  const flatListRef = useRef<FlatList>(null);
  const lastSelectedIdRef = useRef<string | null>(null);
  // Ensure the selected conversation in context matches route param
  useEffect(() => {
    if (!conversationId) return;
    if (lastSelectedIdRef.current !== conversationId) {
      lastSelectedIdRef.current = conversationId;
      selectConversation(conversationId);
    }
  }, [conversationId]);

  const currentConversation = conversations.find(c => c.id === conversationId);
  // Treat as streaming if a stream has started (normal content) OR any message is flagged reasoning streaming
  const isStreaming = hasStartedStreaming || !!currentConversation?.messages?.some(m => m.isReasoningStreaming);
  const scrollPulse = useRef(new Animated.Value(0)).current;
  const [openSourcesById, setOpenSourcesById] = useState<Record<string, boolean>>({});

  // Optimized scrolling logic - only scroll when new messages are added
  const messageCountRef = useRef(0);
  useEffect(() => {
    if (currentConversation?.messages) {
      const currentMessageCount = currentConversation.messages.length;
      if (currentMessageCount > messageCountRef.current && flatListRef.current) {
        messageCountRef.current = currentMessageCount;
        setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: true });
        }, 100);
      } else {
        messageCountRef.current = currentMessageCount;
      }
    }
  }, [currentConversation?.messages?.length]);

  // Scroll for streaming updates - less aggressive
  const lastStreamingStateRef = useRef(false);
  useEffect(() => {
    if (currentConversation && flatListRef.current) {
      const hasStreamingMessage = hasStartedStreaming || currentConversation.messages.some(msg => msg.isReasoningStreaming);
      
      // Only scroll when streaming state changes from false to true
      if (hasStreamingMessage && !lastStreamingStateRef.current) {
        flatListRef.current?.scrollToEnd({ animated: false });
      }
      
      lastStreamingStateRef.current = hasStreamingMessage;
    }
  }, [currentConversation?.messages]);

  // Auto-scroll as chunks grow while streaming (normal or reasoning)
  const lastStreamLenRef = useRef(0);
  useEffect(() => {
    if (!currentConversation) return;
    // Look at the latest assistant message
    const lastAssistant = [...(currentConversation.messages || [])].reverse().find(m => !m.isUser);
    const lengthNow = (lastAssistant?.text?.length || 0) + (lastAssistant?.reasoningContent?.length || 0);
    if (isStreaming && lengthNow > lastStreamLenRef.current && flatListRef.current && !showScrollButton) {
      // Defer slightly to allow layout to settle
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: false }), 10);
    }
    lastStreamLenRef.current = lengthNow;
  }, [currentConversation?.messages, isStreaming, showScrollButton]);

  // Reset growth tracker when switching conversations
  useEffect(() => {
    lastStreamLenRef.current = 0;
  }, [conversationId]);

  // Animate streaming indicator
  useEffect(() => {
    if (hasStartedStreaming) {
      const animation = Animated.loop(
        Animated.sequence([
          Animated.timing(streamingAnimation, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(streamingAnimation, {
            toValue: 0,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      );
      animation.start();
      return () => animation.stop();
    }
  }, [hasStartedStreaming, streamingAnimation]);

  // Pulse scroll-to-bottom when streaming
  useEffect(() => {
    if (isStreaming) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(scrollPulse, { toValue: 1, duration: 700, useNativeDriver: true }),
          Animated.timing(scrollPulse, { toValue: 0, duration: 700, useNativeDriver: true })
        ])
      );
      loop.start();
      return () => loop.stop();
    } else {
      scrollPulse.stopAnimation();
      scrollPulse.setValue(0);
    }
  }, [isStreaming, scrollPulse]);

  // Scroll to bottom when conversation changes - only once
  const previousConversationIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (conversationId && conversationId !== previousConversationIdRef.current && flatListRef.current) {
      previousConversationIdRef.current = conversationId;
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 200);
    }
  }, [conversationId]);

  // Note: Usage data is fetched by AuthContext and MainScreen, no need to duplicate here

  // Animated send button press
  const animateSendPress = () => {
    Animated.sequence([
      Animated.timing(sendButtonScale, {
        toValue: 0.9,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(sendButtonScale, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();
  };

  // Animated attachment button press
  const animateAttachmentPress = () => {
    Animated.parallel([
      Animated.sequence([
        Animated.timing(attachmentScale, {
          toValue: 0.9,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.timing(attachmentScale, {
          toValue: 1,
          duration: 150,
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(attachmentRotation, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      // Reset rotation after animation
      attachmentRotation.setValue(0);
    });
  };

  const handleSend = async () => {
    if (!input.trim() && !attachedImage && !attachedDocument) return;
    
    // Check if user is logged in
    if (!user) {
      Alert.alert('Login Required', 'Please log in to send messages.');
      return;
    }
    
    // Check if user is premium or admin - no longer blocking messages
    if (!isPremiumUser() && !isAdminUser()) {
      // Let all messages go through, promotional messages will be shown instead of AI response
    }

    // Animate button press and haptic feedback
    animateSendPress();
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    setIsLoading(true);
    try {
      await sendMessage(input, attachedImage || undefined, attachedDocument || undefined);
      setInput('');
      setAttachedImage(null);
      setAttachedDocument(null);
      
      // Usage will be updated automatically by the server
    } catch (error) {
      Alert.alert('Error', 'Failed to send message');
    } finally {
      setIsLoading(false);
    }
  };

  const handleImagePicker = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setAttachedImage(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const handleFileUpload = () => {
    animateAttachmentPress();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    
    Alert.alert(
      'Upload File',
      'Choose what you want to upload',
      [
        {
          text: 'Camera',
          onPress: handleCamera,
        },
        {
          text: 'Photo Library',
          onPress: handleImagePicker,
        },
        {
          text: 'Document',
          onPress: handleDocumentPicker,
        },
        {
          text: 'Cancel',
          style: 'cancel',
        },
      ],
      { cancelable: true }
    );
  };

  const handleCamera = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Camera permission is required to take photos');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setAttachedImage(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to take photo');
    }
  };

  const handleDocumentPicker = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/*', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets[0]) {
        setAttachedDocument(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to pick document');
    }
  };

  const handleCopyMessage = async (text: string) => {
    try {
      await Clipboard.setStringAsync(text);
      Alert.alert('Copied', 'Message copied to clipboard');
    } catch (error) {
      Alert.alert('Error', 'Failed to copy message');
    }
  };

  const MessageRow: React.FC<{ item: Message }> = memo(({ item }) => {
    const [sourcesOpen, setSourcesOpen] = useState(false);

    const isEmptyAssistantPlaceholder = !item.isUser 
      && !item.reasoningContent 
      && (!item.text || item.text.trim() === '') 
      && !item.imageUrl 
      && !item.attachedImageUri 
      && (!item.sources || item.sources.length === 0)
      && !item.isPromotional;
    if (isEmptyAssistantPlaceholder) return null;

    // Temporary test: Show promotional message for every AI message (remove this later)
    if (!item.isUser && !item.isPromotional && item.text && item.text.length > 0) {
      console.log('[ChatScreen] Rendering test promotional message after AI response');
      const testPromotionalMessage = {
        type: 'upgrade_prompt' as const,
        title: "🚀 Ready for Unlimited AI Conversations?",
        message: "I'm enjoying our chat! To keep the conversation flowing without limits, consider upgrading to Premium for unlimited messages and enhanced features.",
        ctaText: "Upgrade to Premium",
        ctaUrl: "/premium",
        features: [
          "♾️ Unlimited Conversations",
          "🚫 No Message Limits", 
          "⚡ Priority Processing",
          "🎯 Advanced AI Models",
          "📊 Conversation Analytics"
        ]
      };
      
      return (
        <>
          <AnimatedMessage>
            <View style={[
              styles.messageContainer,
              item.isUser ? styles.userMessage : styles.aiMessage,
              {
                backgroundColor: item.isUser 
                  ? (isDark ? 'rgba(59, 130, 246, 0.9)' : 'rgba(37, 99, 235, 0.9)')
                  : (isDark ? 'rgba(31, 41, 55, 0.8)' : 'rgba(255, 255, 255, 0.8)'),
                borderWidth: 1,
                borderColor: item.isUser 
                  ? (isDark ? 'rgba(59, 130, 246, 0.3)' : 'rgba(37, 99, 235, 0.3)')
                  : (isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'),
              }
            ]}>
              {/* Regular AI message content */}
              {(item.text || item.isReasoningStreaming || item.reasoningContent) && (
                <View style={styles.messageContent}>
                  <View style={styles.aiMessageContent}>
                    {item.reasoningContent && (
                      <View style={[styles.reasoningContainer, { backgroundColor: isDark ? 'rgba(75, 85, 99, 0.1)' : 'rgba(229, 231, 235, 0.1)' }]}>
                        <Text style={[styles.reasoningLabel, { color: isDark ? '#9ca3af' : '#6b7280' }]}>🤔 Reasoning</Text>
                        <Markdown
                          style={{
                            body: { color: isDark ? '#d1d5db' : '#4b5563', fontSize: 13 },
                            paragraph: { color: isDark ? '#d1d5db' : '#4b5563', fontSize: 13 },
                            code_block: { backgroundColor: isDark ? '#374151' : '#e5e7eb', padding: 6, borderRadius: 4, fontSize: 12 },
                            code_inline: { backgroundColor: isDark ? '#374151' : '#e5e7eb', padding: 2, borderRadius: 2, fontSize: 12 },
                          }}
                        >
                          {item.reasoningContent}
                        </Markdown>
                      </View>
                    )}
                    {item.text && (
                      <Markdown
                        style={{
                          body: { color: isDark ? '#fff' : '#000' },
                          heading1: { color: isDark ? '#fff' : '#000', fontSize: 20, fontWeight: 'bold' },
                          heading2: { color: isDark ? '#fff' : '#000', fontSize: 18, fontWeight: 'bold' },
                          heading3: { color: isDark ? '#fff' : '#000', fontSize: 16, fontWeight: 'bold' },
                          paragraph: { color: isDark ? '#fff' : '#000', fontSize: 14 },
                          code_block: { backgroundColor: isDark ? '#374151' : '#e5e7eb', padding: 8, borderRadius: 4 },
                          code_inline: { backgroundColor: isDark ? '#374151' : '#e5e7eb', padding: 4, borderRadius: 2 },
                        }}
                      >
                        {item.text}
                      </Markdown>
                    )}
                  </View>
                </View>
              )}
            </View>
          </AnimatedMessage>
          
          {/* Test promotional message */}
          <AnimatedMessage>
            <View style={[
              styles.messageContainer,
              styles.aiMessage,
              {
                backgroundColor: isDark ? 'rgba(31, 41, 55, 0.8)' : 'rgba(255, 255, 255, 0.8)',
                borderWidth: 1,
                borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)',
              }
            ]}>
              <PromotionalMessage 
                promotionalData={testPromotionalMessage}
                onUpgrade={() => {
                  // Navigate to premium page
                  navigation.navigate('Premium');
                }}
              />
            </View>
          </AnimatedMessage>
        </>
      );
    }

    // Handle promotional messages
    if (item.isPromotional && item.promotionalData) {
      console.log('[ChatScreen] Rendering promotional message:', item.promotionalData);
      return (
        <AnimatedMessage>
          <View style={[
            styles.messageContainer,
            styles.aiMessage,
            {
              backgroundColor: isDark ? 'rgba(31, 41, 55, 0.8)' : 'rgba(255, 255, 255, 0.8)',
              borderWidth: 1,
              borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)',
            }
          ]}>
            <PromotionalMessage 
              promotionalData={item.promotionalData}
              onUpgrade={() => {
                // Navigate to premium page
                navigation.navigate('Premium');
              }}
            />
          </View>
        </AnimatedMessage>
      );
    }

    return (
      <AnimatedMessage>
        <View style={[
          styles.messageContainer,
          item.isUser ? styles.userMessage : styles.aiMessage,
          {
            backgroundColor: item.isUser 
              ? (isDark ? 'rgba(59, 130, 246, 0.9)' : 'rgba(37, 99, 235, 0.9)')
              : (isDark ? 'rgba(31, 41, 55, 0.8)' : 'rgba(255, 255, 255, 0.8)'),
            borderWidth: 1,
            borderColor: item.isUser 
              ? (isDark ? 'rgba(59, 130, 246, 0.3)' : 'rgba(37, 99, 235, 0.3)')
              : (isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'),
          }
        ]}>
          {item.attachedImageUri && (
            <Image source={{ uri: item.attachedImageUri }} style={styles.attachedImage} resizeMode="cover" />
          )}
          {item.imageUrl && (<GeneratedImage imageUrl={item.imageUrl} isDark={isDark} />)}
          {item.attachedDocumentName && (
            <View style={styles.documentContainer}>
              <Ionicons name="document-outline" size={20} color="#666" />
              <Text style={styles.documentName}>{item.attachedDocumentName}</Text>
            </View>
          )}

          {(item.text || item.isReasoningStreaming || item.reasoningContent) && (
            <View style={styles.messageContent}>
              {item.isUser ? (
                <Text style={[styles.messageText, { color: '#fff' }]}>{item.text}</Text>
              ) : (
                <View style={styles.aiMessageContent}>
                  {item.reasoningContent && (
                    <View style={[styles.reasoningContainer, { backgroundColor: isDark ? 'rgba(75, 85, 99, 0.1)' : 'rgba(229, 231, 235, 0.1)' }]}>
                      <Text style={[styles.reasoningLabel, { color: isDark ? '#9ca3af' : '#6b7280' }]}>🤔 Reasoning</Text>
                      <Markdown
                        style={{
                          body: { color: isDark ? '#d1d5db' : '#4b5563', fontSize: 13 },
                          paragraph: { color: isDark ? '#d1d5db' : '#4b5563', fontSize: 13 },
                          code_block: { backgroundColor: isDark ? '#374151' : '#e5e7eb', padding: 6, borderRadius: 4, fontSize: 12 },
                          code_inline: { backgroundColor: isDark ? '#374151' : '#e5e7eb', padding: 2, borderRadius: 2, fontSize: 12 },
                        }}
                      >
                        {item.reasoningContent}
                      </Markdown>
                      {item.isReasoningStreaming && (
                        <Animated.View style={[styles.streamingIndicator, { opacity: streamingAnimation }]}>
                          <Text style={[styles.streamingText, { color: isDark ? '#9ca3af' : '#6b7280' }]}>●</Text>
                        </Animated.View>
                      )}
                    </View>
                  )}
                  {item.text && (
                    item.isReasoningStreaming ? (
                      <AnimatedStreamingText
                        text={item.text}
                        isStreaming={item.isReasoningStreaming}
                        chunkDelay={15}
                        style={{ color: isDark ? '#fff' : '#000', fontSize: 15, lineHeight: 22 }}
                      />
                    ) : (
                      <Markdown
                        style={{
                          body: { color: isDark ? '#fff' : '#000' },
                          heading1: { color: isDark ? '#fff' : '#000', fontSize: 20, fontWeight: 'bold' },
                          heading2: { color: isDark ? '#fff' : '#000', fontSize: 18, fontWeight: 'bold' },
                          heading3: { color: isDark ? '#fff' : '#000', fontSize: 16, fontWeight: 'bold' },
                          paragraph: { color: isDark ? '#fff' : '#000', fontSize: 14 },
                          code_block: { backgroundColor: isDark ? '#374151' : '#e5e7eb', padding: 8, borderRadius: 4 },
                          code_inline: { backgroundColor: isDark ? '#374151' : '#e5e7eb', padding: 4, borderRadius: 2 },
                        }}
                      >
                        {item.text}
                      </Markdown>
                    )
                  )}
                  {item.isReasoningStreaming && !item.reasoningContent && !item.text && (
                    <Animated.View style={[styles.streamingIndicator, { opacity: streamingAnimation }]}>
                      <Text style={[styles.streamingText, { color: isDark ? '#9ca3af' : '#6b7280' }]}>●</Text>
                    </Animated.View>
                  )}
                </View>
              )}
            </View>
          )}

          {!item.isUser && item.sources && item.sources.length > 0 && (
            <View style={{ marginTop: 8 }}>
              <TouchableOpacity onPress={() => setSourcesOpen(prev => !prev)} activeOpacity={0.7}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: isDark ? '#a5b4fc' : '#6366f1' }}>
                  🔍 Sources ({item.sources.length}) {sourcesOpen ? '▲' : '▼'}
                </Text>
              </TouchableOpacity>
              {sourcesOpen && (
                <View style={[styles.sourcesContainer, { backgroundColor: isDark ? 'rgba(99,102,241,0.08)' : 'rgba(99,102,241,0.08)', borderColor: isDark ? 'rgba(99,102,241,0.25)' : 'rgba(99,102,241,0.25)', marginTop: 6 }]}>
                  {item.sources
                    .filter((url) => typeof url === 'string' && (url.startsWith('http://') || url.startsWith('https://')))
                    .map((url, index) => {
                      let domain = url;
                      try {
                        const u = new URL(url);
                        domain = `${u.hostname.replace('www.', '')}${u.pathname.length > 1 ? u.pathname : ''}`;
                      } catch {}
                      return (
                        <TouchableOpacity key={index} onPress={() => Linking.openURL(url)} activeOpacity={0.7}>
                          <Text style={[styles.sourceLink, { color: isDark ? '#93c5fd' : '#2563eb' }]} numberOfLines={1}>
                            [{index + 1}] {domain}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                </View>
              )}
            </View>
          )}

          {!item.isUser && (
            <View style={styles.actionRow}>
              {item.imageUrl ? (
                <TouchableOpacity
                  style={styles.copyButton}
                  onPress={async () => {
                    try {
                      const res = await fetch(item.imageUrl as string);
                      const blob = await res.blob();
                      const reader = new FileReader();
                      reader.onloadend = async () => {
                        const base64 = reader.result as string;
                        await Clipboard.setImageAsync(base64);
                        Alert.alert('Copied', 'Image copied to clipboard');
                      };
                      reader.readAsDataURL(blob);
                    } catch {
                      Alert.alert('Error', 'Failed to copy image');
                    }
                  }}
                >
                  <Ionicons name="copy-outline" size={16} color="#666" />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity style={styles.copyButton} onPress={() => handleCopyMessage(item.text)}>
                  <Ionicons name="copy-outline" size={16} color="#666" />
                </TouchableOpacity>
              )}
              {item.imageUrl && (
                <TouchableOpacity
                  style={styles.copyButton}
                  onPress={async () => {
                    try {
                      const { status } = await MediaLibrary.requestPermissionsAsync();
                      if (status !== 'granted') {
                        Alert.alert('Permission required', 'Please allow photo library access to save images.');
                        return;
                      }
                      const downloadRes = await FileSystem.downloadAsync(item.imageUrl as string, FileSystem.documentDirectory + `askchat_${Date.now()}.jpg`);
                      await MediaLibrary.saveToLibraryAsync(downloadRes.uri);
                      Alert.alert('Saved', 'Image saved to Photos');
                    } catch (e) {
                      Alert.alert('Error', 'Failed to save image');
                    }
                  }}
                  accessibilityLabel="Download image"
                >
                  <Ionicons name="download-outline" size={16} color="#666" />
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      </AnimatedMessage>
    );
  });

  const renderMessage = useCallback(({ item }: { item: Message }) => {
    return <MessageRow item={item} />;
  }, []);

  // Loading Animation Component - Match web app style
  const LoadingAnimation = () => {
    const [bounceAnim1] = useState(new Animated.Value(0));
    const [bounceAnim2] = useState(new Animated.Value(0));
    const [bounceAnim3] = useState(new Animated.Value(0));
    
    useEffect(() => {
      const createBounceAnimation = (anim: Animated.Value, delay: number) => {
        Animated.loop(
          Animated.sequence([
            Animated.delay(delay),
            Animated.timing(anim, {
              toValue: 1,
              duration: 800,
              useNativeDriver: true,
            }),
            Animated.timing(anim, {
              toValue: 0,
              duration: 800,
              useNativeDriver: true,
            }),
          ])
        ).start();
      };

      createBounceAnimation(bounceAnim1, 0);
      createBounceAnimation(bounceAnim2, 267);
      createBounceAnimation(bounceAnim3, 533);
      
      return () => {
        bounceAnim1.stopAnimation();
        bounceAnim2.stopAnimation();
        bounceAnim3.stopAnimation();
      };
    }, []);

    return (
      <View style={[
        styles.messageContainer,
        styles.aiMessage,
        {
          backgroundColor: isDark ? 'rgba(31, 41, 55, 0.8)' : 'rgba(255, 255, 255, 0.9)',
          borderWidth: 1,
          borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)',
        }
      ]}>
        <View style={styles.messageContent}>
          <View style={[styles.typingIndicator, { gap: 6 }]}>
            <Animated.View 
              style={[
                styles.typingDot, 
                { 
                  backgroundColor: isDark ? '#60a5fa' : '#3b82f6',
                  transform: [{
                    translateY: bounceAnim1.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, -3],
                    })
                  }]
                }
              ]} 
            />
            <Animated.View 
              style={[
                styles.typingDot, 
                { 
                  backgroundColor: isDark ? '#60a5fa' : '#3b82f6',
                  transform: [{
                    translateY: bounceAnim2.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, -3],
                    })
                  }]
                }
              ]} 
            />
            <Animated.View 
              style={[
                styles.typingDot, 
                { 
                  backgroundColor: isDark ? '#60a5fa' : '#3b82f6',
                  transform: [{
                    translateY: bounceAnim3.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, -3],
                    })
                  }]
                }
              ]} 
            />
          </View>
        </View>
      </View>
    );
  };

  // Animation values for tool buttons
  const toolAnimations = useRef({
    normal: new Animated.Value(0),
    thinking: new Animated.Value(0),
    image: new Animated.Value(0),
    web_search: new Animated.Value(0),
  }).current;

  // Send button animation
  const sendButtonScale = useRef(new Animated.Value(1)).current;

  // Attachment button animation
  const attachmentScale = useRef(new Animated.Value(1)).current;
  const attachmentRotation = useRef(new Animated.Value(0)).current;

  // Image component with error handling
  const GeneratedImage: React.FC<{ imageUrl: string; isDark: boolean }> = ({ imageUrl, isDark }) => {
    const [imageError, setImageError] = useState(false);
    const [imageLoading, setImageLoading] = useState(true);
    const [retryCount, setRetryCount] = useState(0);

    const handleImageError = (error: any) => {
      console.error('Image load error:', error.nativeEvent);
      if (retryCount < 2) {
        // Retry with a slight delay
        setTimeout(() => {
          setRetryCount(prev => prev + 1);
          setImageLoading(true);
        }, 1000);
      } else {
        setImageError(true);
        setImageLoading(false);
      }
    };

    if (imageError) {
      return (
        <View style={[styles.attachedImage, { justifyContent: 'center', alignItems: 'center', backgroundColor: isDark ? '#374151' : '#f3f4f6' }]}>
          <Ionicons name="image-outline" size={32} color={isDark ? '#9ca3af' : '#6b7280'} />
          <Text style={[styles.documentName, { marginTop: 8, textAlign: 'center' }]}>
            Image failed to load
          </Text>
          <TouchableOpacity 
            style={{ marginTop: 8, padding: 8, backgroundColor: isDark ? '#4b5563' : '#e5e7eb', borderRadius: 6 }}
            onPress={() => {
              setImageError(false);
              setRetryCount(0);
              setImageLoading(true);
            }}
          >
            <Text style={{ color: isDark ? '#fff' : '#000', fontSize: 12 }}>Retry</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <View style={{ borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)' }}>
        <Image
          source={{ uri: `${API_BASE_URL}/api/image/proxy?url=${encodeURIComponent(imageUrl)}` }}
          style={styles.attachedImage}
          resizeMode="cover"
          onError={handleImageError}
          onLoad={() => {
            console.log('Image loaded successfully:', imageUrl);
            setImageLoading(false);
          }}
          key={`${imageUrl}-${retryCount}`} // Force re-render on retry
        />
        {imageLoading && (
          <View style={[StyleSheet.absoluteFill, { justifyContent: 'center', alignItems: 'center', backgroundColor: 'transparent' }]}/>
        )}
      </View>
    );
  };

  // Message animation component
  const AnimatedMessage: React.FC<{ children: React.ReactNode; delay?: number }> = ({ children, delay = 0 }) => {
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(20)).current;

    useEffect(() => {
      const timer = setTimeout(() => {
        Animated.parallel([
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 400,
            useNativeDriver: true,
          }),
          Animated.timing(slideAnim, {
            toValue: 0,
            duration: 400,
            useNativeDriver: true,
          }),
        ]).start();
      }, delay);

      return () => clearTimeout(timer);
    }, []);

    return (
      <Animated.View
        style={{
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        }}
      >
        {children}
      </Animated.View>
    );
  };

  // Animate tool selection
  useEffect(() => {
    Object.keys(toolAnimations).forEach(tool => {
      const isSelected = selectedTool === tool;
      Animated.spring(toolAnimations[tool as ToolType], {
        toValue: isSelected ? 1 : 0,
        useNativeDriver: true,
        tension: 300,
        friction: 20,
      }).start();
    });
  }, [selectedTool]);

  const renderToolButton = (tool: ToolType, icon: string, label: string) => {
    const getToolColors = (toolType: ToolType) => {
      switch (toolType) {
        case 'normal':
          return {
            selected: isDark ? 'rgba(59, 130, 246, 0.9)' : 'rgba(37, 99, 235, 0.9)',
            text: isDark ? '#60a5fa' : '#2563eb'
          };
        case 'thinking':
          return {
            selected: isDark ? 'rgba(147, 51, 234, 0.9)' : 'rgba(147, 51, 234, 0.9)',
            text: isDark ? '#a855f7' : '#9333ea'
          };
        case 'image':
          return {
            selected: isDark ? 'rgba(34, 197, 94, 0.9)' : 'rgba(34, 197, 94, 0.9)',
            text: isDark ? '#4ade80' : '#22c55e'
          };
        case 'web_search':
          return {
            selected: isDark ? 'rgba(249, 115, 22, 0.9)' : 'rgba(249, 115, 22, 0.9)',
            text: isDark ? '#fb923c' : '#f97316'
          };
        default:
          return {
            selected: isDark ? 'rgba(59, 130, 246, 0.9)' : 'rgba(37, 99, 235, 0.9)',
            text: isDark ? '#60a5fa' : '#2563eb'
          };
      }
    };

    const colors = getToolColors(tool);
    const isSelected = selectedTool === tool;
    const animValue = toolAnimations[tool];

    // Animated scale and shadow
    const scale = animValue.interpolate({
      inputRange: [0, 1],
      outputRange: [1, 1.05],
    });

    const shadowOpacity = animValue.interpolate({
      inputRange: [0, 1],
      outputRange: [0, 0.18],
    });

    return (
      <Animated.View style={{ transform: [{ scale }] }}>
        <TouchableOpacity
          style={[
            styles.toolButton,
            {
              backgroundColor: isSelected ? colors.selected : (isDark ? 'rgba(255,255,255,0.06)' : 'rgba(17,24,39,0.04)'),
              borderWidth: isSelected ? 0 : 1,
              borderColor: isSelected ? 'transparent' : (isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)'),
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 3 },
              shadowRadius: 8,
              elevation: isSelected ? 5 : 0,
            }
          ]}
          onPress={async () => { 
            await Haptics.selectionAsync(); 
            setSelectedTool(tool); 
          }}
        >
          <Animated.View style={{ opacity: shadowOpacity, position: 'absolute', inset: 0, backgroundColor: 'transparent', shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowRadius: 8 }} />
          <Ionicons
            name={icon as any}
            size={16}
            color={isSelected ? '#fff' : (isDark ? '#9ca3af' : '#6b7280')}
          />
          <Text style={[
            styles.toolButtonText,
            {
              color: isSelected ? '#fff' : (isDark ? '#9ca3af' : '#6b7280'),
            }
          ]}>
            {label}
          </Text>
        </TouchableOpacity>
      </Animated.View>
    );
  };

  return (
    <SafeAreaView edges={['left','right','bottom']} style={[styles.container, { backgroundColor: isDark ? '#111827' : '#ffffff' }]}>
      {/* Background gradient */}
      {/* Solid background to match web app */}
      {/* Header - iOS glass effect */}
      <BlurView intensity={40} tint={isDark ? 'dark' : 'light'} style={[styles.header, { paddingTop: insets.top + 8, borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)', borderBottomWidth: 1 }]}>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={async () => { 
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); 
            
            // ALWAYS prefer sidebar toggle if available, regardless of other conditions
            if (typeof onToggleSidebar === 'function') {
              onToggleSidebar();
            } else if (!isEmbedded) {
              navigation.goBack();
            }
          }}
        >
          <Ionicons name="menu-outline" size={24} color={isDark ? '#fff' : '#000'} />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          {!isPremiumUser() && !isAdminUser() && (
            <TouchableOpacity
              style={[styles.getPlusButton, { backgroundColor: isDark ? '#3b82f6' : '#2563eb' }]}
              onPress={() => navigation.navigate('Premium')}
            >
              <Text style={styles.getPlusText}>Get Plus</Text>
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={async () => {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            try {
              const newConv = await createConversation();
              // Don't navigate - just select the conversation and let the MainScreen handle it
              selectConversation(newConv.id);
            } catch (e) {
              Alert.alert('Error', 'Failed to start a new chat');
            }
          }}
        >
          <Ionicons name="add-outline" size={24} color={isDark ? '#fff' : '#000'} />
        </TouchableOpacity>
      </BlurView>

      {/* Admin Mode Indicator - Match web app */}
      {user && ['adamoreilly@gmail.com', 'admin@askchat.app', 'test@askchat.app'].includes(user.email) && (
        <View style={[styles.adminBanner, { backgroundColor: isDark ? '#1e40af' : '#3b82f6' }]}>
          <Text style={styles.adminText}>👑 Admin Mode Active</Text>
        </View>
      )}

      {/* Messages List */}
      <FlatList
        ref={flatListRef}
        data={currentConversation?.messages || []}
        renderItem={renderMessage}
        keyExtractor={(item) => item.id}
        style={styles.messagesList}
        contentContainerStyle={styles.messagesContent}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => {
          // Auto-scroll when streaming and user hasn't scrolled up
          if (flatListRef.current && isStreaming && !showScrollButton) {
            setTimeout(() => flatListRef.current?.scrollToEnd({ animated: false }), 10);
          }
        }}
        maintainVisibleContentPosition={{
          minIndexForVisible: 0,
          autoscrollToTopThreshold: 10,
        }}
        onScroll={(event) => {
          const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
          const isScrolledToBottom = contentOffset.y + layoutMeasurement.height >= contentSize.height - 20;
          setShowScrollButton(!isScrolledToBottom);
        }}
        scrollEventThrottle={16}
        ListFooterComponent={() => (
          <View style={{ paddingHorizontal: 12, paddingTop: 4, paddingBottom: 8 }}>
            {((isLoading && !hasStartedStreaming) || (currentConversation?.messages?.some(m => !m.isUser && m.isReasoningStreaming && (!m.text || m.text.trim()==='') && !m.reasoningContent) ?? false)) && (
              <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                <LoadingAnimation />
                {!hasStartedStreaming && activeToolCalls.length > 0 && (
                  <View style={[styles.toolCallInline, { backgroundColor: isDark ? 'rgba(31,41,55,0.9)' : 'rgba(255,255,255,0.9)', borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)' }]}>
                    {activeToolCalls.map((tool, index) => (
                      <View key={index} style={styles.toolCallItem}>
                        <Ionicons name={tool.name === 'web_search' ? 'search' : tool.name === 'generate_image' ? 'image' : 'flash'} size={16} color={isDark ? '#60a5fa' : '#2563eb'} />
                        <Text style={[styles.toolCallText, { color: isDark ? '#d1d5db' : '#4b5563' }]}>
                          {tool.name === 'web_search' ? 'Searching web...' : tool.name === 'generate_image' ? 'Generating image...' : `${tool.name}...`}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
                {!hasStartedStreaming && isLoading && ((selectedTool === 'thinking') || (selectedTool === 'image' && !(activeToolCalls.some(t => t.name === 'generate_image')))) && (
                  <View style={[styles.toolCallInline, { backgroundColor: isDark ? 'rgba(31,41,55,0.9)' : 'rgba(255,255,255,0.9)', borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)' }]}>
                    {selectedTool === 'thinking' && (
                      <View style={styles.toolCallItem}>
                        <Ionicons name={'bulb-outline'} size={16} color={isDark ? '#60a5fa' : '#2563eb'} />
                        <Text style={[styles.toolCallText, { color: isDark ? '#d1d5db' : '#4b5563' }]}>Thinking...</Text>
                      </View>
                    )}
                    {selectedTool === 'image' && !(activeToolCalls.some(t => t.name === 'generate_image')) && (
                      <View style={styles.toolCallItem}>
                        <Ionicons name={'image-outline'} size={16} color={isDark ? '#60a5fa' : '#2563eb'} />
                        <Text style={[styles.toolCallText, { color: isDark ? '#d1d5db' : '#4b5563' }]}>Generating image...</Text>
                      </View>
                    )}
                  </View>
                )}
              </View>
            )}
          </View>
        )}
      />

      {/* Tool call overlay removed; inline indicator is shown near loading bubble */}

      {showScrollButton && (
        <Animated.View style={{
          transform: [{ scale: scrollPulse.interpolate({ inputRange: [0,1], outputRange: [1, 1.06] }) }]
        }}>
          <TouchableOpacity
            style={[
              styles.scrollToBottomButton,
              {
                backgroundColor: isStreaming ? '#2563eb' : (isDark ? '#1f2937' : '#111827'),
                borderWidth: 1,
                borderColor: isStreaming ? 'rgba(37,99,235,0.35)' : 'rgba(255,255,255,0.15)',
              }
            ]}
            onPress={() => {
              flatListRef.current?.scrollToEnd({ animated: true });
            }}
            accessibilityLabel="Scroll to bottom"
          >
            <Ionicons name="arrow-down" size={18} color="#fff" />
          </TouchableOpacity>
        </Animated.View>
      )}

      {/* Input Area - Match web app layout */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.inputContainer}
      >
        {/* Attachments Preview */}
        {(attachedImage || attachedDocument) && (
          <View style={styles.attachmentsContainer}>
            {attachedImage && (
              <View style={styles.attachmentItem}>
                <Image source={{ uri: attachedImage }} style={styles.attachmentPreview} />
                <TouchableOpacity
                  style={styles.removeAttachment}
                  onPress={() => setAttachedImage(null)}
                >
                  <Ionicons name="close-circle" size={20} color="#ef4444" />
                </TouchableOpacity>
              </View>
            )}
            {attachedDocument && (
              <View style={styles.attachmentItem}>
                <Ionicons name="document-outline" size={24} color="#666" />
                <Text style={styles.attachmentText}>Document</Text>
                <TouchableOpacity
                  style={styles.removeAttachment}
                  onPress={() => setAttachedDocument(null)}
                >
                  <Ionicons name="close-circle" size={20} color="#ef4444" />
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {/* Input Form - Match web app styling */}
        <View style={[
          styles.inputForm,
          {
            backgroundColor: isDark ? 'rgba(31,41,55,0.65)' : 'rgba(255,255,255,0.9)',
            borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
            borderWidth: 1,
            borderRadius: 20,
            shadowColor: '#000',
            shadowOpacity: 0.12,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 6 },
          }
        ]}>
          {/* File Upload Button */}
          <Animated.View 
            style={{ 
              transform: [
                { scale: attachmentScale },
                { 
                  rotate: attachmentRotation.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', '45deg'],
                  })
                }
              ] 
            }}
          >
            <TouchableOpacity
              style={styles.uploadButton}
              onPress={handleFileUpload}
              disabled={isLoading || !user}
            >
              <Ionicons
                name="add-outline"
                size={20}
                color={isDark ? '#9ca3af' : '#6b7280'}
              />
            </TouchableOpacity>
          </Animated.View>

          {/* Text Input */}
          <TextInput
            style={[
              styles.textInput,
              {
                color: isDark ? '#fff' : '#000',
                backgroundColor: 'transparent',
              }
            ]}
            numberOfLines={input.trim().length === 0 ? 1 : undefined}
            placeholder={
              user 
                ? "Ask anything..."
                : "Sign in to start chatting..."
            }
            placeholderTextColor={isDark ? '#9ca3af' : '#6b7280'}
            value={input}
            onChangeText={setInput}
            multiline
            maxLength={4000}
            editable={Boolean(
              !isLoading && !!user
            )}
          />

          {/* Send/Stop Button */}
          {isLoading ? (
            <TouchableOpacity
              style={[styles.stopButton, { shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 10, shadowOffset: { width: 0, height: 6 } }]}
              onPress={() => {
                // Abort in-flight streaming request and reset local UI state
                apiService.cancelStreaming();
                setIsLoading(false);
              }}
            >
              <Ionicons name="stop" size={20} color="#fff" />
            </TouchableOpacity>
          ) : (
            <Animated.View style={{ transform: [{ scale: sendButtonScale }] }}>
              <TouchableOpacity
                style={[
                  styles.sendButton,
                  {
                    backgroundColor: isDark ? '#2563eb' : '#111827',
                    opacity: (!input.trim() && !attachedImage && !attachedDocument) || isLoading || !user ? 0.5 : 1,
                    shadowColor: '#000',
                    shadowOpacity: 0.2,
                    shadowRadius: 10,
                    shadowOffset: { width: 0, height: 6 },
                  }
                ]}
                onPress={handleSend}
                disabled={(!input.trim() && !attachedImage && !attachedDocument) || isLoading || !user}
              >
                <Ionicons
                  name="send"
                  size={20}
                  color="#fff"
                />
              </TouchableOpacity>
            </Animated.View>
          )}
        </View>

        {/* Tool Selection Toggles - Match web app exactly */}
        {user && (
          <View style={styles.toolSelectionContainer}>
        <View style={[styles.toolSelectionRow, { paddingBottom: insets.bottom > 0 ? insets.bottom * 0.4 : 8 }]}>
              {/* Tool Buttons */}
              <View style={styles.toolButtonsRow}>
                {renderToolButton('normal', 'chatbubble-outline', 'Chat')}
                {renderToolButton('thinking', 'bulb-outline', 'Think')}
                {renderToolButton('image', 'image-outline', 'Image')}
                {renderToolButton('web_search', 'search-outline', 'Search')}
              </View>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
      
      {/* Promotional messages are now handled inline in the chat */}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  headerButton: {
    padding: 8,
    borderRadius: 8,
  },
  headerTitleContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  headerUsageText: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  getPlusButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  getPlusText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  adminBanner: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  adminText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
  usageText: {
    fontSize: 12,
    fontWeight: '500',
  },
  messagesList: {
    flex: 1,
  },
  messagesContent: {
    padding: 16,
  },
  messageContainer: {
    marginBottom: 12,
    padding: 12,
    borderRadius: 16,
    maxWidth: '85%',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  userMessage: {
    alignSelf: 'flex-end',
  },
  aiMessage: {
    alignSelf: 'flex-start',
  },
  messageContent: {
    // Remove flex: 1 to prevent layout issues
  },
  messageText: {
    fontSize: 14,
    lineHeight: 20,
  },
  attachedImage: {
    width: 200,
    height: 150,
    borderRadius: 8,
    marginBottom: 8,
  },
  documentContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    backgroundColor: 'rgba(0,0,0,0.1)',
    borderRadius: 8,
    marginBottom: 8,
  },
  documentName: {
    marginLeft: 8,
    fontSize: 14,
    color: '#666',
  },
  copyButton: {
    alignSelf: 'flex-end',
    padding: 4,
    marginTop: 4,
  },
  actionRow: {
    flexDirection: 'row',
    alignSelf: 'flex-end',
    gap: 8,
    marginTop: 4,
  },
  toolBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: -2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  toolButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
    gap: 4,
  },
  toolButtonText: {
    fontSize: 12,
    fontWeight: '500',
  },
  inputContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  attachmentsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 8,
    gap: 8,
  },
  attachmentItem: {
    position: 'relative',
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#f3f4f6',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  attachmentPreview: {
    width: 60,
    height: 60,
    borderRadius: 8,
  },
  attachmentText: {
    fontSize: 12,
    color: '#666',
    marginLeft: 8,
  },
  removeAttachment: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#fff',
    borderRadius: 10,
  },
  inputForm: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    gap: 8,
  },
  uploadButton: {
    padding: 8,
  },
  textInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 8,
    paddingHorizontal: 12,
    maxHeight: 100,
  },
  sendButton: {
    padding: 8,
    borderRadius: 8,
  },
  stopButton: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#ef4444',
  },
  toolSelectionContainer: {
    marginTop: 12,
  },
  toolSelectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  usageCounter: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  upgradeText: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  toolButtonsRow: {
    flexDirection: 'row',
    gap: 4,
  },
  typingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  typingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    opacity: 0.6,
  },
  aiMessageContent: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 8,
  },
  streamingIndicator: {
    paddingHorizontal: 4,
  },
  streamingText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  reasoningContainer: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.2)',
    width: '100%',
  },
  reasoningLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  toolCallContainer: {
    position: 'absolute',
    top: 20,
    left: 20,
    right: 20,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.2)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  toolCallInline: {
    marginLeft: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toolCallItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toolCallText: {
    fontSize: 14,
    fontWeight: '500',
  },
  toolCallSpinner: {
    marginLeft: 'auto',
  },
  toolCallSpinnerText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  sourcesContainer: {
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.2)',
  },
  sourcesLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  sourceText: {
    fontSize: 12,
    marginBottom: 2,
  },
  sourceLink: {
    fontSize: 12,
    marginBottom: 4,
    textDecorationLine: 'underline',
  },
  scrollToBottomButton: {
    position: 'absolute',
    right: 16,
    bottom: 90,
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 6,
  },
});

export default ChatScreen; 