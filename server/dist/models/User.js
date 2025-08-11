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
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importStar(require("mongoose"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const UserSchema = new mongoose_1.Schema({
    email: {
        type: String,
        required: [true, 'Please provide an email'],
        unique: true,
        lowercase: true,
        match: [/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/, 'Please enter a valid email address']
    },
    password: {
        type: String,
        required: function () { return !this.appleId; }, // Password required only if not Apple user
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
UserSchema.pre('save', function (next) {
    return __awaiter(this, void 0, void 0, function* () {
        // Only run this function if password was actually modified (or is new)
        if (!this.isModified('password') || !this.password) {
            return next();
        }
        try {
            // Generate a salt
            const salt = yield bcryptjs_1.default.genSalt(10);
            // Hash the password using the new salt
            this.password = yield bcryptjs_1.default.hash(this.password, salt);
            next();
        }
        catch (error) { // Explicitly type error
            next(error); // Pass error to the next middleware/error handler
        }
    });
});
// Method to compare password for login
UserSchema.methods.comparePassword = function (candidatePassword) {
    return __awaiter(this, void 0, void 0, function* () {
        if (!this.password)
            return false;
        return bcryptjs_1.default.compare(candidatePassword, this.password);
    });
};
// --- Model Creation --- 
const UserModel = mongoose_1.default.model('User', UserSchema);
exports.default = UserModel;
