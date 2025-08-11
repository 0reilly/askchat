"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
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
exports.appleAuthService = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const axios_1 = __importDefault(require("axios"));
const User_1 = __importDefault(require("../models/User"));
// Dynamic import for jose to handle ES module
let jose;
class AppleAuthService {
    constructor() {
        this.applePublicKeys = [];
        this.lastKeyFetch = 0;
        this.keyCacheDuration = 24 * 60 * 60 * 1000; // 24 hours
        this.appleIssuer = 'https://appleid.apple.com';
        this.fetchApplePublicKeys();
    }
    fetchApplePublicKeys() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const response = yield axios_1.default.get('https://appleid.apple.com/auth/keys');
                this.applePublicKeys = response.data.keys;
                this.lastKeyFetch = Date.now();
                console.log('[AppleAuthService] Fetched Apple public keys');
            }
            catch (error) {
                console.error('[AppleAuthService] Error fetching Apple public keys:', error);
                throw new Error('Failed to fetch Apple public keys');
            }
        });
    }
    getApplePublicKeys() {
        return __awaiter(this, void 0, void 0, function* () {
            // Refresh keys if cache is expired
            if (Date.now() - this.lastKeyFetch > this.keyCacheDuration) {
                yield this.fetchApplePublicKeys();
            }
            return this.applePublicKeys;
        });
    }
    verifyAppleIdToken(idToken) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                // Decode the JWT header to get the key ID
                const decodedHeader = jsonwebtoken_1.default.decode(idToken, { complete: true });
                if (!decodedHeader || typeof decodedHeader === 'string') {
                    throw new Error('Invalid JWT token');
                }
                const { kid } = decodedHeader.header;
                const publicKeys = yield this.getApplePublicKeys();
                const publicKey = publicKeys.find(key => key.kid === kid);
                if (!publicKey) {
                    throw new Error('Apple public key not found');
                }
                // Dynamic import jose if not already loaded
                if (!jose) {
                    jose = yield Promise.resolve().then(() => __importStar(require('jose')));
                }
                // Convert JWK to PEM format
                const jwk = yield jose.importJWK(publicKey);
                // Verify the token
                const { payload } = yield jose.jwtVerify(idToken, jwk, {
                    issuer: this.appleIssuer,
                    audience: process.env.APPLE_CLIENT_ID, // Your app's bundle ID
                    algorithms: ['RS256']
                });
                return payload;
            }
            catch (error) {
                console.error('[AppleAuthService] Error verifying Apple ID token:', error);
                throw new Error('Invalid Apple ID token');
            }
        });
    }
    authenticateWithApple(idToken) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const payload = yield this.verifyAppleIdToken(idToken);
                // Check if user already exists with this Apple ID
                let user = yield User_1.default.findOne({ appleId: payload.sub });
                if (user) {
                    // User exists, update email if provided and different
                    if (payload.email && payload.email !== user.appleEmail) {
                        user.appleEmail = payload.email;
                        yield user.save();
                    }
                    return { user, isNewUser: false };
                }
                // Check if user exists with the same email (if provided)
                if (payload.email) {
                    user = yield User_1.default.findOne({ email: payload.email });
                    if (user) {
                        // Link existing user to Apple ID
                        user.appleId = payload.sub;
                        user.appleEmail = payload.email;
                        user.authProvider = 'apple';
                        yield user.save();
                        return { user, isNewUser: false };
                    }
                }
                // Create new user
                const newUser = yield User_1.default.create({
                    email: payload.email || `apple_${payload.sub}@askchat.local`,
                    appleId: payload.sub,
                    appleEmail: payload.email,
                    authProvider: 'apple',
                    subscriptionTier: 'free',
                    subscriptionStatus: null
                });
                return { user: newUser, isNewUser: true };
            }
            catch (error) {
                console.error('[AppleAuthService] Error authenticating with Apple:', error);
                throw error;
            }
        });
    }
    linkAppleToExistingUser(userId, idToken) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const payload = yield this.verifyAppleIdToken(idToken);
                const user = yield User_1.default.findById(userId);
                if (!user) {
                    throw new Error('User not found');
                }
                // Check if Apple ID is already linked to another account
                const existingAppleUser = yield User_1.default.findOne({ appleId: payload.sub });
                if (existingAppleUser && existingAppleUser._id.toString() !== userId) {
                    throw new Error('Apple ID is already linked to another account');
                }
                // Link Apple ID to existing user
                user.appleId = payload.sub;
                user.appleEmail = payload.email;
                user.authProvider = 'apple';
                yield user.save();
                return user;
            }
            catch (error) {
                console.error('[AppleAuthService] Error linking Apple to existing user:', error);
                throw error;
            }
        });
    }
}
exports.appleAuthService = new AppleAuthService();
