import express from 'express';
import jwt from 'jsonwebtoken';
import UserModel, { IUser } from '../models/User';
import dotenv from 'dotenv';
import { protect } from '../middleware/auth';
import { emailService } from '../services/emailService';
import { usageService } from '../services/usageService';
import { subscriptionReminderService } from '../services/subscriptionReminderService';
import { emailAutomationService } from '../services/emailAutomationService';
import { appleAuthService } from '../services/appleAuthService';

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

    // Send welcome email (don't wait for it to complete)
    emailService.sendWelcomeEmail(user.email).catch(error => {
      console.error('[Auth] Error sending welcome email:', error);
    });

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

// --- Get User Usage: GET /api/auth/usage ---
console.log('Defining GET /usage route...'); // Log route definition
router.get('/usage', protect, async (req: any, res) => {
  console.log('[ROUTE HANDLER] GET /usage hit'); // Log handler execution
  
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Not authenticated' });
    }

    const usageInfo = await usageService.getUserUsage(userId.toString());
    
    res.status(200).json({
      success: true,
      usageInfo
    });
  } catch (error: any) {
    console.error("Usage Error:", error);
    res.status(500).json({ success: false, message: 'Server Error getting usage info' });
  }
});

// --- Test Email Integration: POST /api/auth/test-email ---
console.log('Defining POST /test-email route...'); // Log route definition
router.post('/test-email', async (req, res) => {
  console.log('[ROUTE HANDLER] POST /test-email hit'); // Log handler execution
  const { email, testType = 'welcome' } = req.body;

  if (!email) {
    return res.status(400).json({ success: false, message: 'Email is required' });
  }

  try {
    let result = false;
    let message = '';

    // Test email connection first
    const connectionTest = await emailService.testConnection();
    if (!connectionTest) {
      return res.status(500).json({ 
        success: false, 
        message: 'Email service connection failed. Check your email configuration.' 
      });
    }

    // Send test email based on type
    switch (testType) {
      case 'welcome':
        result = await emailService.sendWelcomeEmail(email);
        message = result ? 'Welcome email sent successfully' : 'Failed to send welcome email';
        break;
      case 'subscription':
        result = await emailService.sendSubscriptionEmail(email);
        message = result ? 'Subscription email sent successfully' : 'Failed to send subscription email';
        break;
      case 'password-reset':
        result = await emailService.sendPasswordResetEmail(email, 'test-reset-token-123');
        message = result ? 'Password reset email sent successfully' : 'Failed to send password reset email';
        break;
      case 'subscription-confirmation':
        result = await emailService.sendSubscriptionConfirmationEmail(email, undefined, 'Premium');
        message = result ? 'Subscription confirmation email sent successfully' : 'Failed to send subscription confirmation email';
        break;
      case 'subscription-renewal':
        result = await emailService.sendSubscriptionRenewalReminderEmail(email, undefined, 7);
        message = result ? 'Subscription renewal reminder email sent successfully' : 'Failed to send subscription renewal reminder email';
        break;
      default:
        return res.status(400).json({ success: false, message: 'Invalid test type. Use "welcome", "subscription", "password-reset", "subscription-confirmation", or "subscription-renewal"' });
    }

    res.status(result ? 200 : 500).json({ 
      success: result, 
      message,
      connectionTest: true
    });
  } catch (error: any) {
    console.error("Email Test Error:", error);
    res.status(500).json({ 
      success: false, 
      message: 'Server Error during email test',
      error: error.message 
    });
  }
});

// --- Test Subscription Reminder: POST /api/auth/test-reminder ---
console.log('Defining POST /test-reminder route...'); // Log route definition
router.post('/test-reminder', async (req, res) => {
  console.log('[ROUTE HANDLER] POST /test-reminder hit'); // Log handler execution
  const { email, daysBefore = 7 } = req.body;

  if (!email) {
    return res.status(400).json({ success: false, message: 'Email is required' });
  }

  try {
    const result = await subscriptionReminderService.sendTestReminder(email, daysBefore);
    
    res.status(result ? 200 : 500).json({ 
      success: result, 
      message: result ? 'Test renewal reminder sent successfully' : 'Failed to send test renewal reminder'
    });
  } catch (error: any) {
    console.error("Test Reminder Error:", error);
    res.status(500).json({ 
      success: false, 
      message: 'Server Error during test reminder',
      error: error.message 
    });
  }
});

// --- Get Renewal Reminder Service Status: GET /api/auth/reminder-status ---
router.get('/reminder-status', async (req, res) => {
  try {
    const status = subscriptionReminderService.getStatus();
    res.json({ success: true, status });
  } catch (error: any) {
    console.error("Reminder Status Error:", error);
    res.status(500).json({ 
      success: false, 
      message: 'Server Error getting reminder status',
      error: error.message 
    });
  }
});

// --- Update Renewal Reminder Configuration: PUT /api/auth/reminder-config ---
router.put('/reminder-config', async (req, res) => {
  const { daysBeforeRenewal, enabled, maxRetries, retryDelayMinutes, timezone, sendTime } = req.body;

  try {
    const config: any = {};
    if (daysBeforeRenewal !== undefined) config.daysBeforeRenewal = daysBeforeRenewal;
    if (enabled !== undefined) config.enabled = enabled;
    if (maxRetries !== undefined) config.maxRetries = maxRetries;
    if (retryDelayMinutes !== undefined) config.retryDelayMinutes = retryDelayMinutes;
    if (timezone !== undefined) config.timezone = timezone;
    if (sendTime !== undefined) config.sendTime = sendTime;

    subscriptionReminderService.updateConfig(config);
    
    res.json({ 
      success: true, 
      message: 'Renewal reminder configuration updated successfully',
      status: subscriptionReminderService.getStatus()
    });
  } catch (error: any) {
    console.error("Reminder Config Error:", error);
    res.status(500).json({ 
      success: false, 
      message: 'Server Error updating reminder configuration',
      error: error.message 
    });
  }
});

