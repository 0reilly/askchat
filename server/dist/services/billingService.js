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
exports.billingService = exports.BillingService = void 0;
const stripe_1 = __importDefault(require("stripe"));
const Ad_1 = __importDefault(require("../models/Ad"));
const User_1 = __importDefault(require("../models/User"));
// Initialize Stripe only if the API key is available
const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
let stripe = null;
if (stripeSecretKey && stripeSecretKey !== '' && stripeSecretKey !== 'your_stripe_secret_key_here') {
    stripe = new stripe_1.default(stripeSecretKey, {
        typescript: true,
    });
}
else {
    console.warn('Stripe API key not configured - billing features will be disabled');
}
class BillingService {
    /**
     * Create a Stripe customer for an advertiser
     */
    createCustomer(email, name, metadata) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!stripe) {
                throw new Error('Stripe not configured');
            }
            try {
                const customer = yield stripe.customers.create({
                    email,
                    name,
                    metadata
                });
                return customer;
            }
            catch (error) {
                console.error('Error creating Stripe customer:', error);
                throw new Error(`Failed to create customer: ${error.message}`);
            }
        });
    }
    /**
     * Create a Stripe Checkout session for ad payment
     */
    createCheckoutSession(amount, // in cents
    customerId, adId, userEmail, // Added for success/cancel URLs
    adTitle // Added for line item description
    ) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!stripe) {
                return { success: false, error: 'Stripe not configured' };
            }
            try {
                const ad = yield Ad_1.default.findById(adId);
                if (!ad) {
                    throw new Error('Ad not found');
                }
                const session = yield stripe.checkout.sessions.create({
                    payment_method_types: ['card'],
                    customer: customerId,
                    line_items: [
                        {
                            price_data: {
                                currency: 'usd',
                                product_data: {
                                    name: `Fund Ad Campaign: "${adTitle}"`,
                                    metadata: { adId },
                                },
                                unit_amount: amount, // Amount in cents
                            },
                            quantity: 1,
                        },
                    ],
                    mode: 'payment',
                    success_url: `${process.env.CLIENT_URL}/advertiser-dashboard?session_id={CHECKOUT_SESSION_ID}&payment_status=success&ad_id=${adId}`,
                    cancel_url: `${process.env.CLIENT_URL}/advertiser-dashboard?session_id={CHECKOUT_SESSION_ID}&payment_status=cancelled&ad_id=${adId}`,
                    metadata: {
                        adId,
                        customerId,
                        userEmail
                    }
                });
                if (!session.id) {
                    throw new Error('Failed to create Stripe Checkout session.');
                }
                // Store checkout session ID on the ad for reconciliation
                ad.stripeCheckoutSessionId = session.id;
                yield ad.save();
                return { success: true, sessionId: session.id };
            }
            catch (error) {
                console.error('[BillingService] Error creating Stripe Checkout session:', error);
                return { success: false, error: error.message };
            }
        });
    }
    /**
     * Confirm payment after successful Stripe Checkout
     * This will be called via a webhook from Stripe or after redirect
     */
    confirmCheckoutPayment(sessionId) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a;
            try {
                const session = yield stripe.checkout.sessions.retrieve(sessionId, {
                    expand: ['payment_intent']
                });
                if (!session || !((_a = session.metadata) === null || _a === void 0 ? void 0 : _a.adId) || !session.payment_intent) {
                    throw new Error('Invalid session or missing metadata.');
                }
                const adId = session.metadata.adId;
                const paymentIntent = session.payment_intent; // Type assertion
                if (session.payment_status === 'paid' && paymentIntent.status === 'succeeded') {
                    const ad = yield Ad_1.default.findById(adId);
                    if (!ad) {
                        throw new Error('Ad not found for session.');
                    }
                    // Check if this payment hasn't already been processed
                    if (ad.paymentStatus === 'paid' && ad.stripePaymentIntentId === paymentIntent.id) {
                        console.log(`[BillingService] Payment for session ${sessionId} already processed.`);
                        return { success: true, adId };
                    }
                    const amountPaid = paymentIntent.amount_received;
                    yield Ad_1.default.findByIdAndUpdate(adId, {
                        paymentStatus: 'paid',
                        isActive: ad.approvalStatus === 'approved', // Activate if already approved
                        stripePaymentIntentId: paymentIntent.id,
                        stripeCheckoutSessionId: sessionId, // ensure it's stored
                        $inc: { totalBudget: amountPaid }, // Add funds to total budget
                        $push: {
                            billingHistory: {
                                date: new Date(),
                                amount: amountPaid,
                                type: 'charge',
                                description: 'Ad campaign funded via Stripe Checkout',
                                stripeChargeId: paymentIntent.latest_charge // Store the charge ID
                            }
                        }
                    });
                    console.log(`[BillingService] Payment confirmed for ad ${adId} via session ${sessionId}. Budget updated.`);
                    return { success: true, adId };
                }
                else {
                    // Handle other statuses if necessary, e.g., payment_failed
                    console.warn(`[BillingService] Checkout session ${sessionId} status not paid: ${session.payment_status}`);
                    return { success: false, error: `Payment not completed: ${session.payment_status}` };
                }
            }
            catch (error) {
                console.error('[BillingService] Error confirming checkout payment:', error);
                return { success: false, error: error.message };
            }
        });
    }
    /**
     * Process webhook event from Stripe
     */
    processStripeWebhook(payload, sig) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l;
            let event;
            try {
                event = stripe.webhooks.constructEvent(payload, sig, process.env.STRIPE_WEBHOOK_SECRET);
            }
            catch (err) {
                console.error(`Webhook signature verification failed: ${err.message}`);
                throw new Error(`Webhook signature verification failed: ${err.message}`);
            }
            console.log(`[BillingService] Received Stripe webhook: ${event.type}`);
            switch (event.type) {
                case 'checkout.session.completed':
                    const session = event.data.object;
                    console.log(`[BillingService] Checkout session completed: ${session.id}`);
                    // Additional check to ensure payment_status is 'paid'
                    if (session.payment_status === 'paid') {
                        yield this.confirmCheckoutPayment(session.id);
                    }
                    else {
                        console.warn(`[BillingService] Webhook: Checkout session ${session.id} completed but payment status is ${session.payment_status}.`);
                    }
                    break;
                case 'checkout.session.async_payment_succeeded':
                    const asyncSession = event.data.object;
                    console.log(`[BillingService] Checkout session async payment succeeded: ${asyncSession.id}`);
                    yield this.confirmCheckoutPayment(asyncSession.id);
                    break;
                case 'payment_intent.succeeded':
                    const paymentIntent = event.data.object;
                    // This might be redundant if checkout.session.completed is handled,
                    // but good for direct PaymentIntents or if checkout webhook fails.
                    if (((_a = paymentIntent.metadata) === null || _a === void 0 ? void 0 : _a.adId) && ((_b = paymentIntent.metadata) === null || _b === void 0 ? void 0 : _b.type) !== 'auto_recharge') {
                        // Check if related checkout session exists and process through that if so.
                        const checkoutSessions = yield stripe.checkout.sessions.list({
                            payment_intent: paymentIntent.id,
                            limit: 1,
                        });
                        if (checkoutSessions.data.length > 0) {
                            console.log(`[BillingService] PaymentIntent ${paymentIntent.id} succeeded, linked to Checkout Session ${checkoutSessions.data[0].id}. Processing via session.`);
                            yield this.confirmCheckoutPayment(checkoutSessions.data[0].id);
                        }
                        else {
                            console.warn(`[BillingService] PaymentIntent ${paymentIntent.id} succeeded but no linked Checkout Session found with adId metadata. Manual check might be needed.`);
                        }
                    }
                    else if (((_c = paymentIntent.metadata) === null || _c === void 0 ? void 0 : _c.adId) && ((_d = paymentIntent.metadata) === null || _d === void 0 ? void 0 : _d.type) === 'auto_recharge') {
                        console.log(`[BillingService] Auto-recharge PaymentIntent ${paymentIntent.id} succeeded.`);
                        // Auto-recharge logic should have handled this, but as a fallback:
                        const ad = yield Ad_1.default.findOne({ _id: paymentIntent.metadata.adId });
                        if (ad && ad.stripePaymentIntentId !== paymentIntent.id) { // ensure not double processing
                            // This part is typically handled by processAutoRecharge itself after `confirm: true`
                            // but this webhook can serve as a fallback or for reconciliation.
                            console.log(`[BillingService] Processing auto-recharge for ad ${ad._id} from succeeded PaymentIntent webhook.`);
                            yield Ad_1.default.findByIdAndUpdate(ad._id, {
                                $inc: { totalBudget: paymentIntent.amount_received },
                                $push: {
                                    billingHistory: {
                                        date: new Date(),
                                        amount: paymentIntent.amount_received,
                                        type: 'charge',
                                        description: 'Auto-recharge (confirmed via webhook)',
                                        stripeChargeId: paymentIntent.latest_charge
                                    }
                                }
                            });
                        }
                    }
                    break;
                case 'payment_intent.payment_failed':
                    const failedPaymentIntent = event.data.object;
                    console.error(`[BillingService] Payment failed for intent: ${failedPaymentIntent.id}, reason: ${(_e = failedPaymentIntent.last_payment_error) === null || _e === void 0 ? void 0 : _e.message}`);
                    if ((_f = failedPaymentIntent.metadata) === null || _f === void 0 ? void 0 : _f.adId) {
                        yield Ad_1.default.findByIdAndUpdate(failedPaymentIntent.metadata.adId, {
                            paymentStatus: 'failed',
                            isActive: false,
                            $push: {
                                billingHistory: {
                                    date: new Date(),
                                    amount: 0,
                                    type: 'error',
                                    description: `Payment failed: ${(_g = failedPaymentIntent.last_payment_error) === null || _g === void 0 ? void 0 : _g.message}`
                                }
                            }
                        });
                    }
                    break;
                // --- User Subscription Webhook Handlers ---
                case 'customer.subscription.created':
                case 'customer.subscription.updated': {
                    const subscription = event.data.object;
                    console.log(`[BillingService] Subscription ${event.type}: ${subscription.id}, Status: ${subscription.status}`);
                    const user = yield User_1.default.findOne({ stripeCustomerId: subscription.customer });
                    if (user) {
                        user.stripeSubscriptionId = subscription.id;
                        user.subscriptionStatus = subscription.status;
                        // Determine tier based on price ID - check against all known premium price IDs
                        const PREMIUM_PRICE_IDS = [
                            'price_1RXCunPOByW202nKjtPnJceG', // weekly
                            'price_1RXCtvPOByW202nK91KUz1us', // monthly  
                            'price_1RXCunPOByW202nKZaYRGq89', // yearly
                        ];
                        const hasPremiumPrice = subscription.items.data.some(item => PREMIUM_PRICE_IDS.includes(item.price.id));
                        if (hasPremiumPrice) {
                            user.subscriptionTier = 'premium';
                            console.log(`[BillingService] Subscription ${subscription.id} matched premium price ID, setting tier to premium.`);
                        }
                        else {
                            // If it doesn't match premium, could be another tier or an issue.
                            console.warn(`[BillingService] Subscription ${subscription.id} price ID ${(_j = (_h = subscription.items.data[0]) === null || _h === void 0 ? void 0 : _h.price) === null || _j === void 0 ? void 0 : _j.id} does not match known premium price IDs. Review needed.`);
                        }
                        // Stripe sends timestamps in seconds, convert to Date for Mongoose
                        const periodEnd = subscription.current_period_end;
                        if (periodEnd && !isNaN(periodEnd)) {
                            user.usagePeriodEnd = new Date(periodEnd * 1000);
                        }
                        else {
                            // Fallback to 30 days from now if current_period_end is not available
                            user.usagePeriodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
                        }
                        // If the subscription is active, ensure the tier is set to premium
                        if (subscription.status === 'active' || subscription.status === 'trialing') {
                            if (user.subscriptionTier !== 'premium') {
                                console.log(`[BillingService] Subscription ${subscription.id} is active/trialing, ensuring tier is premium.`);
                                // Re-check price ID to be certain
                                if (hasPremiumPrice) {
                                    user.subscriptionTier = 'premium';
                                }
                                else {
                                    console.warn(`[BillingService] Subscription ${subscription.id} active but price ID ${(_l = (_k = subscription.items.data[0]) === null || _k === void 0 ? void 0 : _k.price) === null || _l === void 0 ? void 0 : _l.id} is not in known premium price IDs. Tier not automatically set to premium.`);
                                }
                            }
                        }
                        else if (['canceled', 'unpaid', 'incomplete_expired'].includes(subscription.status)) {
                            // If subscription is definitively ended or failed
                            user.subscriptionTier = 'free';
                        }
                        yield user.save();
                        console.log(`[BillingService] User ${user.email} updated with subscription ${subscription.id} details.`);
                    }
                    else {
                        console.error(`[BillingService] User not found for Stripe customer ID: ${subscription.customer}`);
                    }
                    break;
                }
                case 'customer.subscription.deleted': {
                    const subscription = event.data.object;
                    console.log(`[BillingService] Subscription deleted: ${subscription.id}, Status: ${subscription.status}`);
                    const user = yield User_1.default.findOne({ stripeSubscriptionId: subscription.id });
                    if (user) {
                        user.subscriptionStatus = 'canceled'; // or subscription.status which should be 'canceled'
                        user.subscriptionTier = 'free';
                        // Optionally clear stripeSubscriptionId and usagePeriodEnd or leave for history
                        // user.stripeSubscriptionId = undefined; 
                        // user.usagePeriodEnd = undefined; 
                        yield user.save();
                        console.log(`[BillingService] User ${user.email} subscription ${subscription.id} marked as canceled.`);
                    }
                    else {
                        console.error(`[BillingService] User not found for Stripe subscription ID: ${subscription.id}`);
                    }
                    break;
                }
                case 'invoice.payment_succeeded': {
                    const invoice = event.data.object;
                    // Check if it's for a subscription
                    if (invoice.subscription) {
                        const subscriptionId = invoice.subscription;
                        const subscription = yield stripe.subscriptions.retrieve(subscriptionId);
                        console.log(`[BillingService] Invoice payment succeeded for subscription: ${subscriptionId}`);
                        const user = yield User_1.default.findOne({ stripeSubscriptionId: subscriptionId });
                        if (user) {
                            user.subscriptionStatus = subscription.status; // Should be 'active'
                            user.subscriptionTier = 'premium'; // Reaffirm premium status
                            const periodEnd = subscription.current_period_end;
                            if (periodEnd && !isNaN(periodEnd)) {
                                user.usagePeriodEnd = new Date(periodEnd * 1000);
                            }
                            else {
                                // Fallback to 30 days from now if current_period_end is not available
                                user.usagePeriodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
                            }
                            yield user.save();
                            console.log(`[BillingService] User ${user.email} subscription ${subscriptionId} renewed. Usage period end: ${user.usagePeriodEnd}`);
                        }
                        else {
                            console.error(`[BillingService] User not found for Stripe subscription ID (from invoice): ${subscriptionId}`);
                        }
                    }
                    else {
                        console.log(`[BillingService] Invoice payment succeeded (not a subscription): ${invoice.id}`);
                        // Handle non-subscription invoice payments if necessary (e.g., for ad-hoc charges)
                    }
                    break;
                }
                case 'invoice.payment_failed': {
                    const invoice = event.data.object;
                    if (invoice.subscription) {
                        const subscriptionId = invoice.subscription;
                        const subscription = yield stripe.subscriptions.retrieve(subscriptionId);
                        console.log(`[BillingService] Invoice payment failed for subscription: ${subscriptionId}, Status: ${subscription.status}`);
                        const user = yield User_1.default.findOne({ stripeSubscriptionId: subscriptionId });
                        if (user) {
                            user.subscriptionStatus = subscription.status; // e.g., 'past_due' or 'unpaid'
                            // Do not immediately set to 'free' here, wait for subscription.deleted or explicit cancellation
                            // user.subscriptionTier = 'free'; // Potentially downgrade access later based on retry logic
                            yield user.save();
                            console.log(`[BillingService] User ${user.email} subscription ${subscriptionId} payment failed. Status: ${user.subscriptionStatus}`);
                            // Here you might trigger dunning emails or in-app notifications.
                        }
                        else {
                            console.error(`[BillingService] User not found for Stripe subscription ID (from failed invoice): ${subscriptionId}`);
                        }
                    }
                    else {
                        console.log(`[BillingService] Invoice payment failed (not a subscription): ${invoice.id}`);
                    }
                    break;
                }
                // TODO: Handle other events like refunds, disputes if necessary
                default:
                    console.log(`[BillingService] Unhandled Stripe webhook event type: ${event.type}`);
            }
        });
    }
    /**
     * Process a billing event (impression, click, conversion)
     */
    processBillingEvent(event) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const ad = yield Ad_1.default.findById(event.adId);
                if (!ad) {
                    throw new Error(`Ad not found: ${event.adId}`);
                }
                // Calculate cost based on billing model
                let cost = 0;
                switch (ad.billingModel) {
                    case 'cpc':
                        if (event.type === 'click' && ad.costPerClick) {
                            cost = ad.costPerClick;
                        }
                        break;
                    case 'cpm':
                        if (event.type === 'impression' && ad.costPerMille) {
                            // CPM is cost per 1000 impressions
                            cost = ad.costPerMille / 1000;
                        }
                        break;
                    case 'daily_budget':
                        // For daily budget, we need to track daily spend separately
                        // This is a simplified version - in production you'd want more sophisticated daily budget tracking
                        if (ad.dailyBudget) {
                            const today = new Date();
                            today.setHours(0, 0, 0, 0);
                            // Calculate today's spend (simplified - you'd want to cache this)
                            const todaySpend = yield this.calculateDailySpend(event.adId, today);
                            if (todaySpend < ad.dailyBudget) {
                                // Distribute daily budget across expected events
                                cost = Math.min(ad.dailyBudget / 1000, ad.dailyBudget - todaySpend); // Rough estimation
                            }
                        }
                        break;
                }
                if (cost > 0) {
                    // Check if ad has sufficient budget
                    if (ad.totalSpent + cost > ad.totalBudget) {
                        console.log(`[BillingService] Ad ${event.adId} exceeded budget. Pausing ad.`);
                        yield this.pauseAdForInsufficientFunds(event.adId);
                        return;
                    }
                    // Update ad spend and metrics
                    const updateData = {
                        $inc: {
                            totalSpent: cost,
                            [`${event.type}s`]: 1 // impressions, clicks, conversions
                        },
                        $push: {
                            billingHistory: {
                                date: event.timestamp,
                                amount: cost,
                                type: 'charge',
                                description: `${event.type} charge`
                            }
                        }
                    };
                    yield Ad_1.default.findByIdAndUpdate(event.adId, updateData);
                    console.log(`[BillingService] Processed ${event.type} for ad ${event.adId}: $${cost / 100}`);
                    // Check if auto-recharge is needed
                    if (ad.autoRecharge && ad.autoRechargeThreshold && ad.autoRechargeAmount) {
                        const remainingBudget = ad.totalBudget - (ad.totalSpent + cost);
                        if (remainingBudget <= ad.autoRechargeThreshold) {
                            yield this.processAutoRecharge(ad);
                        }
                    }
                }
            }
            catch (error) {
                console.error('[BillingService] Error processing billing event:', error);
                throw error;
            }
        });
    }
    /**
     * Calculate daily spend for an ad
     */
    calculateDailySpend(adId, date) {
        return __awaiter(this, void 0, void 0, function* () {
            const ad = yield Ad_1.default.findById(adId);
            if (!ad)
                return 0;
            const startOfDay = new Date(date);
            startOfDay.setHours(0, 0, 0, 0);
            const endOfDay = new Date(date);
            endOfDay.setHours(23, 59, 59, 999);
            // Sum up billing history for today
            const todayCharges = ad.billingHistory.filter(entry => entry.type === 'charge' &&
                entry.date >= startOfDay &&
                entry.date <= endOfDay);
            return todayCharges.reduce((sum, entry) => sum + entry.amount, 0);
        });
    }
    /**
     * Pause ad when budget is exceeded
     */
    pauseAdForInsufficientFunds(adId) {
        return __awaiter(this, void 0, void 0, function* () {
            yield Ad_1.default.findByIdAndUpdate(adId, {
                isActive: false,
                $push: {
                    billingHistory: {
                        date: new Date(),
                        amount: 0,
                        type: 'charge',
                        description: 'Ad paused - budget exceeded'
                    }
                }
            });
            console.log(`[BillingService] Paused ad ${adId} due to insufficient funds`);
        });
    }
    /**
     * Process auto-recharge for an ad
     */
    processAutoRecharge(ad) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                if (!ad.stripeCustomerId || !ad.autoRechargeAmount) {
                    console.warn(`[BillingService] Cannot auto-recharge ad ${ad._id}: missing customer ID or recharge amount`);
                    return;
                }
                // Get customer's default payment method
                const customer = yield stripe.customers.retrieve(ad.stripeCustomerId);
                if (!customer || customer.deleted) {
                    throw new Error('Customer not found');
                }
                // Create payment intent for auto-recharge
                const paymentIntent = yield stripe.paymentIntents.create({
                    amount: ad.autoRechargeAmount,
                    currency: 'usd',
                    customer: ad.stripeCustomerId,
                    confirm: true,
                    metadata: {
                        adId: ad._id,
                        type: 'auto_recharge'
                    },
                    description: `Auto-recharge for ad campaign: ${ad.title}`,
                });
                if (paymentIntent.status === 'succeeded') {
                    // Update ad budget
                    yield Ad_1.default.findByIdAndUpdate(ad._id, {
                        $inc: { totalBudget: ad.autoRechargeAmount },
                        $push: {
                            billingHistory: {
                                date: new Date(),
                                amount: ad.autoRechargeAmount,
                                type: 'charge',
                                description: 'Auto-recharge',
                                stripeChargeId: paymentIntent.id
                            }
                        }
                    });
                    console.log(`[BillingService] Auto-recharged ad ${ad._id} with $${ad.autoRechargeAmount / 100}`);
                }
                else {
                    console.error(`[BillingService] Auto-recharge failed for ad ${ad._id}: ${paymentIntent.status}`);
                }
            }
            catch (error) {
                console.error(`[BillingService] Error processing auto-recharge for ad ${ad._id}:`, error);
            }
        });
    }
    /**
     * Get billing summary for an ad
     */
    getBillingSummary(adId) {
        return __awaiter(this, void 0, void 0, function* () {
            const ad = yield Ad_1.default.findById(adId);
            if (!ad) {
                throw new Error('Ad not found');
            }
            const today = new Date();
            const dailySpend = yield this.calculateDailySpend(adId, today);
            const ctr = ad.impressions > 0 ? (ad.clicks / ad.impressions) * 100 : 0;
            const cpc = ad.clicks > 0 ? ad.totalSpent / ad.clicks : 0;
            const cpm = ad.impressions > 0 ? (ad.totalSpent / ad.impressions) * 1000 : 0;
            return {
                totalSpent: ad.totalSpent,
                remainingBudget: ad.totalBudget - ad.totalSpent,
                impressions: ad.impressions,
                clicks: ad.clicks,
                conversions: ad.conversions || 0,
                ctr: Math.round(ctr * 100) / 100,
                cpc: Math.round(cpc * 100) / 100,
                cpm: Math.round(cpm * 100) / 100,
                dailySpend,
                billingHistory: ad.billingHistory.slice(-20) // Last 20 transactions
            };
        });
    }
    /**
     * Refund an ad campaign
     */
    refundCampaign(adId, reason) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const ad = yield Ad_1.default.findById(adId);
                if (!ad) {
                    throw new Error('Ad not found');
                }
                if (!ad.stripePaymentIntentId) {
                    throw new Error('No payment intent found for this ad');
                }
                // Calculate refund amount (remaining budget)
                const refundAmount = ad.totalBudget - ad.totalSpent;
                if (refundAmount <= 0) {
                    throw new Error('No refund available - budget fully spent');
                }
                // Create refund
                const refund = yield stripe.refunds.create({
                    payment_intent: ad.stripePaymentIntentId,
                    amount: refundAmount,
                    reason: 'requested_by_customer',
                    metadata: {
                        adId: ad._id,
                        reason
                    }
                });
                // Update ad status
                yield Ad_1.default.findByIdAndUpdate(adId, {
                    paymentStatus: 'refunded',
                    isActive: false,
                    $push: {
                        billingHistory: {
                            date: new Date(),
                            amount: refundAmount,
                            type: 'refund',
                            description: `Refund: ${reason}`,
                            stripeChargeId: refund.id
                        }
                    }
                });
                console.log(`[BillingService] Refunded $${refundAmount / 100} for ad ${adId}`);
                return {
                    success: true,
                    sessionId: refund.id
                };
            }
            catch (error) {
                console.error('[BillingService] Error processing refund:', error);
                return {
                    success: false,
                    error: error.message
                };
            }
        });
    }
    /**
     * Setup payment method for auto-billing
     */
    setupPaymentMethod(customerId, paymentMethodId) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                // Attach payment method to customer
                yield stripe.paymentMethods.attach(paymentMethodId, {
                    customer: customerId,
                });
                // Set as default payment method
                yield stripe.customers.update(customerId, {
                    invoice_settings: {
                        default_payment_method: paymentMethodId,
                    },
                });
                console.log(`[BillingService] Setup payment method ${paymentMethodId} for customer ${customerId}`);
                return true;
            }
            catch (error) {
                console.error('[BillingService] Error setting up payment method:', error);
                return false;
            }
        });
    }
}
exports.BillingService = BillingService;
exports.billingService = new BillingService();
