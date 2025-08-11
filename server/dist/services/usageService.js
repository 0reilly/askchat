"use strict";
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
exports.usageService = void 0;
const User_1 = __importDefault(require("../models/User"));
const emailService_1 = require("./emailService");
class UsageService {
    constructor() {
        this.FREE_MESSAGES_LIMIT = 10;
        this.FREE_PERIOD_HOURS = 12;
    }
    /**
     * Check if user can send a message based on their usage
     */
    canUserSendMessage(userId) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const user = yield User_1.default.findById(userId);
                if (!user) {
                    return {
                        canSend: false,
                        usageInfo: this.getDefaultUsageInfo(),
                        reason: 'User not found'
                    };
                }
                // Admin users have unlimited messages
                const adminEmails = ['adamoreilly@gmail.com', 'admin@askchat.com', 'test@askchat.com'];
                if (user.email && adminEmails.includes(user.email)) {
                    return {
                        canSend: true,
                        usageInfo: this.getUnlimitedUsageInfo()
                    };
                }
                // Premium users have unlimited messages
                if (user.subscriptionTier === 'premium' && user.subscriptionStatus === 'active') {
                    return {
                        canSend: true,
                        usageInfo: this.getUnlimitedUsageInfo()
                    };
                }
                // Check if user has a valid usage period
                const currentUsage = yield this.getCurrentUsage(user);
                const usageInfo = this.calculateUsageInfo(currentUsage);
                if (usageInfo.isLimitReached) {
                    // Send subscription email if this is the first time they hit the limit
                    yield this.handleLimitReached(user);
                    return {
                        canSend: false,
                        usageInfo,
                        reason: 'Message limit reached. Please upgrade to Premium for unlimited messages.'
                    };
                }
                return {
                    canSend: true,
                    usageInfo
                };
            }
            catch (error) {
                console.error('[UsageService] Error checking user message permission:', error);
                return {
                    canSend: false,
                    usageInfo: this.getDefaultUsageInfo(),
                    reason: 'Error checking usage limits'
                };
            }
        });
    }
    /**
     * Record a message sent by the user
     */
    recordMessageSent(userId) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const user = yield User_1.default.findById(userId);
                if (!user) {
                    console.error('[UsageService] User not found for recording message:', userId);
                    return;
                }
                // Admin users don't need usage tracking
                const adminEmails = ['adamoreilly@gmail.com', 'admin@askchat.com', 'test@askchat.com'];
                if (user.email && adminEmails.includes(user.email)) {
                    return;
                }
                // Premium users don't need usage tracking
                if (user.subscriptionTier === 'premium' && user.subscriptionStatus === 'active') {
                    return;
                }
                const currentUsage = yield this.getCurrentUsage(user);
                const now = new Date();
                // If no current period or period has expired, start a new one
                if (!currentUsage || now >= currentUsage.end) {
                    const newPeriod = this.createNewUsagePeriod();
                    user.usagePeriods = [{
                            start: newPeriod.start,
                            end: newPeriod.end,
                            messagesUsed: 1
                        }];
                }
                else {
                    // Update existing period
                    if (!user.usagePeriods) {
                        user.usagePeriods = [];
                    }
                    const currentPeriodIndex = user.usagePeriods.findIndex(period => period.start.getTime() === currentUsage.start.getTime());
                    if (currentPeriodIndex >= 0) {
                        user.usagePeriods[currentPeriodIndex].messagesUsed += 1;
                    }
                    else {
                        // Fallback: add to current period
                        user.usagePeriods.push({
                            start: currentUsage.start,
                            end: currentUsage.end,
                            messagesUsed: currentUsage.messagesUsed + 1
                        });
                    }
                }
                yield user.save();
                console.log(`[UsageService] Recorded message for user ${userId}`);
            }
            catch (error) {
                console.error('[UsageService] Error recording message:', error);
            }
        });
    }
    /**
     * Get current usage information for a user
     */
    getUserUsage(userId) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const user = yield User_1.default.findById(userId);
                if (!user) {
                    return this.getDefaultUsageInfo();
                }
                // Premium users have unlimited usage
                if (user.subscriptionTier === 'premium' && user.subscriptionStatus === 'active') {
                    return this.getUnlimitedUsageInfo();
                }
                const currentUsage = yield this.getCurrentUsage(user);
                return this.calculateUsageInfo(currentUsage);
            }
            catch (error) {
                console.error('[UsageService] Error getting user usage:', error);
                return this.getDefaultUsageInfo();
            }
        });
    }
    /**
     * Get the current usage period for a user
     */
    getCurrentUsage(user) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!user.usagePeriods || user.usagePeriods.length === 0) {
                return null;
            }
            const now = new Date();
            // Find the current active period
            const currentPeriod = user.usagePeriods.find(period => now >= period.start && now < period.end);
            return currentPeriod || null;
        });
    }
    /**
     * Create a new usage period
     */
    createNewUsagePeriod() {
        const now = new Date();
        const end = new Date(now.getTime() + (this.FREE_PERIOD_HOURS * 60 * 60 * 1000));
        return {
            start: now,
            end: end,
            messagesUsed: 0
        };
    }
    /**
     * Calculate usage information from a usage period
     */
    calculateUsageInfo(usage) {
        const now = new Date();
        if (!usage) {
            // No current period, create a new one
            const newPeriod = this.createNewUsagePeriod();
            return {
                messagesUsed: 0,
                messagesLimit: this.FREE_MESSAGES_LIMIT,
                periodStart: newPeriod.start,
                periodEnd: newPeriod.end,
                isLimitReached: false,
                timeUntilReset: newPeriod.end.getTime() - now.getTime()
            };
        }
        const isLimitReached = usage.messagesUsed >= this.FREE_MESSAGES_LIMIT;
        const timeUntilReset = Math.max(0, usage.end.getTime() - now.getTime());
        return {
            messagesUsed: usage.messagesUsed,
            messagesLimit: this.FREE_MESSAGES_LIMIT,
            periodStart: usage.start,
            periodEnd: usage.end,
            isLimitReached,
            timeUntilReset
        };
    }
    /**
     * Handle when a user reaches their message limit
     */
    handleLimitReached(user) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                // Check if we've already sent a subscription email recently
                const lastSubscriptionEmail = user.lastSubscriptionEmailSent;
                const now = new Date();
                const emailCooldown = 24 * 60 * 60 * 1000; // 24 hours
                if (!lastSubscriptionEmail || (now.getTime() - lastSubscriptionEmail.getTime()) > emailCooldown) {
                    // Send subscription email
                    yield emailService_1.emailService.sendSubscriptionEmail(user.email);
                    // Update user to track when we sent the email
                    user.lastSubscriptionEmailSent = now;
                    yield user.save();
                    console.log(`[UsageService] Sent subscription email to ${user.email}`);
                }
            }
            catch (error) {
                console.error('[UsageService] Error handling limit reached:', error);
            }
        });
    }
    /**
     * Get default usage info for error cases
     */
    getDefaultUsageInfo() {
        const now = new Date();
        const end = new Date(now.getTime() + (this.FREE_PERIOD_HOURS * 60 * 60 * 1000));
        return {
            messagesUsed: 0,
            messagesLimit: this.FREE_MESSAGES_LIMIT,
            periodStart: now,
            periodEnd: end,
            isLimitReached: false,
            timeUntilReset: end.getTime() - now.getTime()
        };
    }
    /**
     * Get unlimited usage info for premium users
     */
    getUnlimitedUsageInfo() {
        const now = new Date();
        const end = new Date(now.getTime() + (365 * 24 * 60 * 60 * 1000)); // Far future
        return {
            messagesUsed: 0,
            messagesLimit: -1, // -1 indicates unlimited
            periodStart: now,
            periodEnd: end,
            isLimitReached: false,
            timeUntilReset: 0
        };
    }
    /**
     * Reset usage for a user (admin function)
     */
    resetUserUsage(userId) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                yield User_1.default.findByIdAndUpdate(userId, {
                    $set: { usagePeriods: [] }
                });
                console.log(`[UsageService] Reset usage for user ${userId}`);
            }
            catch (error) {
                console.error('[UsageService] Error resetting user usage:', error);
            }
        });
    }
    /**
     * Get usage statistics for admin dashboard
     */
    getUsageStats() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const users = yield User_1.default.find({});
                let premiumUsers = 0;
                let freeUsers = 0;
                let usersAtLimit = 0;
                let totalMessages = 0;
                for (const user of users) {
                    if (user.subscriptionTier === 'premium' && user.subscriptionStatus === 'active') {
                        premiumUsers++;
                    }
                    else {
                        freeUsers++;
                        const usage = yield this.getCurrentUsage(user);
                        if (usage) {
                            totalMessages += usage.messagesUsed;
                            if (usage.messagesUsed >= this.FREE_MESSAGES_LIMIT) {
                                usersAtLimit++;
                            }
                        }
                    }
                }
                return {
                    totalUsers: users.length,
                    premiumUsers,
                    freeUsers,
                    usersAtLimit,
                    averageMessagesPerUser: freeUsers > 0 ? Math.round(totalMessages / freeUsers) : 0
                };
            }
            catch (error) {
                console.error('[UsageService] Error getting usage stats:', error);
                return {
                    totalUsers: 0,
                    premiumUsers: 0,
                    freeUsers: 0,
                    usersAtLimit: 0,
                    averageMessagesPerUser: 0
                };
            }
        });
    }
}
exports.usageService = new UsageService();
