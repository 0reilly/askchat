import Purchases, { PurchasesOffering, PurchasesPackage, CustomerInfo } from 'react-native-purchases';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// RevenueCat API Keys - Replace with your actual keys
const REVENUECAT_API_KEYS = {
  ios: 'app122237dbd7', // ✅ iOS key configured
  android: 'your_android_api_key_here', // ❌ Need to add Android key
};

export interface SubscriptionProduct {
  id: string;
  title: string;
  description: string;
  price: string;
  priceAmount: number;
  currency: string;
  period: string;
  package: PurchasesPackage;
}

class PurchasesService {
  private isInitialized = false;

  async initialize(userId?: string) {
    if (this.isInitialized) return;

    try {
      // Configure RevenueCat with proper error handling
      const apiKey = Platform.OS === 'ios' ? REVENUECAT_API_KEYS.ios : REVENUECAT_API_KEYS.android;
      
      if (!apiKey || apiKey === 'your_ios_api_key_here' || apiKey === 'your_android_api_key_here') {
        console.warn('RevenueCat API keys not configured. Skipping initialization.');
        this.isInitialized = true;
        return;
      }

      await Purchases.configure({
        apiKey,
        appUserID: userId, // Optional: Set user ID for server-side receipt validation
      });

      // Enable debug logs in development
      if (__DEV__) {
        Purchases.setLogLevel(Purchases.LOG_LEVEL.DEBUG);
      }

      this.isInitialized = true;
      console.log('RevenueCat initialized successfully');
    } catch (error) {
      console.error('Failed to initialize RevenueCat:', error);
      // Don't throw error, just mark as initialized to prevent retries
      this.isInitialized = true;
    }
  }

  async getOfferings(): Promise<SubscriptionProduct[]> {
    try {
      // Check if RevenueCat is properly configured
      if (!this.isInitialized) {
        throw new Error('RevenueCat not initialized');
      }

      console.log('Fetching offerings from RevenueCat...');
      const offerings = await Purchases.getOfferings();
      
      console.log('RevenueCat offerings:', offerings);
      
      if (!offerings.current) {
        console.warn('No current offering available in RevenueCat');
        throw new Error('No current offering available');
      }

      const products = this.formatOffering(offerings.current);
      console.log('Formatted products:', products);
      return products;
    } catch (error) {
      console.error('Failed to get offerings:', error);
      console.log('Falling back to mock offerings');
      // Return mock data for development when RevenueCat is not configured
      return this.getMockOfferings();
    }
  }

  private getMockOfferings(): SubscriptionProduct[] {
    return [
      {
        id: 'weekly_premium',
        title: 'AskChat Premium Weekly',
        description: 'Unlimited AI conversations and premium features',
        price: '$5.00',
        priceAmount: 5.00,
        currency: 'USD',
        period: 'week',
        package: null as any,
      },
      {
        id: 'monthly_premium',
        title: 'AskChat Premium Monthly',
        description: 'Unlimited AI conversations and premium features',
        price: '$10.00',
        priceAmount: 10.00,
        currency: 'USD',
        period: 'month',
        package: null as any,
      },
      {
        id: 'annual_premium',
        title: 'AskChat Premium Annual',
        description: 'Unlimited AI conversations and premium features',
        price: '$60.00',
        priceAmount: 60.00,
        currency: 'USD',
        period: 'year',
        package: null as any,
      },
      {
        id: '$rc_weekly',
        title: 'AskChat Premium Weekly',
        description: 'Unlimited AI conversations and premium features',
        price: '$5.00',
        priceAmount: 5.00,
        currency: 'USD',
        period: 'week',
        package: null as any,
      },
    ];
  }

  private formatOffering(offering: PurchasesOffering): SubscriptionProduct[] {
    const products: SubscriptionProduct[] = [];

    // Add all available packages from the offering
    offering.availablePackages.forEach(pkg => {
      const product = pkg.product;
      let period = 'month'; // Default
      
      // Determine period from product identifier or package type
      if (product.identifier.includes('annual') || product.identifier.includes('yearly')) {
        period = 'year';
      } else if (product.identifier.includes('weekly')) {
        period = 'week';
      } else if (product.identifier.includes('monthly')) {
        period = 'month';
      } else if (product.identifier.includes('lifetime')) {
        period = 'lifetime';
      }
      
      products.push(this.formatPackage(pkg, period));
    });

    return products;
  }

  private formatPackage(pkg: PurchasesPackage, period: string): SubscriptionProduct {
    const product = pkg.product;
    
    return {
      id: product.identifier,
      title: product.title,
      description: product.description,
      price: product.priceString,
      priceAmount: product.price,
      currency: product.currencyCode,
      period,
      package: pkg,
    };
  }

