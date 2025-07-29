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
exports.subscriptionAdService = exports.SubscriptionAdService = void 0;
const openai_1 = __importDefault(require("openai"));
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const openrouter = new openai_1.default({
    baseURL: "https://openrouter.ai/api/v1",
    apiKey: OPENROUTER_API_KEY,
});
const AD_GENERATION_PROMPTS = [
    "Create a playful, engaging message encouraging someone to upgrade to AskChat Premium. Focus on enhanced productivity and smarter AI. Keep it under 40 words and make it feel personal.",
    "Write a witty, conversational ad for AskChat Premium that highlights advanced features without being pushy. Make it sound like friendly advice from an AI assistant. 35 words max.",
    "Generate an enthusiastic but not annoying subscription message for AskChat Premium. Emphasize better AI capabilities and exclusive features. Use humor or cleverness. Under 40 words.",
    "Create a warm, helpful message about upgrading to AskChat Premium. Focus on unlocking potential and getting more done. Make it sound genuine and supportive. 35 words or less.",
    "Write a clever, slightly humorous ad for AskChat Premium that mentions specific benefits like priority access or enhanced AI. Keep it conversational and under 40 words.",
];
const BENEFIT_HIGHLIGHTS = [
    "priority access during peak times",
    "enhanced AI reasoning capabilities",
    "exclusive advanced features",
    "faster response times",
    "premium AI models",
    "unlimited conversations",
    "advanced image generation",
    "priority customer support",
    "early access to new features",
    "enhanced web search capabilities"
];
class SubscriptionAdService {
    constructor() {
        this.lastAdTime = 0;
        this.adCooldown = 5 * 60 * 1000; // 5 minutes between ads
        this.messagesSinceLastAd = 0;
        this.minMessagesBetweenAds = 8; // At least 8 user messages between ads
    }
    generateSubscriptionMessage() {
        return __awaiter(this, void 0, void 0, function* () {
            var _a, _b, _c;
            try {
                // Randomly select a prompt style
                const promptTemplate = AD_GENERATION_PROMPTS[Math.floor(Math.random() * AD_GENERATION_PROMPTS.length)];
                // Randomly select 1-2 benefits to highlight
                const shuffledBenefits = [...BENEFIT_HIGHLIGHTS].sort(() => 0.5 - Math.random());
                const selectedBenefits = shuffledBenefits.slice(0, Math.random() > 0.5 ? 2 : 1);
                const enhancedPrompt = `${promptTemplate} Specifically mention: ${selectedBenefits.join(' and ')}.`;
                const response = yield openrouter.chat.completions.create({
                    model: "meta-llama/llama-3.3-70b-instruct",
                    messages: [
                        {
                            role: "system",
                            content: "You are a creative copywriter specializing in friendly, engaging subscription messages. Create messages that are helpful and enticing without being pushy or annoying. Use a conversational, supportive tone."
                        },
                        {
                            role: "user",
                            content: enhancedPrompt
                        }
                    ],
                    max_tokens: 100,
                    temperature: 0.8
                });
                const generatedMessage = (_c = (_b = (_a = response.choices[0]) === null || _a === void 0 ? void 0 : _a.message) === null || _b === void 0 ? void 0 : _b.content) === null || _c === void 0 ? void 0 : _c.trim();
                if (!generatedMessage) {
                    return this.getFallbackMessage();
                }
                return generatedMessage;
            }
            catch (error) {
                console.error('[SubscriptionAdService] Error generating message:', error);
                return this.getFallbackMessage();
            }
        });
    }
    getFallbackMessage() {
        const fallbackMessages = [
            "💡 Loving AskChat? Upgrade to Premium for enhanced AI capabilities and priority access!",
            "🚀 Ready to supercharge your conversations? AskChat Premium unlocks advanced features just for you.",
            "✨ Your AI assistant could be even smarter with Premium features. Upgrade for the full experience!",
            "🎯 Want faster responses and premium AI models? AskChat Premium is designed for power users like you.",
            "💫 Enjoying our chat? Premium members get exclusive features and priority support. Worth checking out!"
        ];
        return fallbackMessages[Math.floor(Math.random() * fallbackMessages.length)];
    }
    shouldShowAd(userMessageCount) {
        const now = Date.now();
        const timeSinceLastAd = now - this.lastAdTime;
        const hasEnoughMessages = this.messagesSinceLastAd >= this.minMessagesBetweenAds;
        const hasEnoughTime = timeSinceLastAd >= this.adCooldown;
        // Show ad if enough time has passed AND enough messages have been exchanged
        // Also add some randomness (30% chance when conditions are met)
        if (hasEnoughTime && hasEnoughMessages && Math.random() < 0.3) {
            this.lastAdTime = now;
            this.messagesSinceLastAd = 0;
            return true;
        }
        return false;
    }
    incrementMessageCount() {
        this.messagesSinceLastAd++;
    }
    createSubscriptionAdMessage(conversationId) {
        return __awaiter(this, void 0, void 0, function* () {
            const adText = yield this.generateSubscriptionMessage();
            return {
                id: `ad_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                text: adText,
                isUser: false,
                timestamp: new Date(),
                isAd: true,
                upgradeUrl: '/premium'
            };
        });
    }
}
exports.SubscriptionAdService = SubscriptionAdService;
// Export singleton instance
exports.subscriptionAdService = new SubscriptionAdService();
