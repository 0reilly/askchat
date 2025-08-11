# RevenueCat Setup Guide for AskChat Mobile

This guide will help you set up Apple App Store subscriptions using RevenueCat for the AskChat mobile app.

## Prerequisites

1. **Apple Developer Account** - Required for App Store Connect
2. **RevenueCat Account** - Sign up at [revenuecat.com](https://revenuecat.com)
3. **App Store Connect Setup** - Your app must be configured in App Store Connect

## Step 1: RevenueCat Dashboard Setup

### 1.1 Create a New Project
1. Log into your RevenueCat dashboard
2. Click "New Project"
3. Name it "AskChat Mobile"
4. Select your platform (iOS/Android)

### 1.2 Configure Products
1. Go to "Products" in your RevenueCat dashboard
2. Create the following subscription products:

#### Monthly Subscription
- **Product ID**: `askchat_premium_monthly`
- **Type**: Auto-Renewable Subscription
- **Price**: $9.99/month (or your preferred price)

#### Annual Subscription
- **Product ID**: `askchat_premium_annual`
- **Type**: Auto-Renewable Subscription
- **Price**: $99.99/year (or your preferred price)

#### Lifetime Purchase
- **Product ID**: `askchat_premium_lifetime`
- **Type**: Non-Consumable
- **Price**: $299.99 (or your preferred price)

### 1.3 Create Entitlements
1. Go to "Entitlements" in your RevenueCat dashboard
2. Create an entitlement called "premium"
3. Add all your subscription products to this entitlement

### 1.4 Create Offerings
1. Go to "Offerings" in your RevenueCat dashboard
2. Create a "Current" offering
3. Add your products:
   - **Monthly**: `askchat_premium_monthly`
   - **Annual**: `askchat_premium_annual`
   - **Lifetime**: `askchat_premium_lifetime`

## Step 2: App Store Connect Setup

### 2.1 Create In-App Purchases
1. Go to App Store Connect
2. Select your app
3. Go to "Features" > "In-App Purchases"
4. Create the same products as in RevenueCat:
   - `askchat_premium_monthly`
   - `askchat_premium_annual`
   - `askchat_premium_lifetime`

### 2.2 Configure Subscription Groups
1. Create a subscription group called "AskChat Premium"
2. Add your monthly and annual subscriptions to this group
3. Set up subscription levels and pricing

### 2.3 Submit for Review
1. Submit your in-app purchases for App Store review
2. Wait for approval (usually 1-3 days)

## Step 3: Mobile App Configuration

### 3.1 Update API Keys
1. Get your RevenueCat API keys from the dashboard
2. Update `src/services/purchases.ts`:

```typescript
const REVENUECAT_API_KEYS = {
  ios: 'your_ios_api_key_here',
  android: 'your_android_api_key_here',
};
```

### 3.2 Update app.json
**Note**: The `react-native-purchases` package doesn't have a proper Expo config plugin, so we handle configuration in the code instead. No changes needed to `app.json`.

### 3.3 Backend Integration
1. Update your backend to handle mobile purchase verification
2. Add the following endpoints:

```typescript
// POST /billing/verify-mobile-purchase
{
  platform: 'ios' | 'android',
  productId: string,
  transactionId: string,
  receipt: string,
  purchaseToken?: string // For Android
}

// POST /billing/sync-mobile-subscription
{
  userId: string,
  customerInfo: any
}
```

## Step 4: Testing

### 4.1 Sandbox Testing
1. Create sandbox test accounts in App Store Connect
2. Use these accounts to test purchases in development
3. Test all subscription flows:
   - Initial purchase
   - Subscription renewal
   - Subscription cancellation
   - Purchase restoration

### 4.2 Test Scenarios
- [ ] Monthly subscription purchase
- [ ] Annual subscription purchase
- [ ] Lifetime purchase
- [ ] Purchase restoration
- [ ] Subscription cancellation
- [ ] Subscription renewal
- [ ] Receipt validation
- [ ] Backend synchronization

## Step 5: Production Deployment

### 5.1 App Store Submission
1. Ensure all in-app purchases are approved
2. Submit your app for App Store review
3. Include subscription information in your app description

### 5.2 RevenueCat Production
1. Switch to production API keys
2. Configure webhooks for real-time updates
3. Set up analytics and reporting

## Step 6: Monitoring and Analytics

### 6.1 RevenueCat Dashboard
- Monitor subscription metrics
- Track conversion rates
- Analyze churn and retention

### 6.2 App Store Connect
- Monitor sales and trends
- Track subscription performance
- Review customer feedback

## Troubleshooting

### Common Issues

1. **Products not loading**
   - Check API keys are correct
   - Verify products are approved in App Store Connect
   - Ensure products are added to RevenueCat offerings

2. **Purchase failures**
   - Check sandbox test accounts are valid
   - Verify receipt validation on backend
   - Check network connectivity

3. **Subscription not syncing**
   - Verify backend endpoints are working
   - Check user authentication
   - Ensure proper error handling

### Debug Mode
Enable debug logging in development:

```typescript
if (__DEV__) {
  Purchases.setLogLevel(Purchases.LOG_LEVEL.DEBUG);
}
```

## RevenueCat vs Superwall

### RevenueCat (Recommended)
- **Pros**: 
  - Easy integration
  - Comprehensive analytics
  - Good documentation
  - Cross-platform support
- **Cons**: 
  - Monthly fees
  - Limited customization

### Superwall
- **Pros**: 
  - Advanced paywall customization
  - A/B testing capabilities
  - Better conversion optimization
- **Cons**: 
  - More complex setup
  - Higher learning curve
  - More expensive

## Next Steps

1. **Implement webhooks** for real-time subscription updates
2. **Add analytics** to track conversion rates
3. **Set up A/B testing** for paywall optimization
4. **Implement subscription management** in the app
5. **Add promotional offers** and trials

## Support

- [RevenueCat Documentation](https://docs.revenuecat.com/)
- [Apple In-App Purchase Guide](https://developer.apple.com/in-app-purchase/)
- [React Native Purchases](https://github.com/RevenueCat/react-native-purchases)

## Security Notes

- Never store API keys in client-side code in production
- Always validate receipts on your backend
- Implement proper error handling for failed purchases
- Use secure communication for all API calls 