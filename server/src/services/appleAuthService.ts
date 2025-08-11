import jwt from 'jsonwebtoken';
import axios from 'axios';
import UserModel, { IUser } from '../models/User';

// Dynamic import for jose to handle ES module
let jose: any;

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
      // Decode the JWT header to get the key ID
      const decodedHeader = jwt.decode(idToken, { complete: true });
      if (!decodedHeader || typeof decodedHeader === 'string') {
        throw new Error('Invalid JWT token');
      }

      const { kid } = decodedHeader.header;
      const publicKeys = await this.getApplePublicKeys();
      const publicKey = publicKeys.find(key => key.kid === kid);

      if (!publicKey) {
        throw new Error('Apple public key not found');
      }

      // Dynamic import jose if not already loaded
      if (!jose) {
        jose = await import('jose');
      }

      // Convert JWK to PEM format
      const jwk = await jose.importJWK(publicKey);
      
      // Verify the token
      const { payload } = await jose.jwtVerify(idToken, jwk, {
        issuer: this.appleIssuer,
        audience: process.env.APPLE_CLIENT_ID, // Your app's bundle ID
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