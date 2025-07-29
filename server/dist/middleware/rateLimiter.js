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
exports.rateLimiter = void 0;
const User_1 = __importDefault(require("../models/User"));
const date_fns_1 = require("date-fns");
// Define limits and windows
const FREE_LIMIT = 10;
const PRO_LIMIT = 40;
const FREE_WINDOW_HOURS = 12;
const PRO_WINDOW_HOURS = 3;
const rateLimiter = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    // Assuming requireAuth middleware runs first and adds user to req
    if (!((_a = req.user) === null || _a === void 0 ? void 0 : _a.id)) {
        console.error('[Rate Limiter] User ID not found on request. Ensure requireAuth runs first.');
        // Return 401 directly as requireAuth should handle this, but as a safeguard:
        return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    const userId = req.user.id;
    let user = null;
    try {
        user = yield User_1.default.findById(userId);
    }
    catch (dbError) {
        console.error('[Rate Limiter] Error fetching user from DB:', dbError);
        return res.status(500).json({ success: false, message: 'Error checking usage limits.' });
    }
    if (!user) {
        console.warn(`[Rate Limiter] User not found in DB for ID: ${userId}`);
        return res.status(404).json({ success: false, message: 'User not found.' });
    }
    // Unlimited users bypass the check (only if subscription is active)
    if (user.subscriptionTier === 'unlimited' && user.subscriptionStatus === 'active') {
        console.log(`[Rate Limiter] User ${userId} has unlimited tier. Skipping limit check.`);
        return next();
    }
    let limit;
    let windowHours;
    // Determine limits based on tier (only apply to active subscriptions for pro)
    if (user.subscriptionTier === 'pro' && user.subscriptionStatus === 'active') {
        limit = PRO_LIMIT;
        windowHours = PRO_WINDOW_HOURS;
    }
    else {
        // Default to free limits if not active pro/unlimited (or explicitly free tier)
        limit = FREE_LIMIT;
        windowHours = FREE_WINDOW_HOURS;
    }
    const now = new Date();
    let periodNeedsReset = false;
    // Check if the current usage period has expired
    // Initialize usagePeriodEnd if it's null or missing (e.g., for older users)
    if (!user.usagePeriodEnd || (0, date_fns_1.isPast)(user.usagePeriodEnd)) {
        console.log(`[Rate Limiter] Usage period ended or uninitialized for user ${userId}. Resetting count and period.`);
        user.usageCount = 0;
        user.usagePeriodEnd = (0, date_fns_1.addHours)(now, windowHours);
        periodNeedsReset = true;
    }
    // Check if the user is over the limit for the current period
    if (user.usageCount >= limit) {
        console.warn(`[Rate Limiter] User ${userId} has reached their limit of ${limit} requests per ${windowHours} hours.`);
        return res.status(429).json({
            success: false,
            message: `You have reached your request limit of ${limit} per ${windowHours} hours for the ${user.subscriptionTier} tier. Your limit will reset around ${user.usagePeriodEnd.toLocaleTimeString()}`, // Give reset time
            limitReset: user.usagePeriodEnd.toISOString(),
            currentTier: user.subscriptionTier,
        });
    }
    // Increment usage count if not already reset in this check
    // If periodNeedsReset is true, this request is the first in the new period
    user.usageCount = periodNeedsReset ? 1 : user.usageCount + 1;
    console.log(`[Rate Limiter] User ${userId} usage is now ${user.usageCount}/${limit}. Period ends: ${user.usagePeriodEnd.toISOString()}`);
    // Save the updated user data
    try {
        yield user.save();
    }
    catch (saveError) {
        console.error('[Rate Limiter] Error saving updated user usage:', saveError);
        // Don't block the request, but log the error
    }
    // Proceed to the chat handler
    next();
});
exports.rateLimiter = rateLimiter;
