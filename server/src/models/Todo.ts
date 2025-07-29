import mongoose from 'mongoose';

export interface ITodo {
  sessionId: string;
  title: string;
  description?: string;
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  dueDate?: Date;
  createdAt: Date;
  updatedAt: Date;
  completionNotes?: string;
  progressNotes?: string;
}

const todoSchema = new mongoose.Schema<ITodo>({
  sessionId: {
    type: String,
    required: true,
    index: true
  },
  title: {
    type: String,
    required: true
  },
  description: {
    type: String
  },
  status: {
    type: String,
    enum: ['pending', 'in_progress', 'completed', 'cancelled'],
    default: 'pending'
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },
  dueDate: {
    type: Date
  },
  completionNotes: {
    type: String
  },
  progressNotes: {
    type: String
  }
}, {
  timestamps: true // This automatically adds createdAt and updatedAt
});

// Create compound index for efficient querying
todoSchema.index({ sessionId: 1, status: 1 });
todoSchema.index({ sessionId: 1, priority: 1 });

export default mongoose.model<ITodo>('Todo', todoSchema); 