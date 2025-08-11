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
exports.emailAutomationService = void 0;
const node_cron_1 = __importDefault(require("node-cron"));
const User_1 = __importDefault(require("../models/User"));
const emailService_1 = require("./emailService");
class EmailAutomationService {
    constructor() {
        this.config = {
            enabled: true,
            timezone: 'UTC',
            maxEmailsPerFlow: 5,
            minDaysBetweenEmails: 2
        };
        this.onboardingFlows = [
            {
                id: 'free-user-onboarding',
                name: 'Free User Onboarding',
                description: 'Educates free users about features and encourages upgrade',
                userType: 'free',
                emails: [
                    {
                        day: 1,
                        subject: '🚀 Welcome to AskChat! Here\'s how to make the most of your 10 free messages',
                        template: 'free-welcome-day1'
                    },
                    {
                        day: 3,
                        subject: '💡 3 powerful ways to use your remaining free messages',
                        template: 'free-usage-tips-day3',
                        conditions: { messagesUsed: { $lt: 5 } }
                    },
                    {
                        day: 5,
                        subject: '🎯 Ready to unlock unlimited AI conversations?',
                        template: 'free-upgrade-day5',
                        conditions: { messagesUsed: { $gte: 5 } }
                    },
                    {
                        day: 7,
                        subject: '⏰ Your free messages reset soon - here\'s what you\'ve been missing',
                        template: 'free-reset-reminder-day7'
                    }
                ]
            },
            {
                id: 'premium-user-engagement',
                name: 'Premium User Engagement',
                description: 'Helps premium users discover advanced features',
                userType: 'premium',
                emails: [
                    {
                        day: 1,
                        subject: '🎉 Welcome to Premium! Here\'s your unlimited AI playground',
                        template: 'premium-welcome-day1'
                    },
                    {
                        day: 3,
                        subject: '🔍 Pro tip: Use web search for real-time information',
                        template: 'premium-web-search-day3'
                    },
                    {
                        day: 7,
                        subject: '🎨 Create stunning images with AI - here\'s how',
                        template: 'premium-image-gen-day7'
                    },
                    {
                        day: 14,
                        subject: '📄 Upload documents and let AI analyze them for you',
                        template: 'premium-document-analysis-day14'
                    },
                    {
                        day: 30,
                        subject: '🧠 Advanced reasoning mode: Solve complex problems step-by-step',
                        template: 'premium-reasoning-day30'
                    }
                ]
            }
        ];
        this.initializeCronJob();
    }
    initializeCronJob() {
        if (!this.config.enabled) {
            console.log('[EmailAutomationService] Service disabled');
            return;
        }
        // Run daily at 10:00 AM
        node_cron_1.default.schedule('0 10 * * *', () => __awaiter(this, void 0, void 0, function* () {
            console.log('[EmailAutomationService] Running daily email automation check');
            yield this.processEmailFlows();
        }), {
            timezone: this.config.timezone
        });
        console.log(`[EmailAutomationService] Cron job initialized - running daily at 10:00 AM ${this.config.timezone}`);
    }
    processEmailFlows() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                console.log('[EmailAutomationService] Processing email flows...');
                for (const flow of this.onboardingFlows) {
                    yield this.processFlow(flow);
                }
                console.log('[EmailAutomationService] Email flows processing completed');
            }
            catch (error) {
                console.error('[EmailAutomationService] Error processing email flows:', error);
            }
        });
    }
    processFlow(flow) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const today = new Date();
                for (const email of flow.emails) {
                    const targetDate = new Date();
                    targetDate.setDate(today.getDate() - email.day);
                    // Find users who signed up on the target date
                    const users = yield User_1.default.find(Object.assign(Object.assign(Object.assign({ createdAt: {
                            $gte: new Date(targetDate.setHours(0, 0, 0, 0)),
                            $lt: new Date(targetDate.setHours(23, 59, 59, 999))
                        } }, (flow.userType === 'free' && { subscriptionTier: 'free' })), (flow.userType === 'premium' && { subscriptionTier: 'premium' })), { 
                        // Don't send if we already sent this email
                        $or: [
                            { [`emailFlowHistory.${flow.id}.${email.day}`]: { $exists: false } },
                            { [`emailFlowHistory.${flow.id}.${email.day}.sent`]: false }
                        ] }));
                    console.log(`[EmailAutomationService] Found ${users.length} users for ${flow.name} - Day ${email.day}`);
                    for (const user of users) {
                        yield this.sendFlowEmail(user, flow, email);
                    }
                }
            }
            catch (error) {
                console.error(`[EmailAutomationService] Error processing flow ${flow.name}:`, error);
            }
        });
    }
    sendFlowEmail(user, flow, email) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a, _b, _c;
            try {
                // Check additional conditions
                if ((_a = email.conditions) === null || _a === void 0 ? void 0 : _a.messagesUsed) {
                    const usageCount = ((_b = user.usagePeriods) === null || _b === void 0 ? void 0 : _b.reduce((total, period) => total + (period.messagesUsed || 0), 0)) || 0;
                    if (email.conditions.messagesUsed.$lt && usageCount >= email.conditions.messagesUsed.$lt) {
                        console.log(`[EmailAutomationService] Skipping email for ${user.email} - usage condition not met`);
                        return;
                    }
                    if (email.conditions.messagesUsed.$gte && usageCount < email.conditions.messagesUsed.$gte) {
                        console.log(`[EmailAutomationService] Skipping email for ${user.email} - usage condition not met`);
                        return;
                    }
                }
                const success = yield emailService_1.emailService.sendAutomatedEmail(user.email, user.name || user.email.split('@')[0], email.template, {
                    flowId: flow.id,
                    emailDay: email.day,
                    userType: user.subscriptionTier,
                    messagesUsed: ((_c = user.usagePeriods) === null || _c === void 0 ? void 0 : _c.reduce((total, period) => total + (period.messagesUsed || 0), 0)) || 0
                });
                if (success) {
                    console.log(`[EmailAutomationService] ${flow.name} email sent to ${user.email} (Day ${email.day})`);
                    // Log the email in the database
                    yield this.logEmailSent(user._id, flow.id, email.day);
                }
                else {
                    console.error(`[EmailAutomationService] Failed to send ${flow.name} email to ${user.email}`);
                }
            }
            catch (error) {
                console.error(`[EmailAutomationService] Error sending ${flow.name} email to ${user.email}:`, error);
            }
        });
    }
    logEmailSent(userId, flowId, emailDay) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                yield User_1.default.findByIdAndUpdate(userId, {
                    $set: {
                        [`emailFlowHistory.${flowId}.${emailDay}`]: {
                            sent: true,
                            sentAt: new Date(),
                            template: `day${emailDay}`
                        }
                    }
                });
            }
            catch (error) {
                console.error('[EmailAutomationService] Error logging email:', error);
            }
        });
    }
    // Manual trigger for testing
    sendTestFlowEmail(email, flowId, emailDay) {
        return __awaiter(this, void 0, void 0, function* () {
            console.log(`[EmailAutomationService] Sending test flow email to ${email}`);
            try {
                const flow = this.onboardingFlows.find(f => f.id === flowId);
                if (!flow) {
                    console.error(`[EmailAutomationService] Flow ${flowId} not found`);
                    return false;
                }
                const emailConfig = flow.emails.find(e => e.day === emailDay);
                if (!emailConfig) {
                    console.error(`[EmailAutomationService] Email day ${emailDay} not found in flow ${flowId}`);
                    return false;
                }
                const success = yield emailService_1.emailService.sendAutomatedEmail(email, email.split('@')[0], emailConfig.template, {
                    flowId: flow.id,
                    emailDay: emailConfig.day,
                    userType: 'test',
                    messagesUsed: 5
                });
                if (success) {
                    console.log(`[EmailAutomationService] Test flow email sent successfully to ${email}`);
                }
                else {
                    console.error(`[EmailAutomationService] Failed to send test flow email to ${email}`);
                }
                return success;
            }
            catch (error) {
                console.error(`[EmailAutomationService] Error sending test flow email:`, error);
                return false;
            }
        });
    }
    // Get service status
    getStatus() {
        return {
            enabled: this.config.enabled,
            timezone: this.config.timezone,
            maxEmailsPerFlow: this.config.maxEmailsPerFlow,
            minDaysBetweenEmails: this.config.minDaysBetweenEmails,
            flows: this.onboardingFlows.map(flow => ({
                id: flow.id,
                name: flow.name,
                description: flow.description,
                emailCount: flow.emails.length
            }))
        };
    }
    // Update configuration
    updateConfig(config) {
        this.config = Object.assign(Object.assign({}, this.config), config);
        console.log('[EmailAutomationService] Configuration updated:', this.config);
    }
    // Manually trigger flow processing
    triggerManualProcessing() {
        return __awaiter(this, void 0, void 0, function* () {
            console.log('[EmailAutomationService] Manual trigger requested');
            yield this.processEmailFlows();
        });
    }
}
exports.emailAutomationService = new EmailAutomationService();
