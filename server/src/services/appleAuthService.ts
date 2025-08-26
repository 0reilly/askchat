import jwt from 'jsonwebtoken';
import axios from 'axios';
import UserModel, { IUser } from '../models/User';

// Removed global jose variable - using dynamic imports instead

interface ApplePublicKey {
  kty: string;
  kid: string;
  use: string;
  alg: string;
  n: string;
  e: string;
}

interface ApplePublicKeys {
  keys: ApplePublicKey[];
}

interface AppleIdTokenPayload {
  iss: string;
  aud: string;
  exp: number;
  iat: number;
  sub: string; // Apple user ID
  c_hash: string;
  email?: string;
  email_verified?: string;
  is_private_email?: string;
  auth_time: number;
  nonce_supported: boolean;
}

class AppleAuthService {
  private applePublicKeys: ApplePublicKey[] = [];
  private lastKeyFetch: number = 0;
  private readonly keyCacheDuration = 24 * 60 * 60 * 1000; // 24 hours
  private readonly appleIssuer = 'https://appleid.apple.com';

  constructor() {
    this.fetchApplePublicKeys();
  }

  private async fetchApplePublicKeys(): Promise<void> {
    try {
      const response = await axios.get<ApplePublicKeys>('https://appleid.apple.com/auth/keys');
      this.applePublicKeys = response.data.keys;
      this.lastKeyFetch = Date.now();
      console.log('[AppleAuthService] Fetched Apple public keys');
    } catch (error) {
      console.error('[AppleAuthService] Error fetching Apple public keys:', error);
      throw new Error('Failed to fetch Apple public keys');
    }
  }

  private async getApplePublicKeys(): Promise<ApplePublicKey[]> {
    // Refresh keys if cache is expired
    if (Date.now() - this.lastKeyFetch > this.keyCacheDuration) {
      await this.fetchApplePublicKeys();
    }
    return this.applePublicKeys;
  }

  private async verifyAppleIdToken(idToken: string): Promise<AppleIdTokenPayload> {
    try {
      // Use jsonwebtoken library instead of jose to avoid ES module issues
      const jwt = require('jsonwebtoken');
      const jwksClient = require('jwks-rsa');
      
      // Decode the JWT payload early to aid debugging (without verification)
      const decodedPayload: any = jwt.decode(idToken) || {};
      if (decodedPayload && typeof decodedPayload === 'object') {
        console.log('[AppleAuthService] Incoming Apple token aud:', decodedPayload.aud);
      }

      // Decode the JWT header to get the key ID
      const decodedHeader = jwt.decode(idToken, { complete: true });
      if (!decodedHeader || typeof decodedHeader === 'string') {
        throw new Error('Invalid JWT token');
      }

      const { kid } = decodedHeader.header;
      
      // Create JWKS client
      const client = jwksClient({
        jwksUri: 'https://appleid.apple.com/auth/keys',
        cache: true,
        cacheMaxEntries: 5,
        cacheMaxAge: 600000, // 10 minutes
      });
      
      // Get the signing key
      const key = await new Promise((resolve, reject) => {
        client.getSigningKey(kid, (err: any, key: any) => {
          if (err) reject(err);
          else resolve(key.publicKey || key.rsaPublicKey);
        });
      });

      // Build allowed audiences from env (supports comma-separated list)
      const envAudList = (process.env.APPLE_CLIENT_IDS || process.env.APPLE_CLIENT_ID || '')
        .split(',')
        .map(v => v.trim())
        .filter(Boolean);

      // In non-production environments, allow Expo Go bundle IDs to enable local testing
      if ((process.env.NODE_ENV || 'development') !== 'production') {
        const expoIds = ['host.exp.Exponent', 'host.expo.exponent'];
        expoIds.forEach(id => { if (!envAudList.includes(id)) envAudList.push(id); });
      }

      console.log('[AppleAuthService] Allowed audiences:', envAudList);

      // Verify the token
      const payload = jwt.verify(idToken, key, {
        issuer: this.appleIssuer,
        audience: envAudList.length > 0 ? envAudList : undefined,
        algorithms: ['RS256']
      });

      return payload as unknown as AppleIdTokenPayload;
    } catch (error) {
      console.error('[AppleAuthService] Error verifying Apple ID token:', error);
      throw new Error('Invalid Apple ID token');
    }
  }

  public async authenticateWithApple(idToken: string): Promise<{ user: IUser; isNewUser: boolean }> {
    try {
      const payload = await this.verifyAppleIdToken(idToken);
      
      // Check if user already exists with this Apple ID
      let user = await UserModel.findOne({ appleId: payload.sub });
      
      if (user) {
        // User exists, update email if provided and different
        if (payload.email && payload.email !== user.appleEmail) {
          user.appleEmail = payload.email;
          await user.save();
        }
        return { user, isNewUser: false };
      }

      // Check if user exists with the same email (if provided)
      if (payload.email) {
        user = await UserModel.findOne({ email: payload.email });
        if (user) {
          // Link existing user to Apple ID
          user.appleId = payload.sub;
          user.appleEmail = payload.email;
          user.authProvider = 'apple';
          await user.save();
          return { user, isNewUser: false };
        }
      }

      // Create new user
      const newUser = await UserModel.create({
        email: payload.email || `apple_${payload.sub}@askchat.local`,
        appleId: payload.sub,
        appleEmail: payload.email,
        authProvider: 'apple',
        subscriptionTier: 'free',
        subscriptionStatus: null
      });

      return { user: newUser, isNewUser: true };
    } catch (error) {
      console.error('[AppleAuthService] Error authenticating with Apple:', error);
      throw error;
    }
  }

  public async linkAppleToExistingUser(userId: string, idToken: string): Promise<IUser> {
    try {
      const payload = await this.verifyAppleIdToken(idToken);
      const user = await UserModel.findById(userId);
      
      if (!user) {
        throw new Error('User not found');
      }

      // Check if Apple ID is already linked to another account
      const existingAppleUser = await UserModel.findOne({ appleId: payload.sub });
      if (existingAppleUser && existingAppleUser._id.toString() !== userId) {
        throw new Error('Apple ID is already linked to another account');
      }

      // Link Apple ID to existing user
      user.appleId = payload.sub;
      user.appleEmail = payload.email;
      user.authProvider = 'apple';
      await user.save();

      return user;
    } catch (error) {
      console.error('[AppleAuthService] Error linking Apple to existing user:', error);
      throw error;
    }
  }
}

export const appleAuthService = new AppleAuthService(); 