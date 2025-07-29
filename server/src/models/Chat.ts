import mongoose, { Schema, Document, Model } from 'mongoose';
import { IUser } from './User'; // Import IUser if needed for userId typing

export interface IMessage {
  id: string;
  text: string;
  isUser: boolean;
  timestamp: Date;
  mode?: 'thinking' | 'web_search' | 'image' | null;
  thinkingContent?: string | null;
  reasoningContent?: string | null;
  imageUrl?: string | null;
  imagePrompt?: string | null;
  sources?: string[] | null;
  attachedImageUri?: string | null;
  attachedDocumentName?: string | null;
}

export interface IChat extends Document {
  userId: mongoose.Schema.Types.ObjectId | IUser;
  conversationId: string;
  title: string;
  messages: IMessage[];
  createdAt: Date;
  updatedAt: Date;
}

const messageSchema = new Schema<IMessage>({
  id: {
    type: String,
    required: true,
  },
  text: {
    type: String,
    required: true,
    trim: true
  },
  isUser: {
    type: Boolean,
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  mode: {
    type: String,
    required: false,
    enum: ['thinking', 'web_search', 'image', null]
  },
  thinkingContent: {
    type: String,
    required: false,
    default: null
  },
  reasoningContent: {
    type: String,
    required: false,
    default: null
  },
  imageUrl: {
    type: String,
    required: false,
    default: null
  },
  imagePrompt: {
    type: String,
    required: false,
    default: null
  },
  sources: {
    type: [String],
    required: false,
    default: null
  },
  attachedImageUri: {
    type: String,
    required: false,
    default: null
  },
  attachedDocumentName: {
    type: String,
    required: false,
    default: null
  }
}, { _id: false });

const chatSchema = new Schema<IChat>({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  conversationId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  title: {
    type: String,
    required: false,
    default: 'New Chat',
    trim: true
  },
  messages: [messageSchema],
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true,
  collection: 'chats'
});

export default mongoose.model<IChat>('Chat', chatSchema); 