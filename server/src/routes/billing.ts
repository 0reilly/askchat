import express from 'express';
import { billingService } from '../services/billingService';
import AdModel from '../models/Ad';
import { protect, requireAuth } from '../middleware/auth';
import Stripe from 'stripe';
import dotenv from 'dotenv';
import { IUser } from '../models/User';

dotenv.config();

const router = express.Router();

// Enforce Stripe secret via environment
const stripeSecret = process.env.STRIPE_SECRET_KEY || '';
if (!stripeSecret) {
  console.error('[Billing] STRIPE_SECRET_KEY is not set. Set it in your production environment.');
}

const stripe = new Stripe(stripeSecret, { typescript: true });

// Placeholder URLs - replace with your actual frontend routes
const YOUR_DOMAIN = process.env.FRONTEND_URL || 'http://localhost'; // Ensure this is set in your .env

/**
 * Create a Stripe customer for an advertiser
 * POST /api/billing/customer
 */
router.post('/customer', async (req, res) => {
  try {
    const { email, name, metadata } = req.body;
    
    if (!email || !name) {
      return res.status(400).json({ error: 'Email and name are required' });
    }
    
    const customer = await billingService.createCustomer(email, name, metadata);
    
    res.json({
      success: true,
      customerId: customer.id,
      customer: {
        id: customer.id,
        email: customer.email,
        name: customer.name
      }
    });
  } catch (error: any) {
    console.error('[Billing API] Error creating customer:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Create a Stripe Checkout session for ad funding
 * POST /api/billing/create-checkout-session
 */
router.post('/create-checkout-session', protect, requireAuth, async (req, res) => {
  try {
    const { amount, adId } = req.body;
    const userEmail = req.user?.email;
    const ad = await AdModel.findById(adId);
    if (!ad) {
      return res.status(404).json({ error: 'Ad not found' });
    }

    // Use company from ad, or email as a fallback for customer name if req.user.name is not available
    const customerName = ad.company || userEmail;

    if (!amount || !adId || !userEmail) {
      return res.status(400).json({ error: 'Amount, adId, and user authentication are required' });
    }

    if (amount < 100) { // Minimum $1.00 in cents
      return res.status(400).json({ error: 'Minimum payment amount is $1.00' });
    }

    // Ensure a Stripe customer exists for this user, or create one
    let stripeCustomerId = ad.stripeCustomerId;
    if (!stripeCustomerId) {
      const customer = await billingService.createCustomer(userEmail, customerName, { userId: req.user?._id });
      stripeCustomerId = customer.id;
      ad.stripeCustomerId = stripeCustomerId;
      // No need to save ad here, createCheckoutSession will handle it or it can be saved after successful session creation.
    }

    const result = await billingService.createCheckoutSession(
      amount,
      stripeCustomerId!, // Assert non-null as it's created if not present
      adId,
      userEmail,
      ad.title
    );

    if (result.success && result.sessionId) {
      // Update ad with the customerId if it was newly created
      if (!ad.stripeCustomerId) {
          ad.stripeCustomerId = stripeCustomerId;
          await ad.save(); // Save if customer ID was added
      }
      res.json({ success: true, sessionId: result.sessionId });
    } else {
      res.status(400).json({ success: false, error: result.error || 'Failed to create Stripe Checkout session' });
    }
  } catch (error: any) {
    console.error('[Billing API] Error creating Stripe Checkout session:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * Endpoint to confirm payment after redirect from Stripe Checkout
 * GET /api/billing/checkout-payment-confirmation
 * This is an alternative or supplement to webhooks, primarily for immediate UI update.
 */
router.get('/checkout-payment-confirmation', async (req, res) => {
  const sessionId = req.query.session_id as string;
  const paymentStatus = req.query.payment_status as string;
  const adIdFromQuery = req.query.ad_id as string;

  if (!sessionId) {
    return res.status(400).json({ success: false, error: 'Session ID is required.' });
  }

  try {
    if (paymentStatus === 'success') {
      console.log(`[Billing API] Attempting to confirm payment for session: ${sessionId}`);
      const result = await billingService.confirmCheckoutPayment(sessionId);
      if (result.success) {
        // Redirect to a success page or advertiser dashboard with a success message
        // The client should ideally handle this redirect based on its own state.
        // For now, just return success.
        // IMPORTANT: Client URL needs to be in .env
        const clientDashboardUrl = `${process.env.CLIENT_URL || 'http://localhost'}/advertiser-dashboard?payment_confirmed=true&ad_id=${result.adId || adIdFromQuery}`;
        console.log(`[Billing API] Payment confirmed, redirecting to: ${clientDashboardUrl}`);
        return res.redirect(clientDashboardUrl);
      } else {
        // Redirect to a payment failed page or show an error
        const clientErrorUrl = `${process.env.CLIENT_URL || 'http://localhost'}/advertiser-dashboard?payment_failed=true&ad_id=${adIdFromQuery}&error=${encodeURIComponent(result.error || 'Unknown error')}`;
        console.error(`[Billing API] Payment confirmation failed for session ${sessionId}: ${result.error}`);
        return res.redirect(clientErrorUrl);
      }
    } else if (paymentStatus === 'cancelled') {
        const clientCancelledUrl = `${process.env.CLIENT_URL || 'http://localhost'}/advertiser-dashboard?payment_cancelled=true&ad_id=${adIdFromQuery}`;
        console.log(`[Billing API] Payment cancelled for session ${sessionId}.`);
        return res.redirect(clientCancelledUrl);
    } else {
        return res.status(400).json({ success: false, error: 'Invalid payment status.' });
    }
  } catch (error: any) {
    console.error('[Billing API] Error processing payment confirmation:', error);
    const clientErrorUrl = `${process.env.CLIENT_URL || 'http://localhost'}/advertiser-dashboard?payment_failed=true&ad_id=${adIdFromQuery}&error=${encodeURIComponent(error.message || 'Server error')}`;
    return res.redirect(clientErrorUrl);
  }
});

/**
 * Stripe Webhook Endpoint
 * POST /api/billing/stripe-webhook
 */
router.post('/stripe-webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  if (!sig) {
    return res.status(400).send('Webhook Error: Missing stripe-signature header');
  }

  try {
    await billingService.processStripeWebhook(req.body, sig);
    res.json({ received: true });
  } catch (error: any) {
    console.error('[Billing API] Error processing Stripe webhook:', error);
    res.status(400).send(`Webhook Error: ${error.message}`);
  }
});

/**
 * Get billing summary for an ad
 * GET /api/billing/summary/:adId
 */
router.get('/summary/:adId', async (req, res) => {
  try {
    const { adId } = req.params;
    
    const summary = await billingService.getBillingSummary(adId);
    
    res.json({
      success: true,
      summary
    });
  } catch (error: any) {
    console.error('[Billing API] Error getting billing summary:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Setup payment method for auto-billing
 * POST /api/billing/setup-payment-method
 */
router.post('/setup-payment-method', async (req, res) => {
  try {
    const { customerId, paymentMethodId } = req.body;
    
    if (!customerId || !paymentMethodId) {
      return res.status(400).json({ error: 'CustomerId and paymentMethodId are required' });
    }
    
    const success = await billingService.setupPaymentMethod(customerId, paymentMethodId);
    
    if (success) {
      res.json({
        success: true,
        message: 'Payment method setup successfully'
      });
    } else {
      res.status(400).json({
        success: false,
        error: 'Failed to setup payment method'
      });
    }
  } catch (error: any) {
    console.error('[Billing API] Error setting up payment method:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Update auto-recharge settings for an ad
 * POST /api/billing/auto-recharge/:adId
 */
router.post('/auto-recharge/:adId', async (req, res) => {
  try {
    const { adId } = req.params;
    const { autoRecharge, autoRechargeAmount, autoRechargeThreshold } = req.body;
    
    if (autoRecharge && (!autoRechargeAmount || !autoRechargeThreshold)) {
      return res.status(400).json({ 
        error: 'Auto-recharge amount and threshold are required when enabling auto-recharge' 
      });
    }
    
    if (autoRechargeAmount && autoRechargeAmount < 100) {
      return res.status(400).json({ error: 'Minimum auto-recharge amount is $1.00' });
    }
    
    const ad = await AdModel.findByIdAndUpdate(adId, {
      autoRecharge: autoRecharge || false,
      autoRechargeAmount: autoRechargeAmount || undefined,
      autoRechargeThreshold: autoRechargeThreshold || undefined
    }, { new: true });
    
    if (!ad) {
      return res.status(404).json({ error: 'Ad not found' });
    }
    
    res.json({
      success: true,
      message: 'Auto-recharge settings updated',
      settings: {
        autoRecharge: ad.autoRecharge,
        autoRechargeAmount: ad.autoRechargeAmount,
        autoRechargeThreshold: ad.autoRechargeThreshold
      }
    });
  } catch (error: any) {
    console.error('[Billing API] Error updating auto-recharge settings:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Refund an ad campaign
 * POST /api/billing/refund/:adId
 */
router.post('/refund/:adId', protect, requireAuth, async (req, res) => {
  try {
    const { adId } = req.params;
    const { reason } = req.body;
    
    if (!reason) {
      return res.status(400).json({ error: 'Refund reason is required' });
    }
    
    const result = await billingService.refundCampaign(adId, reason);
    
    if (result.success) {
      res.json({
        success: true,
        message: 'Refund processed successfully',
        refundId: result.sessionId
      });
    } else {
      res.status(400).json(result);
    }
  } catch (error: any) {
    console.error('[Billing API] Error processing refund:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Get billing history for an ad
 * GET /api/billing/history/:adId
 */
router.get('/history/:adId', async (req, res) => {
  try {
    const { adId } = req.params;
    const { limit = 50, offset = 0 } = req.query;
    
    const ad = await AdModel.findById(adId);
    if (!ad) {
      return res.status(404).json({ error: 'Ad not found' });
    }
    
    const history = ad.billingHistory
      .sort((a, b) => b.date.getTime() - a.date.getTime()) // Most recent first
      .slice(Number(offset), Number(offset) + Number(limit));
    
    res.json({
      success: true,
      history,
      total: ad.billingHistory.length,
      hasMore: Number(offset) + Number(limit) < ad.billingHistory.length
    });
  } catch (error: any) {
    console.error('[Billing API] Error getting billing history:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Get advertiser's ads with billing info
 * GET /api/billing/ads/:email
 */
router.get('/ads/:email', async (req, res) => {
  try {
    const { email } = req.params;
    
    const ads = await AdModel.find({ contactEmail: email })
      .sort({ createdAt: -1 });
    
    const adsWithBilling = ads.map(ad => ({
      id: ad._id,
      title: ad.title,
      description: ad.description,
      company: ad.company,
      isActive: ad.isActive,
      paymentStatus: ad.paymentStatus,
      approvalStatus: ad.approvalStatus,
      billingModel: ad.billingModel,
      totalBudget: ad.totalBudget,
      totalSpent: ad.totalSpent,
      remainingBudget: ad.totalBudget - ad.totalSpent,
      impressions: ad.impressions,
      clicks: ad.clicks,
      conversions: ad.conversions || 0,
      ctr: ad.impressions > 0 ? ((ad.clicks / ad.impressions) * 100).toFixed(2) : '0.00',
      startDate: ad.startDate,
      endDate: ad.endDate,
      createdAt: ad.createdAt,
      autoRecharge: ad.autoRecharge
    }));
    
    res.json({
      success: true,
      ads: adsWithBilling
    });
  } catch (error: any) {
    console.error('[Billing API] Error getting advertiser ads:', error);
    res.status(500).json({ error: error.message });
  }
});

// Route for creating a checkout session for advertisers
router.post('/create-advertiser-checkout-session', protect, requireAuth, async (req: express.Request, res: express.Response) => {
    const { amount, description, campaignId, currency = 'usd' } = req.body;
    const userId = (req.user as IUser)?._id;

    if (!amount || !description || !campaignId) {
        return res.status(400).json({ error: 'Invalid amount, description, or campaignId.' });
    }

    try {
        const session = await stripe.checkout.sessions.create({
            payment_method_types: ['card'],
            line_items: [
                {
                    price_data: {
                        currency: currency,
                        product_data: {
                            name: `Ad Campaign: ${description}`,
                            metadata: {
                                campaignId: campaignId,
                                userId: userId?.toString(),
                            }
                        },
                        unit_amount: amount, // Amount in cents
                    },
                    quantity: 1,
                },
            ],
            mode: 'payment',
            success_url: `${process.env.FRONTEND_URL || 'http://localhost'}/ad-payment-success?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${process.env.FRONTEND_URL || 'http://localhost'}/ad-payment-cancel`,
            metadata: { // Add metadata to the session itself
                campaignId: campaignId,
                userId: userId?.toString(), // Ensure userId is stored
            },
        });

        res.json({ sessionId: session.id });
    } catch (error: any) {
        console.error('Error creating Stripe advertiser session:', error);
        res.status(500).json({ error: error.message });
    }
});

// Define the new Stripe Price IDs
const PREMIUM_PRICE_IDS = {
  weekly: 'price_1RwDIeASrvMvBFbdTPCXP2nm', // Default
  monthly: 'price_1RwDIeASrvMvBFbdY8dbl153',
  yearly: 'price_1RwDIeASrvMvBFbd0QY7fBvv',
};

/**
 * Create a Stripe Checkout session for a new premium subscription.
 * POST /api/billing/create-premium-checkout-session
 * expects { priceId: 'price_...' } in the body
 */
router.post('/create-premium-checkout-session', protect, requireAuth, async (req, res) => {
    const { priceId } = req.body;
    const user = req.user as IUser; // User is attached by 'protect' middleware

    // Validate that the provided priceId is one of the valid ones
    if (!Object.values(PREMIUM_PRICE_IDS).includes(priceId)) {
        return res.status(400).json({ success: false, error: 'Invalid Price ID provided.' });
    }

    try {
        let stripeCustomerId = user.stripeCustomerId;

        // 1. Get or Create a Stripe Customer
        if (!stripeCustomerId) {
            console.log(`[Billing] No Stripe customer for user ${user._id}, creating one.`);
            const customer = await stripe.customers.create({
                email: user.email,
                metadata: {
                    userId: String(user._id),
                },
            });
            stripeCustomerId = customer.id;
            // Save the new customer ID to the user in the database
            user.stripeCustomerId = stripeCustomerId;
            await user.save();
            console.log(`[Billing] Created and saved Stripe customer ${stripeCustomerId} for user ${user._id}`);
        } else {
            console.log(`[Billing] Found existing Stripe customer ${stripeCustomerId} for user ${user._id}`);
        }

        const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';

        // 2. Create a Stripe Checkout Session
        const session = await stripe.checkout.sessions.create({
            payment_method_types: ['card'],
            mode: 'subscription',
            customer: stripeCustomerId,
            line_items: [
                {
                    price: priceId,
                    quantity: 1,
                },
            ],
            success_url: `${frontendUrl}/?session_id={CHECKOUT_SESSION_ID}&payment_success=true`,
            cancel_url: `${frontendUrl}/payment-cancel`,
            // Pass the user ID in metadata to link the subscription back in the webhook
            subscription_data: {
                metadata: {
                    userId: String(user._id)
                }
            }
        });

        if (!session.url) {
            console.error("[Billing] Stripe session created but missing URL.");
            return res.status(500).json({ success: false, error: 'Could not create a checkout session. Please try again.' });
        }

        // 3. Return the session ID/URL to the client
        res.json({ success: true, sessionId: session.id, url: session.url });

    } catch (error: any) {
        console.error('[Billing API] Error creating premium checkout session:', error);
        res.status(500).json({ success: false, error: 'Server error: ' + error.message });
    }
});

/**
 * Get the configuration for the premium page, including price IDs.
 * GET /api/billing/premium-config
 */
router.get('/premium-config', (req, res) => {
    res.json({
        success: true,
        priceIds: PREMIUM_PRICE_IDS,
        defaultPriceId: PREMIUM_PRICE_IDS.weekly
    });
});

/**
 * Create a Stripe customer portal session for managing subscriptions.
 * POST /api/billing/create-portal-session
 */
router.post('/create-portal-session', protect, requireAuth, async (req, res) => {
    const user = req.user as IUser;

    if (!user.stripeCustomerId) {
        return res.status(400).json({ success: false, error: 'User does not have a Stripe customer ID.' });
    }

    try {
        const portalSession = await stripe.billingPortal.sessions.create({
            customer: user.stripeCustomerId,
            return_url: `${process.env.FRONTEND_URL || 'http://localhost'}/`,
        });
        res.json({ success: true, url: portalSession.url });
    } catch (error: any) {
        console.error('[Billing API] Error creating customer portal session:', error);
        res.status(500).json({ success: false, error: 'Server error: ' + error.message });
    }
});

/**
 * Manually refresh user subscription status from Stripe
 * POST /api/billing/refresh-subscription
 */
router.post('/refresh-subscription', protect, requireAuth, async (req, res) => {
    const user = req.user as IUser;

    if (!user.stripeCustomerId) {
        return res.status(400).json({ success: false, error: 'User does not have a Stripe customer ID.' });
    }

    try {
        console.log(`[Billing API] Refreshing subscription status for user ${user._id} with Stripe customer ${user.stripeCustomerId}`);
        
        // Get all subscriptions for this customer with expanded data
        const subscriptions = await stripe.subscriptions.list({
            customer: user.stripeCustomerId,
            status: 'all',
            limit: 100,
            expand: ['data.default_payment_method', 'data.items.data.price']
        });

        // Log the retrieved subscriptions from Stripe with full details
        console.log('[Billing API] Retrieved Stripe subscriptions:', subscriptions.data.map(sub => {
            const subAny = sub as any;
            return {
                id: sub.id,
                status: sub.status,
                current_period_end: subAny.current_period_end,
                current_period_start: subAny.current_period_start,
                created: sub.created,
                items: sub.items.data.map(item => ({ price_id: item.price.id, amount: item.price.unit_amount })),
                // Log the entire subscription object keys to debug
                allKeys: Object.keys(subAny)
            };
        }));

        const PREMIUM_PRICE_IDS = [
            'price_1RwDIeASrvMvBFbdTPCXP2nm', // weekly
            'price_1RwDIeASrvMvBFbdY8dbl153', // monthly  
            'price_1RwDIeASrvMvBFbd0QY7fBvv', // yearly
        ];

        // Filter premium subscriptions and prioritize by status and recency
        const premiumSubscriptions = subscriptions.data.filter(sub => 
            sub.items.data.some(item => PREMIUM_PRICE_IDS.includes(item.price.id))
        );

        console.log('[Billing API] Found premium subscriptions:', premiumSubscriptions.map(sub => ({
            id: sub.id,
            status: sub.status,
            current_period_end: new Date((sub as any).current_period_end * 1000),
            created: new Date(sub.created * 1000)
        })));

        // Find the best active subscription (prioritize active > trialing, then by most recent)
        const activeSubscription = premiumSubscriptions
            .filter(sub => sub.status === 'active' || sub.status === 'trialing')
            .sort((a, b) => {
                // First priority: active status over trialing
                if (a.status === 'active' && b.status === 'trialing') return -1;
                if (a.status === 'trialing' && b.status === 'active') return 1;
                // Second priority: most recently created
                return b.created - a.created;
            })[0];

        // Log the subscription that was selected
        console.log('[Billing API] Selected active subscription:', activeSubscription ? {
            id: activeSubscription.id,
            status: activeSubscription.status,
            current_period_end: new Date((activeSubscription as any).current_period_end * 1000),
            created: new Date(activeSubscription.created * 1000)
        } : null);

        if (activeSubscription) {
            // Fetch the full subscription details to ensure we have current_period_end
            console.log(`[Billing API] Fetching full details for subscription ${activeSubscription.id}...`);
            const fullSubscription = await stripe.subscriptions.retrieve(activeSubscription.id);
            const fullSubAny = fullSubscription as any;
            
            // Debug: Log the entire subscription object to understand its structure
            console.log(`[Billing API] RAW SUBSCRIPTION OBJECT:`, JSON.stringify(fullSubAny, null, 2));
            console.log(`[Billing API] Full subscription details:`, {
                id: fullSubscription.id,
                status: fullSubscription.status,
                current_period_end: fullSubAny.current_period_end,
                current_period_start: fullSubAny.current_period_start,
                created: fullSubscription.created,
                // Check alternative field names
                billing_cycle_anchor: fullSubAny.billing_cycle_anchor,
                trial_end: fullSubAny.trial_end,
                trial_start: fullSubAny.trial_start,
                // Log all available keys to debug
                allAvailableKeys: Object.keys(fullSubAny).sort()
            });
            
            // Update user with active subscription
            user.stripeSubscriptionId = fullSubscription.id;
            user.subscriptionStatus = fullSubscription.status as IUser['subscriptionStatus'];
            user.subscriptionTier = 'premium';
            
            // Try multiple approaches to get the correct billing period
            let periodEnd = fullSubAny.current_period_end;
            let billingInterval = 'month'; // Default
            let intervalCount = 1; // Default
            
            // Get the price/plan information and current_period_end from subscription items
            if (fullSubscription.items && fullSubscription.items.data && fullSubscription.items.data.length > 0) {
                const subscriptionItem = fullSubscription.items.data[0];
                const price = subscriptionItem.price;
                if (price) {
                    billingInterval = (price as any).recurring?.interval || 'month';
                    intervalCount = (price as any).recurring?.interval_count || 1;
                    console.log(`[Billing API] Subscription billing: ${intervalCount} ${billingInterval}(s)`);
                }
                
                // Get current_period_end from the subscription item (this is where it's actually stored!)
                const itemAny = subscriptionItem as any;
                if (itemAny.current_period_end && !isNaN(itemAny.current_period_end)) {
                    periodEnd = itemAny.current_period_end;
                    console.log(`[Billing API] Found current_period_end in subscription item: ${periodEnd} (${new Date(periodEnd * 1000)})`);
                }
            }
            
            if (!periodEnd || isNaN(periodEnd)) {
                console.log(`[Billing API] current_period_end not available, trying alternative approaches...`);
                
                // Approach 1: Try to get from latest invoice
                if (fullSubAny.latest_invoice) {
                    try {
                        const invoiceId = typeof fullSubAny.latest_invoice === 'string' 
                            ? fullSubAny.latest_invoice 
                            : fullSubAny.latest_invoice.id;
                        
                        console.log(`[Billing API] Fetching latest invoice: ${invoiceId}`);
                        const invoice = await stripe.invoices.retrieve(invoiceId);
                        const invoiceAny = invoice as any;
                        
                        console.log(`[Billing API] Invoice details:`, {
                            id: invoice.id,
                            period_start: invoiceAny.period_start,
                            period_end: invoiceAny.period_end,
                            status: invoice.status,
                            created: invoice.created
                        });
                        
                        periodEnd = invoiceAny.period_end;
                    } catch (invoiceError) {
                        console.error(`[Billing API] Error fetching invoice:`, invoiceError);
                    }
                }
                
                // Approach 2: Calculate from billing cycle anchor and interval
                if ((!periodEnd || isNaN(periodEnd)) && fullSubAny.billing_cycle_anchor) {
                    const anchorTimestamp = fullSubAny.billing_cycle_anchor;
                    const anchorDate = new Date(anchorTimestamp * 1000);
                    console.log(`[Billing API] Using billing cycle anchor: ${anchorDate}`);
                    
                    // Calculate next billing date based on interval
                    let nextBillingDate = new Date(anchorDate);
                    if (billingInterval === 'year') {
                        nextBillingDate.setFullYear(nextBillingDate.getFullYear() + intervalCount);
                    } else if (billingInterval === 'month') {
                        nextBillingDate.setMonth(nextBillingDate.getMonth() + intervalCount);
                    } else if (billingInterval === 'week') {
                        nextBillingDate.setDate(nextBillingDate.getDate() + (7 * intervalCount));
                    } else if (billingInterval === 'day') {
                        nextBillingDate.setDate(nextBillingDate.getDate() + intervalCount);
                    }
                    
                    // Make sure we're in the future
                    const now = new Date();
                    while (nextBillingDate <= now) {
                        if (billingInterval === 'year') {
                            nextBillingDate.setFullYear(nextBillingDate.getFullYear() + intervalCount);
                        } else if (billingInterval === 'month') {
                            nextBillingDate.setMonth(nextBillingDate.getMonth() + intervalCount);
                        } else if (billingInterval === 'week') {
                            nextBillingDate.setDate(nextBillingDate.getDate() + (7 * intervalCount));
                        } else if (billingInterval === 'day') {
                            nextBillingDate.setDate(nextBillingDate.getDate() + intervalCount);
                        }
                    }
                    
                    periodEnd = Math.floor(nextBillingDate.getTime() / 1000);
                    console.log(`[Billing API] Calculated next billing date: ${nextBillingDate} (${periodEnd})`);
                }
                
                // Approach 3: Calculate from subscription start date
                if ((!periodEnd || isNaN(periodEnd)) && fullSubscription.created) {
                    const createdDate = new Date(fullSubscription.created * 1000);
                    console.log(`[Billing API] Calculating from subscription created date: ${createdDate}`);
                    
                    let nextBillingDate = new Date(createdDate);
                    if (billingInterval === 'year') {
                        nextBillingDate.setFullYear(nextBillingDate.getFullYear() + intervalCount);
                    } else if (billingInterval === 'month') {
                        nextBillingDate.setMonth(nextBillingDate.getMonth() + intervalCount);
                    } else {
                        nextBillingDate.setDate(nextBillingDate.getDate() + 30); // Default to 30 days
                    }
                    
                    // Make sure we're in the future
                    const now = new Date();
                    while (nextBillingDate <= now) {
                        if (billingInterval === 'year') {
                            nextBillingDate.setFullYear(nextBillingDate.getFullYear() + intervalCount);
                        } else if (billingInterval === 'month') {
                            nextBillingDate.setMonth(nextBillingDate.getMonth() + intervalCount);
                        } else {
                            nextBillingDate.setDate(nextBillingDate.getDate() + 30);
                        }
                    }
                    
                    periodEnd = Math.floor(nextBillingDate.getTime() / 1000);
                    console.log(`[Billing API] Calculated next billing from creation date: ${nextBillingDate} (${periodEnd})`);
                }
            }
            
            if (periodEnd && !isNaN(periodEnd)) {
                user.usagePeriodEnd = new Date(periodEnd * 1000);
                console.log(`[Billing API] Updated usagePeriodEnd to ${user.usagePeriodEnd} (from period end: ${periodEnd})`);
            } else {
                // Final fallback to 30 days from now
                user.usagePeriodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
                console.log(`[Billing API] Used final fallback usagePeriodEnd: ${user.usagePeriodEnd}`);
            }
            
            await user.save();
            
            console.log(`[Billing API] Found active subscription ${fullSubscription.id} for user ${user._id}, status: ${user.subscriptionStatus}, next billing: ${user.usagePeriodEnd}`);
            res.json({ 
                success: true, 
                message: 'Subscription status updated',
                subscriptionStatus: user.subscriptionStatus,
                subscriptionTier: user.subscriptionTier,
                usagePeriodEnd: user.usagePeriodEnd
            });
        } else {
            // No active premium subscription found - clear subscription data
            user.stripeSubscriptionId = undefined;
            user.subscriptionStatus = undefined;
            user.subscriptionTier = undefined;
            user.usagePeriodEnd = undefined;
            await user.save();
            
            console.log(`[Billing API] No active premium subscription found for user ${user._id}, cleared subscription data`);
            res.json({ 
                success: true, 
                message: 'No active premium subscription found',
                subscriptionStatus: undefined,
                subscriptionTier: undefined,
                usagePeriodEnd: undefined
            });
        }
    } catch (error: any) {
        console.error('[Billing API] Error refreshing subscription status:', error);
        res.status(500).json({ success: false, error: 'Server error: ' + error.message });
    }
});

/**
 * Sync mobile subscription from RevenueCat
 * POST /api/billing/sync-mobile-subscription
 */
router.post('/sync-mobile-subscription', protect, requireAuth, async (req, res) => {
    const { userId, productId, expirationDate, willRenew, customerInfo } = req.body;
    const user = req.user as IUser;

    if (!userId || !productId) {
        return res.status(400).json({ success: false, error: 'UserId and productId are required' });
    }

    // Verify the userId matches the authenticated user
    if (userId !== user._id.toString()) {
        return res.status(403).json({ success: false, error: 'Unauthorized: User ID mismatch' });
    }

    try {
        console.log(`[Billing API] Syncing mobile subscription for user ${userId}, product: ${productId}`);

        // Update user subscription status
        user.subscriptionTier = 'premium';
        user.subscriptionStatus = 'active';
        
        // Set expiration date if provided
        if (expirationDate) {
            user.usagePeriodEnd = new Date(expirationDate);
        } else {
            // Default to 30 days from now for lifetime purchases
            user.usagePeriodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
        }

        // Store RevenueCat customer info for future reference
        if (customerInfo && customerInfo.originalAppUserId) {
            user.revenueCatUserId = customerInfo.originalAppUserId;
        }

        await user.save();

        console.log(`[Billing API] Mobile subscription synced successfully for user ${userId}`);
        res.json({
            success: true,
            message: 'Mobile subscription synced successfully',
            subscriptionStatus: user.subscriptionStatus,
            subscriptionTier: user.subscriptionTier,
            usagePeriodEnd: user.usagePeriodEnd
        });
    } catch (error: any) {
        console.error('[Billing API] Error syncing mobile subscription:', error);
        res.status(500).json({ success: false, error: 'Server error: ' + error.message });
    }
});

export default router; 