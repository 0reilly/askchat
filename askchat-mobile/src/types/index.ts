export interface User {
  _id: string;
  email: string;
  subscriptionTier?: 'premium';
  subscriptionStatus?: 'active' | 'canceled' | 'past_due' | 'unpaid' | 'incomplete' | 'incomplete_expired' | 'trialing';
  usagePeriodEnd?: string;
}

export interface Message {
  id: string;
  text: string;
  isUser: boolean;
  timestamp: Date;
  attachedImageUri?: string | null;
  imageUrl?: string | null;
  imagePrompt?: string | null;
  attachedDocumentName?: string | null;
  attachedDocumentContent?: string | null;
  isError?: boolean;
  thinkingContent?: string | null;
  reasoningContent?: string | null;
  isReasoningStreaming?: boolean;
  sources?: string[] | null;
}

export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  webSearchEnabled?: boolean;
  thinkingModeEnabled?: boolean;
}

export interface AiResponse {
  message?: string;
  imageUrl?: string;
  imagePrompt?: string;
  sources?: string[] | null;
}

export type ToolType = 'normal' | 'thinking' | 'image' | 'web_search';

export interface ToolCall {
  name: string;
  status: 'running' | 'completed' | 'error';
  progress?: number;
}

export interface AuthModalState {
  isOpen: boolean;
  mode: 'login' | 'register';
}

export interface OnboardingState {
  isOpen: boolean;
  hasSeenOnboarding: boolean;
}

export interface SubscriptionSuccessState {
  isOpen: boolean;
  hasJustSubscribed: boolean;
} 