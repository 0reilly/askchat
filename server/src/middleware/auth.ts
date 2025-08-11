import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';
import UserModel, { IUser } from '../models/User';

// Extend Express Request interface to include user property
declare global {
  namespace Express {
    interface Request {
      user?: IUser | null; // Make user optional or null initially
    }
  }
}

const getJwtSecret = () => {
  const JWT_SECRET = process.env.JWT_SECRET;
  if (!JWT_SECRET) {
    console.error("FATAL ERROR: JWT_SECRET environment variable is not set for auth middleware.");
    process.exit(1);
  }
  return JWT_SECRET;
};

interface JwtPayload {
    id: string;
}

export const protect = async (req: Request, res: Response, next: NextFunction) => {
  let token;
  let tokenSource = 'none';

  // 1. Check Authorization header 
  if ( req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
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
    const decoded = jwt.verify(token, getJwtSecret()) as JwtPayload;
    console.log(`[Auth Protect - ${req.method} ${req.path}] Token decoded. User ID: ${decoded.id}`);

    // Find user by ID 
    console.log(`[Auth Protect - ${req.method} ${req.path}] Finding user by ID: ${decoded.id}...`);
    const user = await UserModel.findById(decoded.id).select('-passwordHash'); 

    if (!user) {
        console.warn(`[Auth Protect - ${req.method} ${req.path}] User not found for token ID: ${decoded.id}. Clearing cookie and returning 401.`);
        res.cookie('token', 'none', { expires: new Date(Date.now() + 5 * 1000), httpOnly: true }); 
        return res.status(401).json({ success: false, message: 'Not authorized, user not found' }); 
    }

    // Attach user 
    console.log(`[Auth Protect - ${req.method} ${req.path}] User ${user.email} authenticated successfully.`);
    req.user = user; 
    next();

  } catch (err: any) {
    // Handle token errors 
    console.warn(`[Auth Protect - ${req.method} ${req.path}] Token verification FAILED. Error: ${err.name} - ${err.message}`);
    res.cookie('token', 'none', { expires: new Date(Date.now() + 5 * 1000), httpOnly: true }); 
    return res.status(401).json({ success: false, message: `Not authorized, token failed (${err.name})` });
  }
};

// Optional: Middleware to specifically require login
export const requireAuth = (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
        return res.status(401).json({ success: false, message: 'Authorization required' });
    }
    next();
}; 