  async purchasePackage(pkg: PurchasesPackage): Promise<CustomerInfo> {
    try {
      // Check if RevenueCat is properly configured
      if (!this.isInitialized || !pkg) {
        throw new Error('RevenueCat not configured. Please set up your API keys.');
      }

      const { customerInfo } = await Purchases.purchasePackage(pkg);
      
      // In development/preview mode, RevenueCat may not grant entitlements properly
      // Check if purchase was successful or if we're in preview mode
      if (customerInfo.entitlements.active['premium']) {
        console.log('Purchase successful! User has premium access.');
        return customerInfo;
      } else if (__DEV__) {
        // In development mode, simulate successful purchase
        console.log('Development mode: Simulating successful purchase');
        return customerInfo; // Return customerInfo even without entitlements for testing
      } else {
        throw new Error('Purchase completed but premium access not granted');
      }
    } catch (error: any) {
      if (error.userCancelled) {
        throw new Error('Purchase was cancelled by user');
      }
      
      // In development mode with preview API, handle the "no effect" error gracefully
      if (__DEV__ && error.message?.includes('Preview API mode')) {
        console.log('Development mode: Preview API detected, simulating successful purchase');
        // Return a mock customer info for development testing
        return {
          entitlements: {
            active: {
              premium: {
                isActive: true,
                willRenew: true,
                productIdentifier: pkg?.product?.identifier || 'mock_product',
                expirationDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
              }
            }
          }
        } as any;
      }
      
      console.error('Purchase failed:', error);
      throw error;
    }
  }

  async restorePurchases(): Promise<CustomerInfo> {
    try {
      const customerInfo = await Purchases.restorePurchases();
      
      if (customerInfo.entitlements.active['premium']) {
        console.log('Purchases restored! User has premium access.');
      } else {
        console.log('No active premium subscription found.');
      }
      
      return customerInfo;
    } catch (error) {
      console.error('Failed to restore purchases:', error);
      throw error;
    }
  }

  async getCustomerInfo(): Promise<CustomerInfo> {
    try {
      return await Purchases.getCustomerInfo();
    } catch (error) {
      console.error('Failed to get customer info:', error);
      throw error;
    }
  }

  async isPremiumUser(): Promise<boolean> {
    try {
      const customerInfo = await this.getCustomerInfo();
      return !!customerInfo.entitlements.active['premium'];
    } catch (error) {
      console.error('Failed to check premium status:', error);
      return false;
    }
  }

  async getActiveSubscription(): Promise<{
    isActive: boolean;
    productId?: string;
    expirationDate?: Date;
    willRenew?: boolean;
  }> {
    try {
      const customerInfo = await this.getCustomerInfo();
      const premiumEntitlement = customerInfo.entitlements.active['premium'];
      
      if (!premiumEntitlement) {
        return { isActive: false };
      }

      return {
        isActive: true,
        productId: premiumEntitlement.productIdentifier,
        expirationDate: premiumEntitlement.expirationDate ? new Date(premiumEntitlement.expirationDate) : undefined,
        willRenew: premiumEntitlement.willRenew,
      };
    } catch (error) {
      console.error('Failed to get active subscription:', error);
      return { isActive: false };
    }
  }

  async setUserID(userId: string) {
    try {
      await Purchases.logIn(userId);
      console.log('User ID set successfully');
    } catch (error) {
      console.error('Failed to set user ID:', error);
      throw error;
    }
  }

  async logout() {
    try {
      await Purchases.logOut();
      console.log('RevenueCat logout successful');
    } catch (error) {
      console.error('Failed to logout from RevenueCat:', error);
    }
  }

  async syncMobileSubscription(userId: string, customerInfo: CustomerInfo): Promise<void> {
    try {
      // Get the active subscription info
      const subscription = await this.getActiveSubscription();
      
      if (!subscription.isActive) {
        console.log('No active subscription to sync');
        return;
      }

      // Sync with backend
      const response = await fetch('/api/billing/sync-mobile-subscription', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await AsyncStorage.getItem('token')}`,
        },
        body: JSON.stringify({
          userId,
          productId: subscription.productId,
          expirationDate: subscription.expirationDate,
          willRenew: subscription.willRenew,
          customerInfo: customerInfo,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to sync subscription with backend');
      }

      console.log('Mobile subscription synced successfully');
    } catch (error) {
      console.error('Failed to sync mobile subscription:', error);
      // Don't throw error to avoid breaking the purchase flow
    }
  }
}

export const purchasesService = new PurchasesService(); 