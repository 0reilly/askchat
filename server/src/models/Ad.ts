import mongoose, { Document, Schema } from 'mongoose';

export interface IAd extends Document {
  _id: string;
  title: string;
  description: string;
  url: string;
  imageUrl?: string;
  company: string;
  contactEmail: string;
  
  // Targeting
  keywords: string[];
  categories: string[];
  targetAudience?: string;
  
  // Campaign Settings
  isActive: boolean;
  startDate: Date;
  endDate?: Date;
  
  // Billing & Budget
  billingModel: 'cpc' | 'cpm' | 'daily_budget'; // Cost-per-click, cost-per-mille (1000 impressions), or daily budget
  costPerClick?: number; // For CPC model (in cents)
  costPerMille?: number; // For CPM model (in cents per 1000 impressions)
  dailyBudget?: number; // For daily budget model (in cents)
  totalBudget: number; // Maximum total spend (in cents)
  totalSpent: number; // Amount spent so far (in cents)
  
  // Payment Status
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded';
  stripePaymentIntentId?: string;
  stripeCheckoutSessionId?: string;
  stripeCustomerId?: string;
  
  // Performance Metrics
  impressions: number;
  clicks: number;
  conversions?: number;
  
  // Approval System
  approvalStatus: 'pending' | 'approved' | 'rejected' | 'under_review';
  approvalReason?: string;
  approvedAt?: Date;
  reviewedBy?: string; // 'ai' or admin user ID
  
  // Billing History
  billingHistory: {
    date: Date;
    amount: number; // in cents
    type: 'charge' | 'refund';
    description: string;
    stripeChargeId?: string;
  }[];
  
  // Auto-billing settings
  autoRecharge: boolean;
  autoRechargeAmount?: number; // in cents
  autoRechargeThreshold?: number; // in cents - recharge when balance drops below this
  
  createdAt: Date;
  updatedAt: Date;
}

const AdSchema = new Schema<IAd>({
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

export default mongoose.model<IAd>('Ad', AdSchema); 