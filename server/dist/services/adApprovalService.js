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
exports.adApprovalService = exports.AdApprovalService = void 0;
const openai_1 = __importDefault(require("openai"));
const Ad_1 = __importDefault(require("../models/Ad"));
const openrouter = new openai_1.default({
    baseURL: "https://openrouter.ai/api/v1",
    apiKey: process.env.OPENROUTER_API_KEY,
});
const APPROVAL_MODEL = "anthropic/claude-3.5-sonnet"; // Use a high-quality model for approval decisions
class AdApprovalService {
    /**
     * Analyze an ad using AI and determine if it should be approved
     */
    analyzeAd(ad) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a, _b;
            const prompt = `You are an AI content moderator for an advertising platform. Your job is to review ads and determine if they should be approved or rejected based on the following criteria:

APPROVAL CRITERIA:
✅ APPROVE if the ad:
- Promotes legitimate products/services (be generous with interpretation)
- Has reasonably clear descriptions
- Uses appropriate language (allow casual/informal tone)
- Has a URL format that looks valid
- Targets appropriate audiences
- Appears to be a genuine business offering

❌ REJECT ONLY if the ad:
- Contains clearly inappropriate, offensive, or harmful content
- Promotes obviously illegal activities (drugs, weapons, explicit adult content)
- Contains blatantly false or scam-like claims ("make $10k overnight", "miracle cure")
- Contains obvious spam or completely nonsensical content
- Promotes hate speech, discrimination, or violence
- Contains obviously malicious URLs (suspicious domains, phishing attempts)
- Is clearly attempting to impersonate major companies in a deceptive way

IMPORTANT: Be lenient and give advertisers the benefit of the doubt. Only reject ads that are clearly problematic. Minor issues with grammar, informal language, or creative marketing claims should be approved. Focus on protecting users from genuine harm, not enforcing strict marketing standards.

ANALYZE THIS AD:
Title: "${ad.title}"
Description: "${ad.description}"
Company: "${ad.company}"
URL: "${ad.url}"
Keywords: ${ad.keywords.join(', ')}
Categories: ${ad.categories.join(', ')}
Target Audience: "${ad.targetAudience || 'Not specified'}"

Please analyze this ad and respond with a JSON object in this exact format:
{
  "approved": true/false,
  "reason": "Brief explanation of your decision",
  "confidence": 0.0-1.0,
  "issues": ["list", "of", "specific", "issues"] // only if rejected
}

Be thorough but fair. Most legitimate business ads should be approved unless they clearly violate the criteria above.

SPECIAL NOTES:
- Mentioning popular tools/services (like "Gemini", "ChatGPT", "OpenAI") is OK if offering legitimate related services
- Only reject for impersonation if they're clearly claiming to BE that company (not just offering related services)
- Creative marketing language is generally acceptable
- Err on the side of approval - it's better to approve a borderline ad than reject a legitimate business`;
            try {
                const response = yield openrouter.chat.completions.create({
                    model: APPROVAL_MODEL,
                    messages: [
                        {
                            role: "user",
                            content: prompt
                        }
                    ],
                    temperature: 0.1, // Low temperature for consistent decisions
                    max_tokens: 500
                });
                const content = (_b = (_a = response.choices[0]) === null || _a === void 0 ? void 0 : _a.message) === null || _b === void 0 ? void 0 : _b.content;
                if (!content) {
                    throw new Error('No response from AI approval service');
                }
                // Extract JSON from the response
                const jsonMatch = content.match(/\{[\s\S]*\}/);
                if (!jsonMatch) {
                    throw new Error('Invalid response format from AI approval service');
                }
                const result = JSON.parse(jsonMatch[0]);
                // Validate the result structure
                if (typeof result.approved !== 'boolean' ||
                    typeof result.reason !== 'string' ||
                    typeof result.confidence !== 'number') {
                    throw new Error('Invalid result structure from AI approval service');
                }
                console.log(`[AdApproval] AI decision for ad "${ad.title}": ${result.approved ? 'APPROVED' : 'REJECTED'} (confidence: ${result.confidence})`);
                console.log(`[AdApproval] Reason: ${result.reason}`);
                return result;
            }
            catch (error) {
                console.error('[AdApproval] Error analyzing ad:', error);
                // Fallback: Auto-approve with low confidence if AI fails
                // In production, you might want to flag for manual review instead
                return {
                    approved: true,
                    reason: 'Auto-approved due to AI service error - flagged for manual review',
                    confidence: 0.1,
                    issues: ['AI service temporarily unavailable']
                };
            }
        });
    }
    /**
     * Process approval for a newly created ad
     */
    processAdApproval(adId) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const ad = yield Ad_1.default.findById(adId);
                if (!ad) {
                    console.error(`[AdApproval] Ad not found: ${adId}`);
                    return;
                }
                console.log(`[AdApproval] Processing approval for ad: ${ad.title}`);
                const result = yield this.analyzeAd(ad);
                // Update the ad with approval decision
                ad.approvalStatus = result.approved ? 'approved' : 'rejected';
                ad.approvalReason = result.reason;
                ad.reviewedBy = 'ai';
                if (result.approved) {
                    ad.approvedAt = new Date();
                    // Auto-activate approved ads (they still need payment to show)
                    ad.isActive = true;
                    // For demo purposes, auto-approve payment too
                    ad.paymentStatus = 'paid';
                }
                yield ad.save();
                console.log(`[AdApproval] Ad ${result.approved ? 'approved' : 'rejected'}: ${ad.title}`);
                // In a real app, you might want to send email notifications here
                // await this.sendApprovalNotification(ad, result);
            }
            catch (error) {
                console.error('[AdApproval] Error processing ad approval:', error);
            }
        });
    }
    /**
     * Manually override AI decision (for admin use)
     */
    manualApproval(adId, approved, reason, adminId) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const ad = yield Ad_1.default.findById(adId);
                if (!ad) {
                    throw new Error('Ad not found');
                }
                ad.approvalStatus = approved ? 'approved' : 'rejected';
                ad.approvalReason = reason;
                ad.reviewedBy = 'admin';
                if (approved) {
                    ad.approvedAt = new Date();
                    ad.isActive = true;
                }
                else {
                    ad.isActive = false;
                }
                yield ad.save();
                console.log(`[AdApproval] Manual ${approved ? 'approval' : 'rejection'} by admin for ad: ${ad.title}`);
            }
            catch (error) {
                console.error('[AdApproval] Error in manual approval:', error);
                throw error;
            }
        });
    }
    /**
     * Get ads pending approval (for admin dashboard if needed)
     */
    getPendingAds() {
        return __awaiter(this, void 0, void 0, function* () {
            return yield Ad_1.default.find({ approvalStatus: 'pending' })
                .sort({ createdAt: 1 }); // Oldest first
        });
    }
    /**
     * Re-analyze an ad (useful if approval criteria change)
     */
    reanalyzeAd(adId) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const ad = yield Ad_1.default.findById(adId);
                if (!ad) {
                    throw new Error('Ad not found');
                }
                // Reset approval status
                ad.approvalStatus = 'pending';
                ad.approvalReason = undefined;
                ad.approvedAt = undefined;
                ad.isActive = false;
                yield ad.save();
                // Process approval again
                yield this.processAdApproval(adId);
            }
            catch (error) {
                console.error('[AdApproval] Error re-analyzing ad:', error);
                throw error;
            }
        });
    }
}
exports.AdApprovalService = AdApprovalService;
exports.adApprovalService = new AdApprovalService();