// --- Manually Trigger Renewal Reminder Check: POST /api/auth/trigger-reminders ---
router.post('/trigger-reminders', async (req, res) => {
  try {
    await subscriptionReminderService.triggerManualCheck();
    res.json({ 
      success: true, 
      message: 'Manual renewal reminder check triggered successfully'
    });
  } catch (error: any) {
    console.error("Trigger Reminders Error:", error);
    res.status(500).json({ 
      success: false, 
      message: 'Server Error triggering reminder check',
      error: error.message 
    });
  }
});

// --- Email Automation Service Endpoints ---

// Get Email Automation Status: GET /api/auth/email-automation-status
router.get('/email-automation-status', async (req, res) => {
  try {
    const status = emailAutomationService.getStatus();
    res.json({ success: true, status });
  } catch (error: any) {
    console.error("Email Automation Status Error:", error);
    res.status(500).json({ 
      success: false, 
      message: 'Server Error getting email automation status',
      error: error.message 
    });
  }
});

// Test Email Flow: POST /api/auth/test-email-flow
router.post('/test-email-flow', async (req, res) => {
  const { email, flowId, emailDay } = req.body;

  if (!email || !flowId || !emailDay) {
    return res.status(400).json({ 
      success: false, 
      message: 'Email, flowId, and emailDay are required' 
    });
  }

  try {
    const result = await emailAutomationService.sendTestFlowEmail(email, flowId, emailDay);
    
    res.status(result ? 200 : 500).json({ 
      success: result, 
      message: result ? 'Test email flow sent successfully' : 'Failed to send test email flow'
    });
  } catch (error: any) {
    console.error("Test Email Flow Error:", error);
    res.status(500).json({ 
      success: false, 
      message: 'Server Error during test email flow',
      error: error.message 
    });
  }
});

// Trigger Email Automation: POST /api/auth/trigger-email-automation
router.post('/trigger-email-automation', async (req, res) => {
  try {
    await emailAutomationService.triggerManualProcessing();
    res.json({ 
      success: true, 
      message: 'Manual email automation processing triggered successfully'
    });
  } catch (error: any) {
    console.error("Trigger Email Automation Error:", error);
    res.status(500).json({ 
      success: false, 
      message: 'Server Error triggering email automation',
      error: error.message 
    });
  }
});

// --- Apple Sign-In Endpoints ---

// Apple Sign-In: POST /api/auth/apple
router.post('/apple', async (req, res) => {
  console.log('[ROUTE HANDLER] POST /apple hit');
  const { idToken } = req.body;

  if (!idToken) {
    return res.status(400).json({ success: false, message: 'Apple ID token is required' });
  }

  try {
    const { user, isNewUser } = await appleAuthService.authenticateWithApple(idToken);

    // Send welcome email for new users (don't wait for it to complete)
    if (isNewUser) {
      emailService.sendWelcomeEmail(user.email).catch(error => {
        console.error('[Auth] Error sending welcome email:', error);
      });
    }

    sendTokenResponse(user, 200, res);
  } catch (error: any) {
    console.error("Apple Sign-In Error:", error);
    res.status(401).json({ 
      success: false, 
      message: 'Apple Sign-In failed',
      error: error.message 
    });
  }
});

// Link Apple ID to existing account: POST /api/auth/link-apple
router.post('/link-apple', protect, async (req, res) => {
  console.log('[ROUTE HANDLER] POST /link-apple hit');
  const { idToken } = req.body;
  const userId = (req as any).user.id;

  if (!idToken) {
    return res.status(400).json({ success: false, message: 'Apple ID token is required' });
  }

  try {
    const user = await appleAuthService.linkAppleToExistingUser(userId, idToken);
    res.json({ 
      success: true, 
      message: 'Apple ID linked successfully',
      user: { _id: user._id, email: user.email, authProvider: user.authProvider }
    });
  } catch (error: any) {
    console.error("Link Apple Error:", error);
    res.status(400).json({ 
      success: false, 
      message: 'Failed to link Apple ID',
      error: error.message 
    });
  }
});

// Exchange Apple authorization code for ID token: POST /api/auth/apple/exchange
router.post('/apple/exchange', async (req, res) => {
  console.log('[ROUTE HANDLER] POST /apple/exchange hit');
  const { code, state } = req.body;

  if (!code) {
    return res.status(400).json({ success: false, message: 'Authorization code is required' });
  }

  try {
    // Exchange authorization code for ID token
    const tokenResponse = await fetch('https://appleid.apple.com/auth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.APPLE_CLIENT_ID!,
        client_secret: process.env.APPLE_CLIENT_SECRET!,
        code,
        grant_type: 'authorization_code',
        redirect_uri: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/auth/apple/callback`
      })
    });

    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok) {
      console.error('Apple token exchange error:', tokenData);
      return res.status(400).json({ 
        success: false, 
        message: 'Failed to exchange authorization code' 
      });
    }

    const { id_token } = tokenData;

    if (!id_token) {
      return res.status(400).json({ 
        success: false, 
        message: 'No ID token received from Apple' 
      });
    }

    // Authenticate with the ID token
    const { user, isNewUser } = await appleAuthService.authenticateWithApple(id_token);

    // Send welcome email for new users
    if (isNewUser) {
      emailService.sendWelcomeEmail(user.email).catch(error => {
        console.error('[Auth] Error sending welcome email:', error);
      });
    }

    sendTokenResponse(user, 200, res);
  } catch (error: any) {
    console.error("Apple Exchange Error:", error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to complete Apple Sign-In',
      error: error.message 
    });
  }
});

export default router; 