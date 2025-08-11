import AsyncStorage from '@react-native-async-storage/async-storage';
import { User, Message, Conversation, AiResponse, ToolType } from '../types';
import * as FileSystem from 'expo-file-system';

import Constants from 'expo-constants';

// Production API URL - update this to your actual production server
const API_BASE_URL = __DEV__ 
  ? 'http://192.168.1.44:3001' // Local network IP for physical device testing
  : 'https://api.askchat.app'; // Production API URL

console.log('API_BASE_URL:', API_BASE_URL, 'appOwnership:', Constants.appOwnership);

class ApiService {
  private lastStreamXhr: XMLHttpRequest | null = null;
  private async getAuthToken(): Promise<string | null> {
    try {
      return await AsyncStorage.getItem('authToken');
    } catch (error) {
      console.error('Error getting auth token:', error);
      return null;
    }
  }

  cancelStreaming() {
    if (this.lastStreamXhr) {
      try {
        this.lastStreamXhr.abort();
      } catch (e) {
        console.warn('[API] Error aborting stream:', e);
      } finally {
        this.lastStreamXhr = null;
      }
    }
  }

  private async makeRequest(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<any> {
    const token = await this.getAuthToken();
    const url = `${API_BASE_URL}${endpoint}`;

    console.log(`[API] Making request to: ${url}`);
    console.log(`[API] Method: ${options.method || 'GET'}`);
    console.log(`[API] Has token: ${!!token}`);

    const config: RequestInit = {
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
      },
      ...options,
    };

    try {
      const response = await fetch(url, config);
      
      console.log(`[API] Response status: ${response.status}`);
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('API request failed:', error);
      throw error;
    }
  }

  // Authentication
  async login(email: string, password: string): Promise<{ user: User; token: string }> {
    return this.makeRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  async register(email: string, password: string): Promise<{ user: User; token: string }> {
    return this.makeRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  async logout(): Promise<void> {
    // Call logout if available, but ignore 404s and any network errors
    const token = await this.getAuthToken();
    const url = `${API_BASE_URL}/api/auth/logout`;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (!res.ok && res.status !== 404) {
        // Only throw for non-404 failures
        throw new Error(`HTTP error! status: ${res.status}`);
      }
    } catch (e) {
      // Swallow errors for logout so UX isn't blocked by missing endpoint
      console.warn('[API] Logout request ignored (endpoint may be missing).');
    }
  }

  async getCurrentUser(): Promise<User> {
    return this.makeRequest('/api/auth/me');
  }

  async getUserUsage(): Promise<{
    messagesUsed: number;
    messagesLimit: number;
    periodStart: Date;
    periodEnd: Date;
    isLimitReached: boolean;
    timeUntilReset: number;
  }> {
    const response = await this.makeRequest('/api/auth/usage');
    return response.usageInfo || response;
  }

  // Conversations
  async getConversations(): Promise<Conversation[]> {
    const response = await this.makeRequest('/api/chat/history');
    return response.conversations || [];
  }

  async createConversation(): Promise<Conversation> {
    return this.makeRequest('/api/chat/conversations', {
      method: 'POST',
    });
  }

  async deleteConversation(conversationId: string): Promise<void> {
    return this.makeRequest(`/api/chat/${conversationId}`, {
      method: 'DELETE',
    });
  }

  // Chat
  async sendMessage(
    conversationId: string,
    message: string,
    toolType: ToolType = 'normal',
    imageFile?: string,
    documentFile?: string,
    onChunk?: (chunk: string) => void
  ): Promise<AiResponse> {
    const token = await this.getAuthToken();
    
    // Prepare the request body in the format expected by the server
    const requestBody: any = {
      messages: [
        {
          role: 'user',
          content: message
        }
      ],
      conversationId: conversationId,
      selectedTool: toolType
    };
    
    // Add image if provided
    if (imageFile) {
      requestBody.base64ImageDataUri = imageFile;
    }
    
    // Add document if provided
    if (documentFile) {
      requestBody.documentContent = documentFile;
      requestBody.documentName = 'document.txt';
    }

    console.log(`[API] Sending message to conversation: ${conversationId}`);
    console.log(`[API] Message: ${message.substring(0, 50)}...`);
    console.log(`[API] Tool type: ${toolType}`);
    
    const response = await fetch(`${API_BASE_URL}/api/chat/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(requestBody),
    });

    console.log(`[API] Send message response status: ${response.status}`);

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[API] Send message error: ${errorText}`);
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    // Handle streaming response for React Native
    if (onChunk) {
      console.log(`[API] Starting streaming response handling`);
      
      // For React Native, we need to read the response as text and parse it manually
      const responseText = await response.text();
      console.log(`[API] Full response text: ${responseText.substring(0, 200)}...`);
      
      let fullText = '';
      const lines = responseText.split('\n');
      
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6);
          if (data === '[DONE]') {
            console.log(`[API] Stream complete`);
            break;
          }
          
          try {
            const parsed = JSON.parse(data);
            if (parsed.content) {
              fullText += parsed.content;
              onChunk(parsed.content);
              console.log(`[API] Streaming chunk: ${parsed.content}`);
            }
          } catch (e) {
            console.log(`[API] Skipping invalid JSON: ${data}`);
          }
        }
      }
      
