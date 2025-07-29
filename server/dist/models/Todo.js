"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const todoSchema = new mongoose_1.default.Schema({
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
exports.default = mongoose_1.default.model('Todo', todoSchema);
