import express from 'express';
import jwt from 'jsonwebtoken';
import UserModel, { IUser } from '../models/User';
import dotenv from 'dotenv';
import { protect } from '../middleware/auth';

console.log('--- Loading auth.ts router --- '); // Log file load

dotenv.config(); // Load environment variables

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1d'; // Token expiration
const COOKIE_EXPIRES_IN_DAYS = parseInt(process.env.COOKIE_EXPIRES_IN_DAYS || '1'); // Cookie expiration

if (!JWT_SECRET) {
  console.error("FATAL ERROR: JWT_SECRET environment variable is not set.");
  process.exit(1); 
}

// --- Helper function to generate JWT and set cookie ---
const sendTokenResponse = (user: IUser, statusCode: number, res: express.Response) => {
  // Define SignOptions explicitly
  const signOptions: jwt.SignOptions = {
      expiresIn: JWT_EXPIRES_IN as any // Cast to any to bypass type mismatch
  };
  const token = jwt.sign({ id: user._id }, JWT_SECRET!, signOptions);

  const options = {
    expires: new Date(
      Date.now() + COOKIE_EXPIRES_IN_DAYS * 24 * 60 * 60 * 1000 
    ),
    httpOnly: true, // Cookie cannot be accessed by client-side JS
    secure: process.env.NODE_ENV === 'production', // Only send over HTTPS in production
    sameSite: 'strict' as const // Protect against CSRF
  };

  // Send user data without password
  const userResponse = { _id: user._id, email: user.email }; 

  res
    .status(statusCode)
    .cookie('token', token, options)
    .json({ success: true, token: token, user: userResponse }); 
};

// --- Register User: POST /api/auth/register ---
console.log('Defining POST /register route...'); // Log route definition
router.post('/register', async (req, res, next) => {
  console.log('[ROUTE HANDLER] POST /register hit'); // Log handler execution
  const { email, password } = req.body;

  try {
    // Check if user already exists
    const existingUser = await UserModel.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'Email already registered' });
    }

    // Create user (password will be hashed by pre-save hook)
    const user = await UserModel.create({ email, password });

    sendTokenResponse(user, 201, res); // Send token and user data
  } catch (error: any) {
    console.error("Registration Error:", error);
    // Handle Mongoose validation errors
    if (error.name === 'ValidationError') {
       const messages = Object.values(error.errors).map((val: any) => val.message);
       return res.status(400).json({ success: false, message: messages.join(', ') });
    }
    res.status(500).json({ success: false, message: 'Server Error during registration' }); 
  }
});

// --- Guest User: POST /api/auth/guest ---
console.log('Defining POST /guest route...'); // Log route definition
router.post('/guest', async (req, res, next) => {
  console.log('[ROUTE HANDLER] POST /guest hit'); // Log handler execution
  
  try {
    // Create a guest user with a temporary email
    const guestEmail = `guest_${Date.now()}@askchat.local`;
    const guestPassword = `guest_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    
    const guestUser = await UserModel.create({ 
      email: guestEmail, 
      password: guestPassword,
      isGuest: true // Add this field to identify guest users
    });

    sendTokenResponse(guestUser, 201, res); // Send token and user data
  } catch (error: any) {
    console.error("Guest Registration Error:", error);
    res.status(500).json({ success: false, message: 'Server Error during guest registration' }); 
  }
});

// --- Login User: POST /api/auth/login ---
console.log('Defining POST /login route...'); // Log route definition
router.post('/login', async (req, res, next) => {
  console.log('[ROUTE HANDLER] POST /login hit'); // Log handler execution
  const { email, password } = req.body;

  // Basic validation
  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Please provide email and password' });
  }

  try {
    // Find user by email and explicitly select the password field
    const user = await UserModel.findOne({ email }).select('+password');

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    // Check if password matches
    const isMatch = await user.comparePassword(password);

    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    sendTokenResponse(user, 200, res);
  } catch (error) {
    console.error("Login Error:", error);
    res.status(500).json({ success: false, message: 'Server Error during login' });
  }
});

// --- Logout User: GET /api/auth/logout ---
console.log('Defining GET /logout route...'); // Log route definition
router.get('/logout', (req, res) => {
  console.log('[ROUTE HANDLER] GET /logout hit'); // Log handler execution
  // Clear the cookie by setting an expired date
  res.cookie('token', 'none', {
    expires: new Date(Date.now() + 5 * 1000), // Expire in 5 seconds
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const
  });

  res.status(200).json({ success: true, data: {} });
});

// --- Get Current User: GET /api/auth/me ---
// Apply the protect middleware
console.log('Defining GET /me route...'); // Log route definition
router.get('/me', protect, (req: any, res) => {
  console.log('[ROUTE HANDLER] GET /me hit'); // Log handler execution
  // If middleware passes, req.user should be populated
  if (req.user) {
      // Send back relevant user details
      res.status(200).json({
          success: true,
          user: {
              _id: req.user._id,
              email: req.user.email,
              subscriptionTier: req.user.subscriptionTier,
              subscriptionStatus: req.user.subscriptionStatus,
              usagePeriodEnd: req.user.usagePeriodEnd
          }
      });
  } else {
      // This case should now be handled by the middleware sending 401 if token invalid
      // If no token was sent, middleware allows reaching here with req.user = null
      res.status(401).json({ success: false, message: 'Not authenticated' }); 
  }
});

export default router; 