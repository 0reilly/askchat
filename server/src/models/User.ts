import mongoose, { Schema, Document, Model } from 'mongoose';
import bcrypt from 'bcryptjs';

// Interface to represent a User document
export interface IUser extends Document {
  email: string;
  password?: string; // Make password optional for querying (we don't always need it)
  comparePassword(candidatePassword: string): Promise<boolean>;
  createdAt: Date;
  updatedAt: Date;
  isGuest?: boolean; // Add field to identify guest users
  
  // Apple Sign-In fields
  appleId?: string;
  appleEmail?: string;
  authProvider?: 'email' | 'apple';

  // Stripe and Subscription Fields
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  subscriptionTier?: 'free' | 'premium'; // Example tiers
  subscriptionStatus?: 'active' | 'canceled' | 'past_due' | 'unpaid' | 'incomplete' | 'incomplete_expired' | 'trialing'; // Common Stripe statuses
  usagePeriodEnd?: Date;
  nextBillingDate?: Date; // When the subscription will next be billed
  lastRenewalReminderSent?: Date; // Track when last reminder was sent
  
  // RevenueCat Fields
  revenueCatUserId?: string;
  
  // Renewal Reminder History
  renewalReminderHistory?: Array<{
    sentAt: Date;
    daysBeforeRenewal: number;
    reminderType: string;
  }>;
  
  // Email Flow History
  emailFlowHistory?: {
    [flowId: string]: {
      [emailDay: number]: {
        sent: boolean;
        sentAt: Date;
        template: string;
      };
    };
  };
  
  // Usage Tracking Fields
  usagePeriods?: Array<{
    start: Date;
    end: Date;
    messagesUsed: number;
  }>;
  lastSubscriptionEmailSent?: Date;
}

// Interface for the User model (static methods, etc.)
export interface IUserModel extends Model<IUser> {
  // Add any static methods here if needed in the future
}

const UserSchema: Schema<IUser> = new Schema({
  email: {
    type: String,
    required: [true, 'Please provide an email'],
    unique: true,
    lowercase: true,
    match: [/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/, 'Please enter a valid email address'] 
  },
  password: {
    type: String,
    required: function() { return !this.appleId; }, // Password required only if not Apple user
    minlength: 6,
    select: false // Don't automatically return password field on queries
  },
  // Apple Sign-In fields
  appleId: {
    type: String,
    unique: true,
    sparse: true, // Allows multiple null/undefined values but unique if set
    index: true,
  },
  appleEmail: {
    type: String,
    lowercase: true,
  },
  authProvider: {
    type: String,
    enum: ['email', 'apple'],
    default: 'email',
  },
  isGuest: {
    type: Boolean,
    default: false,
  },
  // Stripe and Subscription Fields
  stripeCustomerId: {
    type: String,
    unique: true,
    sparse: true, // Allows multiple null/undefined values but unique if set
    index: true,
  },
  stripeSubscriptionId: {
    type: String,
    unique: true,
    sparse: true,
    index: true,
  },
  subscriptionTier: {
    type: String,
    enum: ['free', 'premium'],
    default: 'free',
  },
  subscriptionStatus: {
    type: String,
    enum: ['active', 'canceled', 'past_due', 'unpaid', 'incomplete', 'incomplete_expired', 'trialing', null], // Added null for cases where status is not yet set or cleared
    default: null, 
  },
  usagePeriodEnd: {
    type: Date,
  },
  nextBillingDate: {
    type: Date,
    index: true, // Index for efficient queries in reminder service
  },
  lastRenewalReminderSent: {
    type: Date,
  },
  // RevenueCat Fields
  revenueCatUserId: {
    type: String,
    unique: true,
    sparse: true,
    index: true,
  },
  // Renewal Reminder History
  renewalReminderHistory: [{
    sentAt: {
      type: Date,
      required: true
    },
    daysBeforeRenewal: {
      type: Number,
      required: true
    },
    reminderType: {
      type: String,
      default: 'renewal'
    }
  }],
  // Email Flow History
  emailFlowHistory: {
    type: Map,
    of: {
      type: Map,
      of: {
        sent: {
          type: Boolean,
          default: false
        },
        sentAt: {
          type: Date,
          default: Date.now
        },
        template: {
          type: String
        }
      }
    }
  },
  // Usage Tracking Fields
  usagePeriods: [{
    start: {
      type: Date,
      required: true
    },
    end: {
      type: Date,
      required: true
    },
    messagesUsed: {
      type: Number,
      default: 0
    }
  }],
  lastSubscriptionEmailSent: {
    type: Date,
  }
}, {
  timestamps: true // Automatically add createdAt and updatedAt fields
});

// --- Middleware ---

// Hash password before saving
UserSchema.pre<IUser>('save', async function(next) {
  // Only run this function if password was actually modified (or is new)
  if (!this.isModified('password') || !this.password) {
    return next();
  }

  try {
    // Generate a salt
    const salt = await bcrypt.genSalt(10);
    // Hash the password using the new salt
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error: any) { // Explicitly type error
    next(error); // Pass error to the next middleware/error handler
  }
});

// Method to compare password for login
UserSchema.methods.comparePassword = async function(candidatePassword: string): Promise<boolean> {
  if (!this.password) return false;
  return bcrypt.compare(candidatePassword, this.password);
};

// --- Model Creation --- 
const UserModel = mongoose.model<IUser, IUserModel>('User', UserSchema);

export default UserModel; 