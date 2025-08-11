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
exports.requireAuth = exports.protect = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const User_1 = __importDefault(require("../models/User"));
const getJwtSecret = () => {
    const JWT_SECRET = process.env.JWT_SECRET;
    if (!JWT_SECRET) {
        console.error("FATAL ERROR: JWT_SECRET environment variable is not set for auth middleware.");
        process.exit(1);
    }
    return JWT_SECRET;
};
const protect = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    let token;
    let tokenSource = 'none';
    // 1. Check Authorization header 
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        token = req.headers.authorization.split(' ')[1];
        tokenSource = 'header';
    }
    // 2. Else, check cookies
    else if (req.cookies && req.cookies.token) {
        token = req.cookies.token;
        tokenSource = 'cookie';
    }
    // Log token source and existence
    console.log(`[Auth Protect - ${req.method} ${req.path}] Token source: ${tokenSource}. Token present: ${!!token}`);
    // Make sure token exists
    if (!token || token === 'none') {
        console.log(`[Auth Protect - ${req.method} ${req.path}] No valid token found. Proceeding as anonymous.`);
        req.user = null;
        return next();
    }
    try {
        // Verify token
        console.log(`[Auth Protect - ${req.method} ${req.path}] Verifying token from ${tokenSource}...`);
        const decoded = jsonwebtoken_1.default.verify(token, getJwtSecret());
        console.log(`[Auth Protect - ${req.method} ${req.path}] Token decoded. User ID: ${decoded.id}`);
        // Find user by ID 
        console.log(`[Auth Protect - ${req.method} ${req.path}] Finding user by ID: ${decoded.id}...`);
        const user = yield User_1.default.findById(decoded.id).select('-passwordHash');
        if (!user) {
            console.warn(`[Auth Protect - ${req.method} ${req.path}] User not found for token ID: ${decoded.id}. Clearing cookie and returning 401.`);
            res.cookie('token', 'none', { expires: new Date(Date.now() + 5 * 1000), httpOnly: true });
            return res.status(401).json({ success: false, message: 'Not authorized, user not found' });
        }
        // Attach user 
        console.log(`[Auth Protect - ${req.method} ${req.path}] User ${user.email} authenticated successfully.`);
        req.user = user;
        next();
    }
    catch (err) {
        // Handle token errors 
        console.warn(`[Auth Protect - ${req.method} ${req.path}] Token verification FAILED. Error: ${err.name} - ${err.message}`);
        res.cookie('token', 'none', { expires: new Date(Date.now() + 5 * 1000), httpOnly: true });
        return res.status(401).json({ success: false, message: `Not authorized, token failed (${err.name})` });
    }
});
exports.protect = protect;
// Optional: Middleware to specifically require login
const requireAuth = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ success: false, message: 'Authorization required' });
    }
    next();
};
exports.requireAuth = requireAuth;
