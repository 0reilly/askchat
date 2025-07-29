"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importStar(require("mongoose"));
const AdSchema = new mongoose_1.Schema({
    title: { type: String, required: true },
    description: { type: String, required: true },
    url: { type: String, required: true },
    imageUrl: { type: String },
    company: { type: String, required: true },
    contactEmail: { type: String, required: true },
    // Targeting
    keywords: [{ type: String }],
    categories: [{ type: String }],
    targetAudience: { type: String },
    // Campaign Settings
    isActive: { type: Boolean, default: false },
    startDate: { type: Date, required: true },
    endDate: { type: Date },
    // Billing & Budget
    billingModel: {
        type: String,
        enum: ['cpc', 'cpm', 'daily_budget'],
        required: true,
        default: 'cpc'
    },
    costPerClick: { type: Number }, // in cents
    costPerMille: { type: Number }, // in cents
    dailyBudget: { type: Number }, // in cents
    totalBudget: { type: Number, required: true }, // in cents
    totalSpent: { type: Number, default: 0 }, // in cents
    // Payment Status
    paymentStatus: {
        type: String,
        enum: ['pending', 'paid', 'failed', 'refunded'],
        default: 'pending'
    },
    stripePaymentIntentId: { type: String },
    stripeCheckoutSessionId: { type: String },
    stripeCustomerId: { type: String },
    // Performance Metrics
    impressions: { type: Number, default: 0 },
    clicks: { type: Number, default: 0 },
    conversions: { type: Number, default: 0 },
    // Approval System
    approvalStatus: {
        type: String,
        enum: ['pending', 'approved', 'rejected', 'under_review'],
        default: 'pending'
    },
    approvalReason: { type: String },
    approvedAt: { type: Date },
    reviewedBy: { type: String },
    // Billing History
    billingHistory: [{
            date: { type: Date, default: Date.now },
            amount: { type: Number, required: true },
            type: { type: String, enum: ['charge', 'refund'], required: true },
            description: { type: String, required: true },
            stripeChargeId: { type: String }
        }],
    // Auto-billing settings
    autoRecharge: { type: Boolean, default: false },
    autoRechargeAmount: { type: Number },
    autoRechargeThreshold: { type: Number },
}, {
    timestamps: true
});
// Indexes for performance
AdSchema.index({ approvalStatus: 1, isActive: 1, paymentStatus: 1 });
AdSchema.index({ contactEmail: 1 });
AdSchema.index({ stripeCustomerId: 1 });
AdSchema.index({ startDate: 1, endDate: 1 });
exports.default = mongoose_1.default.model('Ad', AdSchema);
