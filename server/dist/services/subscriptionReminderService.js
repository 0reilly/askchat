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
exports.subscriptionReminderService = void 0;
const node_cron_1 = __importDefault(require("node-cron"));
const User_1 = __importDefault(require("../models/User"));
const emailService_1 = require("./emailService");
class SubscriptionReminderService {
    constructor() {
        this.config = {
            daysBeforeRenewal: [7, 3, 1], // Send reminders 7, 3, and 1 day before renewal
            enabled: true,
            maxRetries: 3,
            retryDelayMinutes: 30,
            timezone: 'UTC',
            sendTime: '09:00'
        };
        this.initializeCronJob();
    }
    initializeCronJob() {
        if (!this.config.enabled) {
            console.log('[SubscriptionReminderService] Service disabled');
            return;
        }
        // Parse send time
        const [hours, minutes] = this.config.sendTime.split(':').map(Number);
        // Run daily at configured time
        node_cron_1.default.schedule(`${minutes} ${hours} * * *`, () => __awaiter(this, void 0, void 0, function* () {
            console.log(`[SubscriptionReminderService] Running daily renewal reminder check at ${this.config.sendTime} ${this.config.timezone}`);
            yield this.checkAndSendRenewalReminders();
        }), {
            timezone: this.config.timezone
        });
        console.log(`[SubscriptionReminderService] Cron job initialized - running daily at ${this.config.sendTime} ${this.config.timezone}`);
    }
    checkAndSendRenewalReminders() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const today = new Date();
                let totalRemindersSent = 0;
                let totalErrors = 0;
                console.log(`[SubscriptionReminderService] Starting renewal reminder check for ${this.config.daysBeforeRenewal.length} reminder intervals`);
                for (const daysBefore of this.config.daysBeforeRenewal) {
                    const targetDate = new Date(today);
                    targetDate.setDate(today.getDate() + daysBefore);
                    // Find users whose subscription renews on the target date
                    const users = yield User_1.default.find({
                        subscriptionStatus: 'active',
                        subscriptionTier: 'premium',
                        nextBillingDate: {
                            $gte: new Date(targetDate.setHours(0, 0, 0, 0)),
                            $lt: new Date(targetDate.setHours(23, 59, 59, 999))
                        },
                        // Don't send if we already sent a reminder for this renewal
                        $or: [
                            { lastRenewalReminderSent: { $exists: false } },
                            { lastRenewalReminderSent: { $lt: new Date(targetDate.setHours(0, 0, 0, 0)) } }
                        ]
                    });
                    console.log(`[SubscriptionReminderService] Found ${users.length} users with renewal in ${daysBefore} days`);
                    for (const user of users) {
                        const result = yield this.sendRenewalReminderWithRetry(user, daysBefore);
                        if (result.success) {
                            totalRemindersSent++;
                        }
                        else {
                            totalErrors++;
                        }
                    }
                }
                console.log(`[SubscriptionReminderService] Daily check completed: ${totalRemindersSent} reminders sent, ${totalErrors} errors`);
            }
            catch (error) {
                console.error('[SubscriptionReminderService] Error checking renewal reminders:', error);
            }
        });
    }
    sendRenewalReminderWithRetry(user, daysBefore) {
        return __awaiter(this, void 0, void 0, function* () {
            let lastError;
            for (let attempt = 1; attempt <= this.config.maxRetries; attempt++) {
                try {
                    const success = yield emailService_1.emailService.sendSubscriptionRenewalReminderEmail(user.email, user.name || user.email.split('@')[0], daysBefore);
                    if (success) {
                        console.log(`[SubscriptionReminderService] Renewal reminder sent to ${user.email} (${daysBefore} days before) - attempt ${attempt}`);
                        // Log the reminder in the database
                        yield this.logReminderSent(user._id, daysBefore);
                        return { success: true };
                    }
                    else {
                        lastError = 'Email service returned false';
                        console.error(`[SubscriptionReminderService] Failed to send renewal reminder to ${user.email} - attempt ${attempt}`);
                    }
                }
                catch (error) {
                    lastError = error.message;
                    console.error(`[SubscriptionReminderService] Error sending renewal reminder to ${user.email} - attempt ${attempt}:`, error.message);
                }
                // Wait before retry (except on last attempt)
                if (attempt < this.config.maxRetries) {
                    console.log(`[SubscriptionReminderService] Retrying in ${this.config.retryDelayMinutes} minutes...`);
                    yield new Promise(resolve => setTimeout(resolve, this.config.retryDelayMinutes * 60 * 1000));
                }
            }
            console.error(`[SubscriptionReminderService] Failed to send renewal reminder to ${user.email} after ${this.config.maxRetries} attempts`);
            return { success: false, error: lastError };
        });
    }
    sendRenewalReminder(user, daysBefore) {
        return __awaiter(this, void 0, void 0, function* () {
            // Legacy method - now uses sendRenewalReminderWithRetry
            const result = yield this.sendRenewalReminderWithRetry(user, daysBefore);
            return result.success;
        });
    }
    logReminderSent(userId, daysBefore) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                // Update the user's lastRenewalReminderSent field
                yield User_1.default.findByIdAndUpdate(userId, {
                    lastRenewalReminderSent: new Date(),
                    $push: {
                        renewalReminderHistory: {
                            sentAt: new Date(),
                            daysBeforeRenewal: daysBefore,
                            reminderType: 'renewal'
                        }
                    }
                });
            }
            catch (error) {
                console.error('[SubscriptionReminderService] Error logging reminder:', error);
            }
        });
    }
    // Manual trigger for testing
    sendTestReminder(email_1) {
        return __awaiter(this, arguments, void 0, function* (email, daysBefore = 7) {
            console.log(`[SubscriptionReminderService] Sending test renewal reminder to ${email}`);
            try {
                const success = yield emailService_1.emailService.sendSubscriptionRenewalReminderEmail(email, email.split('@')[0], daysBefore);
                if (success) {
                    console.log(`[SubscriptionReminderService] Test renewal reminder sent successfully to ${email}`);
                }
                else {
                    console.error(`[SubscriptionReminderService] Failed to send test renewal reminder to ${email}`);
                }
                return success;
            }
            catch (error) {
                console.error(`[SubscriptionReminderService] Error sending test renewal reminder:`, error);
                return false;
            }
        });
    }
    // Get service status
    getStatus() {
        return {
            enabled: this.config.enabled,
            daysBeforeRenewal: this.config.daysBeforeRenewal,
            timezone: this.config.timezone,
            sendTime: this.config.sendTime,
            maxRetries: this.config.maxRetries,
            retryDelayMinutes: this.config.retryDelayMinutes
        };
    }
    // Update configuration
    updateConfig(config) {
        this.config = Object.assign(Object.assign({}, this.config), config);
        console.log('[SubscriptionReminderService] Configuration updated:', this.config);
        // Reinitialize cron job if time or timezone changed
        if (config.sendTime || config.timezone) {
            this.initializeCronJob();
        }
    }
    // Manually trigger reminder check
    triggerManualCheck() {
        return __awaiter(this, void 0, void 0, function* () {
            console.log('[SubscriptionReminderService] Manual trigger requested');
            yield this.checkAndSendRenewalReminders();
        });
    }
}
exports.subscriptionReminderService = new SubscriptionReminderService();