      console.log(`[API] Stream finished, total text: ${fullText.substring(0, 50)}...`);
      return {
        message: fullText,
        imageUrl: undefined,
        sources: undefined
      };
    }

    // If no streaming callback, try to read as text first
    const responseText = await response.text();
    console.log(`[API] Response text: ${responseText.substring(0, 100)}...`);
    
    // Check if this is a streaming response
    if (responseText.includes('data: ')) {
      console.log(`[API] Detected streaming response, parsing manually`);
      let fullText = '';
      const lines = responseText.split('\n');
      
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6);
          if (data === '[DONE]') break;
          
          try {
            const parsed = JSON.parse(data);
            if (parsed.content) {
              fullText += parsed.content;
            }
          } catch (e) {
            // Skip invalid JSON
          }
        }
      }
      
      return {
        message: fullText,
        imageUrl: undefined,
        sources: undefined
      };
    }
    
    // Try to parse as regular JSON
    try {
      return JSON.parse(responseText);
    } catch (e) {
      console.error(`[API] Failed to parse response as JSON: ${e}`);
      throw new Error(`Invalid response format: ${responseText.substring(0, 50)}...`);
    }
  }

  // New method that handles streaming like the web app
  async sendMessageWithStreaming(
    conversationId: string,
    message: string,
    toolType: ToolType = 'normal',
    imageFile: string | undefined,
    documentFile: string | undefined,
    previousImageUrl: string | null | undefined,
    aiMessageId: string,
    setConversations: React.Dispatch<React.SetStateAction<any[]>>,
    onToolCall?: (toolName: string, status: 'starting' | 'running' | 'completed' | 'error') => void,
    onReasoningUpdate?: (reasoning: string, isStreaming: boolean) => void,
    onStreamStart?: () => void
  ): Promise<AiResponse> {
    const token = await this.getAuthToken();
    
    // Prepare the request body in the format expected by the server
    const requestBody: any = {
      messages: [
        {
          role: 'user',
          content: message
        }
      ],
      conversationId: conversationId,
      selectedTool: toolType
    };
    
    // Add image if provided (convert local file URIs to base64 Data URI)
    if (imageFile) {
      if (imageFile.startsWith('file://')) {
        try {
          const base64 = await FileSystem.readAsStringAsync(imageFile, { encoding: FileSystem.EncodingType.Base64 });
          const lower = imageFile.toLowerCase();
          const mime = lower.endsWith('.png') ? 'image/png' : lower.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
          requestBody.base64ImageDataUri = `data:${mime};base64,${base64}`;
        } catch (e) {
          console.warn('[API] Failed to read image file as base64, sending URI as-is');
          requestBody.base64ImageDataUri = imageFile;
        }
      } else {
        requestBody.base64ImageDataUri = imageFile;
      }
    }
    
    // Add document if provided
    if (documentFile) {
      requestBody.documentContent = documentFile;
      requestBody.documentName = 'document.txt';
    }
    if (previousImageUrl) {
      requestBody.previousImageUrl = previousImageUrl;
    }

    console.log(`[API] Sending message to conversation: ${conversationId}`);
    console.log(`[API] Message: ${message.substring(0, 50)}...`);
    console.log(`[API] Tool type: ${toolType}`);
    
    // Handle streaming response in real-time (single request via XHR)
    let fullText = '';
    let fullReasoning = '';
    let buffer = '';
    let hasStartedStreaming = false;
    let finalImageUrl: string | undefined = undefined;
    let finalSources: string[] | undefined = undefined;
    
    // For React Native, implement real-time streaming using XMLHttpRequest
    console.log('[API] Using XMLHttpRequest for real-time streaming in React Native');
    
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      this.lastStreamXhr = xhr;
      let buffer = '';
      
      xhr.open('POST', `${API_BASE_URL}/api/chat/stream`);
      xhr.setRequestHeader('Content-Type', 'application/json');
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      
      xhr.onreadystatechange = () => {
        if (xhr.readyState === XMLHttpRequest.LOADING || xhr.readyState === XMLHttpRequest.DONE) {
          const newData = xhr.responseText.substring(buffer.length);
          buffer = xhr.responseText;
          
          if (newData) {
            // Process new data chunks
            const lines = newData.split('\n');
            
            for (const line of lines) {
              if (line.startsWith('data: ')) {
                const data = line.slice(6);
                if (data === '[DONE]') {
                  console.log(`[API] Stream complete`);
                  resolve({
                    message: fullText,
                    imageUrl: finalImageUrl,
                    sources: finalSources
                  });
                  return;
                }
                
                try {
                  const parsed = JSON.parse(data);
                  
                  // Handle reasoning content streaming (for thinking mode)
                  if (parsed.reasoning) {
                    console.log(`[API] Received reasoning chunk:`, parsed.reasoning);
                    if (parsed.reasoning.content) {
                      fullReasoning += parsed.reasoning.content;

                      // First chunk → signal stream start (hide loading/tool indicator)
                      if (!hasStartedStreaming) {
                        hasStartedStreaming = true;
                        onStreamStart && onStreamStart();
                      }
                      
                      // Update conversation state with reasoning
                      setConversations(prev => {
                        const updated = prev.map(conv => 
                          conv.id === conversationId 
                            ? {
                                ...conv,
                                messages: conv.messages.map((msg: any) => 
                                  msg.id === aiMessageId 
                                    ? {
                                        ...msg,
                                        reasoningContent: fullReasoning,
                                        isReasoningStreaming: parsed.reasoning.status === 'streaming',
                                      }
                                    : msg
                                )
                              }
                            : conv
                        );
                        return updated;
                      });
                      
                      // Call reasoning update callback
                      if (onReasoningUpdate) {
                        onReasoningUpdate(fullReasoning, parsed.reasoning.status === 'streaming');
                      }
                      
                      // Mark that streaming has started
                      if (!hasStartedStreaming) {
                        hasStartedStreaming = true;
                      }
                    }
                  }
                  
                  // Handle tool call notifications
                  if (parsed.toolCall) {
                    console.log(`[API] Tool call:`, parsed.toolCall);
                    if (onToolCall) {
                      onToolCall(parsed.toolCall.name, parsed.toolCall.status);
                    }
                  }
                  
                  // Handle search status updates
                  if (parsed.searchStatus) {
                    console.log(`[API] Search status:`, parsed.searchStatus);
                    if (onToolCall) {
                      onToolCall('web_search', parsed.searchStatus === 'searching' ? 'running' : 'completed');
                    }
                  }
                  
                  // Handle regular content streaming
                  if (parsed.content) {
                    fullText += parsed.content;
                    
                    // Update conversation state immediately
                    setConversations(prev => {
                      const updated = prev.map(conv => 
                        conv.id === conversationId 
                          ? {
                              ...conv,
                              messages: conv.messages.map((msg: any) => 
                                msg.id === aiMessageId 
                                  ? {
                                      ...msg,
                                      text: (msg.text || '') + parsed.content,
                                      isReasoningStreaming: false, // Regular content, not reasoning
                                    }
                                  : msg
                              )
                            }
                          : conv
                      );
                      return updated;
                    });
                    
                    // Mark that streaming has started
                    if (!hasStartedStreaming) {
                      hasStartedStreaming = true;
                      onStreamStart && onStreamStart();
                    }
                    
                    console.log(`[API] Streaming chunk: ${parsed.content}`);
                  }
                  
                  // Handle image generation
                  if (parsed.imageUrl) {
                    console.log(`[API] Image generated:`, parsed.imageUrl);
                    finalImageUrl = parsed.imageUrl;
                    setConversations(prev => {
                      const updated = prev.map(conv => 
                        conv.id === conversationId 
                          ? {
                              ...conv,
                              messages: conv.messages.map((msg: any) => 
                                msg.id === aiMessageId 
                                  ? {
                                      ...msg,
                                      imageUrl: parsed.imageUrl,
                                      imagePrompt: parsed.imagePrompt || null,
                                    }
                                  : msg
                              )
                            }
                          : conv
                      );
                      return updated;
                    });
                  }
                  
                  // Handle sources from web search
                  if (parsed.sources && Array.isArray(parsed.sources)) {
                    console.log(`[API] Sources received:`, parsed.sources);
                    finalSources = parsed.sources;
                    setConversations(prev => {
                      const updated = prev.map(conv => 
                        conv.id === conversationId 
                          ? {
                              ...conv,
                              messages: conv.messages.map((msg: any) => 
                                msg.id === aiMessageId 
                                  ? {
                                      ...msg,
                                      sources: parsed.sources,
                                    }
                                  : msg
                              )
                            }
                          : conv
                      );
                      return updated;
                    });
                  }
                  
                } catch (e) {
                  console.log(`[API] Skipping invalid JSON: ${data}`);
                }
              }
            }
          }
        }
      };

      xhr.onabort = () => {
        console.warn('[API] Streaming request aborted by user');
        // Resolve with partial content accumulated so far
        setConversations(prev => {
          const updated = prev.map(conv => 
            conv.id === conversationId 
              ? {
                  ...conv,
                  messages: conv.messages.map((msg: any) => 
                    msg.id === aiMessageId 
                      ? {
                          ...msg,
                          text: fullText || msg.text || '',
                          reasoningContent: fullReasoning || msg.reasoningContent || undefined,
                          isReasoningStreaming: false,
                        }
                      : msg
                  )
                }
              : conv
          );
          return updated;
        });
        this.lastStreamXhr = null;
        resolve({ message: fullText, imageUrl: finalImageUrl, sources: finalSources });
      };
      
      xhr.onerror = function() {
        console.error('[API] XMLHttpRequest error:', xhr.statusText);
        reject(new Error(`XMLHttpRequest error: ${xhr.statusText}`));
      };
      
      xhr.onload = function() {
        if (xhr.status !== 200) {
          console.error('[API] XMLHttpRequest failed:', xhr.status, xhr.statusText);
          reject(new Error(`HTTP error! status: ${xhr.status}`));
          return;
        }
        
        // Final resolve if not already resolved
        resolve({
          message: fullText,
          imageUrl: finalImageUrl,
          sources: finalSources
        });
      };
      
      xhr.send(JSON.stringify(requestBody));
    });
  }

  // Billing - Web-based (for web app)
  async createCheckoutSession(): Promise<{ sessionId: string; url: string }> {
    return this.makeRequest('/api/billing/create-checkout-session', {
      method: 'POST',
    });
  }

  async createPortalSession(): Promise<{ url: string }> {
    return this.makeRequest('/api/billing/create-portal-session', {
      method: 'POST',
    });
  }

  // Billing - Mobile App Store (RevenueCat)
  async verifyMobilePurchase(purchaseData: {
    platform: 'ios' | 'android';
    productId: string;
    transactionId: string;
    receipt: string;
    purchaseToken?: string; // For Android
  }): Promise<{ success: boolean; user: User }> {
    return this.makeRequest('/api/billing/verify-mobile-purchase', {
      method: 'POST',
      body: JSON.stringify(purchaseData),
    });
  }

  async syncMobileSubscription(userId: string, customerInfo: any): Promise<{ success: boolean; user: User }> {
    return this.makeRequest('/api/billing/sync-mobile-subscription', {
      method: 'POST',
      body: JSON.stringify({ userId, customerInfo }),
    });
  }

  // File upload
  async uploadFile(fileUri: string, fileName: string): Promise<{ url: string }> {
    const formData = new FormData();
    formData.append('file', {
      uri: fileUri,
      type: 'application/octet-stream',
      name: fileName,
    } as any);

    const token = await this.getAuthToken();
    const response = await fetch(`${API_BASE_URL}/api/upload`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`Upload failed! status: ${response.status}`);
    }

    return response.json();
  }
}

export const apiService = new ApiService(); 