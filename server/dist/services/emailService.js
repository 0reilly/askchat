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
exports.emailService = void 0;
const nodemailer_1 = __importDefault(require("nodemailer"));
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
class EmailService {
    constructor() {
        this.transporter = null;
        this.initializeTransporter();
    }
    initializeTransporter() {
        const emailConfig = this.getEmailConfig();
        if (emailConfig) {
            this.transporter = nodemailer_1.default.createTransport(emailConfig);
            console.log('[EmailService] Email transporter initialized');
        }
        else {
            console.warn('[EmailService] Email configuration not found - email features will be disabled');
        }
    }
    getEmailConfig() {
        // Allow disabling email in local/dev via env flag
        if (process.env.EMAIL_ENABLED === 'false') {
            console.warn('[EmailService] EMAIL_ENABLED=false - email sending disabled');
            return null;
        }
        // Check for SMTP configuration
        if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
            return {
                host: process.env.SMTP_HOST,
                port: parseInt(process.env.SMTP_PORT || '587'),
                secure: process.env.SMTP_SECURE === 'true',
                auth: {
                    user: process.env.SMTP_USER,
                    pass: process.env.SMTP_PASS
                }
            };
        }
        // Check for Gmail configuration
        if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) {
            return {
                host: 'smtp.gmail.com',
                port: 587,
                secure: false,
                auth: {
                    user: process.env.GMAIL_USER,
                    pass: process.env.GMAIL_APP_PASSWORD
                }
            };
        }
        // Check for Resend configuration
        if (process.env.RESEND_API_KEY) {
            return {
                host: 'smtp.resend.com',
                port: 587,
                secure: false,
                auth: {
                    user: 'resend',
                    pass: process.env.RESEND_API_KEY
                }
            };
        }
        // Check for Mailgun configuration
        if (process.env.MAILGUN_API_KEY && process.env.MAILGUN_DOMAIN) {
            return {
                host: `smtp.mailgun.org`,
                port: 587,
                secure: false,
                auth: {
                    user: process.env.MAILGUN_SMTP_USER || `postmaster@${process.env.MAILGUN_DOMAIN}`,
                    pass: process.env.MAILGUN_API_KEY
                }
            };
        }
        // Check for Postmark configuration
        if (process.env.POSTMARK_API_KEY) {
            return {
                host: 'smtp.postmarkapp.com',
                port: 587,
                secure: false,
                auth: {
                    user: process.env.POSTMARK_API_KEY,
                    pass: process.env.POSTMARK_API_KEY
                }
            };
        }
        // Check for Brevo (Sendinblue) configuration
        if (process.env.BREVO_API_KEY) {
            return {
                host: 'smtp-relay.brevo.com',
                port: 587,
                secure: false,
                auth: {
                    user: process.env.BREVO_SMTP_USER || process.env.BREVO_API_KEY,
                    pass: process.env.BREVO_API_KEY
                }
            };
        }
        // Check for SendGrid configuration (keeping for backward compatibility)
        if (process.env.SENDGRID_API_KEY) {
            return {
                host: 'smtp.sendgrid.net',
                port: 587,
                secure: false,
                auth: {
                    user: 'apikey',
                    pass: process.env.SENDGRID_API_KEY
                }
            };
        }
        return null;
    }
    getWelcomeEmailTemplate(userEmail, userName) {
        const name = userName || userEmail.split('@')[0];
        const appName = process.env.APP_NAME || 'AskChat';
        const appUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
        return {
            subject: `Welcome to ${appName}! 🚀`,
            html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Welcome to ${appName}</title>
          <style>
            body { 
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif; 
              line-height: 1.6; 
              color: #111827; 
              background-color: #ffffff; 
              margin: 0; 
              padding: 20px; 
              -webkit-font-smoothing: antialiased;
              -moz-osx-font-smoothing: grayscale;
            }
            .container { 
              max-width: 600px; 
              margin: 0 auto; 
              background-color: #ffffff; 
              border: 1px solid #e5e7eb; 
              border-radius: 8px; 
              overflow: hidden; 
            }
            .header { 
              background-color: #3b82f6; 
              color: white; 
              padding: 32px 24px; 
              text-align: center; 
              border-bottom: 1px solid #2563eb;
            }
            .header h1 { 
              margin: 0 0 8px 0; 
              font-size: 24px; 
              font-weight: 600; 
            }
            .header p { 
              margin: 0; 
              opacity: 0.9; 
              font-size: 16px; 
            }
            .content { 
              padding: 32px 24px; 
              background-color: #ffffff; 
            }
            .content p { 
              margin: 0 0 16px 0; 
              color: #374151; 
              font-size: 16px; 
            }
            .button { 
              display: inline-block; 
              background-color: #3b82f6; 
              color: white; 
              padding: 12px 24px; 
              text-decoration: none; 
              border-radius: 6px; 
              font-weight: 500; 
              font-size: 14px; 
              margin: 24px 0; 
              transition: background-color 0.2s; 
              border: 1px solid #2563eb;
            }
            .button:hover { 
              background-color: #2563eb; 
            }
            .footer { 
              text-align: center; 
              margin-top: 32px; 
              color: #6b7280; 
              font-size: 14px; 
              padding: 24px; 
              background-color: #f9fafb; 
              border-top: 1px solid #e5e7eb; 
            }
            .footer p { 
              margin: 0 0 8px 0; 
            }
            .logo { 
              font-size: 28px; 
              margin-bottom: 16px; 
            }
            .features { 
              margin: 24px 0; 
              padding: 20px; 
              background-color: #f8fafc; 
              border: 1px solid #e2e8f0; 
              border-radius: 6px; 
            }
            .feature { 
              display: flex; 
              align-items: center; 
              margin-bottom: 12px; 
              font-size: 14px; 
              color: #374151; 
            }
            .feature:last-child { 
              margin-bottom: 0; 
            }
            .feature-icon { 
              margin-right: 12px; 
              font-size: 16px; 
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">🤖</div>
              <h1>Welcome to ${appName}</h1>
              <p>Hi ${name}, your account is ready!</p>
            </div>
            
            <div class="content">
              <p>Welcome to ${appName}! Your account has been successfully created and you're ready to start chatting with AI.</p>
              
              <div class="features">
                <div class="feature">
                  <span class="feature-icon">💬</span>
                  <span>Advanced AI conversations with reasoning</span>
                </div>
                <div class="feature">
                  <span class="feature-icon">🔍</span>
                  <span>Real-time web search integration</span>
                </div>
                <div class="feature">
                  <span class="feature-icon">🎨</span>
                  <span>AI-powered image generation</span>
                </div>
                <div class="feature">
                  <span class="feature-icon">📄</span>
                  <span>Document analysis and processing</span>
                </div>
              </div>
              
              <a href="${appUrl}" class="button">Start Chatting Now</a>
              
              <p style="font-size: 14px; color: #6b7280; margin-top: 24px;">
                You have 10 free messages to explore all features. Upgrade to Premium for unlimited access.
              </p>
            </div>
            
            <div class="footer">
              <p>© 2024 ${appName}. All rights reserved.</p>
              <p>This email was sent to ${userEmail}</p>
            </div>
          </div>
        </body>
        </html>
      `,
            text: `
Welcome to ${appName}! 🚀

Hi ${name},

Welcome to ${appName}! Your account has been successfully created and you're ready to start chatting with AI.

What you can do:
💬 Advanced AI conversations with reasoning
🔍 Real-time web search integration  
🎨 AI-powered image generation
📄 Document analysis and processing

Start chatting now: ${appUrl}

You have 10 free messages to explore all features. Upgrade to Premium for unlimited access.

© 2024 ${appName}. All rights reserved.
      `
        };
    }
    getSubscriptionEmailTemplate(userEmail, userName) {
        const name = userName || userEmail.split('@')[0];
        const appName = process.env.APP_NAME || 'AskChat';
        const appUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
        return {
            subject: `Upgrade to Premium - Unlock Unlimited AI Conversations! 🚀`,
            html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Upgrade to Premium - ${appName}</title>
          <style>
            body { 
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif; 
              line-height: 1.6; 
              color: #111827; 
              background-color: #ffffff; 
              margin: 0; 
              padding: 20px; 
              -webkit-font-smoothing: antialiased;
              -moz-osx-font-smoothing: grayscale;
            }
            .container { 
              max-width: 600px; 
              margin: 0 auto; 
              background-color: #ffffff; 
              border: 1px solid #e5e7eb; 
              border-radius: 8px; 
              overflow: hidden; 
            }
            .header { 
              background-color: #3b82f6; 
              color: white; 
              padding: 32px 24px; 
              text-align: center; 
              border-bottom: 1px solid #2563eb;
            }
            .header h1 { 
              margin: 0 0 8px 0; 
              font-size: 24px; 
              font-weight: 600; 
            }
            .header p { 
              margin: 0; 
              opacity: 0.9; 
              font-size: 16px; 
            }
            .content { 
              padding: 32px 24px; 
              background-color: #ffffff; 
            }
            .content h2 { 
              margin: 0 0 20px 0; 
              font-size: 20px; 
              font-weight: 600; 
              color: #111827; 
            }
            .content p { 
              margin: 0 0 16px 0; 
              color: #374151; 
              font-size: 16px; 
            }
            .button { 
              display: inline-block; 
              background-color: #3b82f6; 
              color: white; 
              padding: 12px 24px; 
              text-decoration: none; 
              border-radius: 6px; 
              font-weight: 500; 
              font-size: 14px; 
              margin: 24px 0; 
              transition: background-color 0.2s; 
              border: 1px solid #2563eb;
            }
            .button:hover { 
              background-color: #2563eb; 
            }
            .footer { 
              text-align: center; 
              margin-top: 32px; 
              color: #6b7280; 
              font-size: 14px; 
              padding: 24px; 
              background-color: #f9fafb; 
              border-top: 1px solid #e5e7eb; 
            }
            .footer p { 
              margin: 0 0 8px 0; 
            }
            .logo { 
              font-size: 28px; 
              margin-bottom: 16px; 
            }
            .feature { 
              margin: 16px 0; 
              padding: 16px; 
              background-color: #f8fafc; 
              border: 1px solid #e2e8f0; 
              border-radius: 6px; 
              border-left: 4px solid #3b82f6; 
            }
            .feature strong { 
              color: #111827; 
              font-weight: 600; 
            }
            .pricing { 
              background-color: #f8fafc; 
              padding: 20px; 
              border: 1px solid #e2e8f0; 
              border-radius: 6px; 
              margin: 24px 0; 
              text-align: center; 
            }
            .pricing h3 { 
              margin: 0 0 16px 0; 
              font-size: 18px; 
              font-weight: 600; 
              color: #111827; 
            }
            .pricing p { 
              margin: 0 0 8px 0; 
              font-size: 14px; 
            }
            .pricing p:last-child { 
              margin-bottom: 0; 
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">🚀</div>
              <h1>Ready for Unlimited AI?</h1>
              <p>Hi ${name}, unlock unlimited conversations!</p>
            </div>
            
            <div class="content">
              <h2>Premium Benefits</h2>
              
              <div class="feature">
                <strong>♾️ Unlimited Messages</strong><br>
                No more limits - chat as much as you want, whenever you want
              </div>
              
              <div class="feature">
                <strong>⚡ Priority Processing</strong><br>
                Faster response times and priority access to new features
              </div>
              
              <div class="feature">
                <strong>🎯 Advanced Tools</strong><br>
                Access to premium AI models and advanced reasoning capabilities
              </div>
              
              <div class="feature">
                <strong>📊 Usage Analytics</strong><br>
                Track your conversation history and usage patterns
              </div>
              
              <div class="feature">
                <strong>🔒 Enhanced Security</strong><br>
                Advanced security features and data protection
              </div>

              <div class="pricing">
                <h3>Simple Pricing</h3>
                <p><strong>Weekly:</strong> $4.99/week</p>
                <p><strong>Monthly:</strong> $14.99/month</p>
                <p><strong>Yearly:</strong> $149.99/year (Save 17%)</p>
              </div>
              
              <a href="${appUrl}/premium" class="button">Upgrade to Premium</a>
              
              <p style="font-size: 14px; color: #6b7280; margin-top: 24px;">
                Questions? Just reply to this email - we're here to help!
              </p>
            </div>
            
            <div class="footer">
              <p>© 2024 ${appName}. All rights reserved.</p>
              <p>This email was sent to ${userEmail}</p>
            </div>
          </div>
        </body>
        </html>
      `,
            text: `
Ready for Unlimited AI? 🚀

Hi ${name},

Upgrade to Premium and unlock unlimited conversations!

Premium Benefits:
♾️ Unlimited Messages - No more limits - chat as much as you want, whenever you want
⚡ Priority Processing - Faster response times and priority access to new features
🎯 Advanced Tools - Access to premium AI models and advanced reasoning capabilities
📊 Usage Analytics - Track your conversation history and usage patterns
🔒 Enhanced Security - Advanced security features and data protection

Simple Pricing:
Weekly: $4.99/week
Monthly: $14.99/month
Yearly: $149.99/year (Save 17%)

Upgrade now: ${appUrl}/premium

Questions? Just reply to this email - we're here to help!

© 2024 ${appName}. All rights reserved.
      `
        };
    }
    sendWelcomeEmail(userEmail, userName) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!this.transporter) {
                console.warn('[EmailService] Cannot send welcome email - transporter not initialized');
                return false;
            }
            try {
                const template = this.getWelcomeEmailTemplate(userEmail, userName);
                const fromEmail = process.env.FROM_EMAIL || process.env.SMTP_USER || process.env.GMAIL_USER || 'noreply@askchat.com';
                const fromName = process.env.FROM_NAME || process.env.APP_NAME || 'AskChat';
                yield this.transporter.sendMail({
                    from: `"${fromName}" <${fromEmail}>`,
                    to: userEmail,
                    subject: template.subject,
                    html: template.html,
                    text: template.text
                });
                console.log(`[EmailService] Welcome email sent to ${userEmail}`);
                return true;
            }
            catch (error) {
                console.error(`[EmailService] Error sending welcome email to ${userEmail}:`, error.message);
                return false;
            }
        });
    }
    sendSubscriptionEmail(userEmail, userName) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!this.transporter) {
                console.warn('[EmailService] Cannot send subscription email - transporter not initialized');
                return false;
            }
            try {
                const template = this.getSubscriptionEmailTemplate(userEmail, userName);
                const fromEmail = process.env.FROM_EMAIL || process.env.SMTP_USER || process.env.GMAIL_USER || 'noreply@askchat.com';
                const fromName = process.env.FROM_NAME || process.env.APP_NAME || 'AskChat';
                yield this.transporter.sendMail({
                    from: `"${fromName}" <${fromEmail}>`,
                    to: userEmail,
                    subject: template.subject,
                    html: template.html,
                    text: template.text
                });
                console.log(`[EmailService] Subscription email sent to ${userEmail}`);
                return true;
            }
            catch (error) {
                console.error(`[EmailService] Error sending subscription email to ${userEmail}:`, error.message);
                return false;
            }
        });
    }
    // Password Reset Email Template
    getPasswordResetEmailTemplate(userEmail, resetToken) {
        const appName = process.env.APP_NAME || 'AskChat';
        const appUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
        const resetUrl = `${appUrl}/reset-password?token=${resetToken}`;
        return {
            subject: `Reset Your ${appName} Password`,
            html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Reset Password - ${appName}</title>
          <style>
            body { 
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif; 
              line-height: 1.6; 
              color: #111827; 
              background-color: #ffffff; 
              margin: 0; 
              padding: 20px; 
              -webkit-font-smoothing: antialiased;
              -moz-osx-font-smoothing: grayscale;
            }
            .container { 
              max-width: 600px; 
              margin: 0 auto; 
              background-color: #ffffff; 
              border: 1px solid #e5e7eb; 
              border-radius: 8px; 
              overflow: hidden; 
            }
            .header { 
              background-color: #3b82f6; 
              color: white; 
              padding: 32px 24px; 
              text-align: center; 
              border-bottom: 1px solid #2563eb;
            }
            .header h1 { 
              margin: 0 0 8px 0; 
              font-size: 24px; 
              font-weight: 600; 
            }
            .header p { 
              margin: 0; 
              opacity: 0.9; 
              font-size: 16px; 
            }
            .content { 
              padding: 32px 24px; 
              background-color: #ffffff; 
            }
            .content p { 
              margin: 0 0 16px 0; 
              color: #374151; 
              font-size: 16px; 
            }
            .button { 
              display: inline-block; 
              background-color: #3b82f6; 
              color: white; 
              padding: 12px 24px; 
              text-decoration: none; 
              border-radius: 6px; 
              font-weight: 500; 
              font-size: 14px; 
              margin: 24px 0; 
              transition: background-color 0.2s; 
              border: 1px solid #2563eb;
            }
            .button:hover { 
              background-color: #2563eb; 
            }
            .footer { 
              text-align: center; 
              margin-top: 32px; 
              color: #6b7280; 
              font-size: 14px; 
              padding: 24px; 
              background-color: #f9fafb; 
              border-top: 1px solid #e5e7eb; 
            }
            .footer p { 
              margin: 0 0 8px 0; 
            }
            .logo { 
              font-size: 28px; 
              margin-bottom: 16px; 
            }
            .warning { 
              background-color: #fef3c7; 
              border: 1px solid #f59e0b; 
              border-radius: 6px; 
              padding: 16px; 
              margin: 24px 0; 
            }
            .warning p { 
              margin: 0; 
              color: #92400e; 
              font-size: 14px; 
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">🔐</div>
              <h1>Reset Your Password</h1>
              <p>We received a request to reset your password</p>
            </div>
            
            <div class="content">
              <p>You requested to reset your password for your ${appName} account. Click the button below to create a new password:</p>
              
              <a href="${resetUrl}" class="button">Reset Password</a>
              
              <div class="warning">
                <p><strong>Security Notice:</strong> This link will expire in 1 hour. If you didn't request this password reset, please ignore this email.</p>
              </div>
              
              <p style="font-size: 14px; color: #6b7280;">
                If the button doesn't work, copy and paste this link into your browser:<br>
                <a href="${resetUrl}" style="color: #3b82f6; word-break: break-all;">${resetUrl}</a>
              </p>
            </div>
            
            <div class="footer">
              <p>© 2024 ${appName}. All rights reserved.</p>
              <p>This email was sent to ${userEmail}</p>
            </div>
          </div>
        </body>
        </html>
      `,
            text: `
Reset Your ${appName} Password

We received a request to reset your password for your ${appName} account.

Click the link below to create a new password:
${resetUrl}

Security Notice: This link will expire in 1 hour. If you didn't request this password reset, please ignore this email.

If the link doesn't work, copy and paste it into your browser.

© 2024 ${appName}. All rights reserved.
      `
        };
    }
    // Subscription Confirmation Email Template
    getSubscriptionConfirmationEmailTemplate(userEmail, userName, plan) {
        const name = userName || userEmail.split('@')[0];
        const appName = process.env.APP_NAME || 'AskChat';
        const appUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
        const planName = plan || 'Premium';
        return {
            subject: `Welcome to ${planName}! Your subscription is active 🎉`,
            html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Subscription Confirmed - ${appName}</title>
          <style>
            body { 
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif; 
              line-height: 1.6; 
              color: #111827; 
              background-color: #ffffff; 
              margin: 0; 
              padding: 20px; 
              -webkit-font-smoothing: antialiased;
              -moz-osx-font-smoothing: grayscale;
            }
            .container { 
              max-width: 600px; 
              margin: 0 auto; 
              background-color: #ffffff; 
              border: 1px solid #e5e7eb; 
              border-radius: 8px; 
              overflow: hidden; 
            }
            .header { 
              background-color: #10b981; 
              color: white; 
              padding: 32px 24px; 
              text-align: center; 
              border-bottom: 1px solid #059669;
            }
            .header h1 { 
              margin: 0 0 8px 0; 
              font-size: 24px; 
              font-weight: 600; 
            }
            .header p { 
              margin: 0; 
              opacity: 0.9; 
              font-size: 16px; 
            }
            .content { 
              padding: 32px 24px; 
              background-color: #ffffff; 
            }
            .content p { 
              margin: 0 0 16px 0; 
              color: #374151; 
              font-size: 16px; 
            }
            .button { 
              display: inline-block; 
              background-color: #10b981; 
              color: white; 
              padding: 12px 24px; 
              text-decoration: none; 
              border-radius: 6px; 
              font-weight: 500; 
              font-size: 14px; 
              margin: 24px 0; 
              transition: background-color 0.2s; 
              border: 1px solid #059669;
            }
            .button:hover { 
              background-color: #059669; 
            }
            .footer { 
              text-align: center; 
              margin-top: 32px; 
              color: #6b7280; 
              font-size: 14px; 
              padding: 24px; 
              background-color: #f9fafb; 
              border-top: 1px solid #e5e7eb; 
            }
            .footer p { 
              margin: 0 0 8px 0; 
            }
            .logo { 
              font-size: 28px; 
              margin-bottom: 16px; 
            }
            .benefits { 
              background-color: #f0fdf4; 
              border: 1px solid #bbf7d0; 
              border-radius: 6px; 
              padding: 20px; 
              margin: 24px 0; 
            }
            .benefit { 
              display: flex; 
              align-items: center; 
              margin-bottom: 12px; 
              font-size: 14px; 
              color: #374151; 
            }
            .benefit:last-child { 
              margin-bottom: 0; 
            }
            .benefit-icon { 
              margin-right: 12px; 
              font-size: 16px; 
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">🎉</div>
              <h1>Welcome to ${planName}!</h1>
              <p>Hi ${name}, your subscription is now active</p>
            </div>
            
            <div class="content">
              <p>Congratulations! Your ${planName} subscription has been successfully activated. You now have unlimited access to all ${appName} features.</p>
              
              <div class="benefits">
                <div class="benefit">
                  <span class="benefit-icon">♾️</span>
                  <span>Unlimited AI conversations</span>
                </div>
                <div class="benefit">
                  <span class="benefit-icon">⚡</span>
                  <span>Priority processing</span>
                </div>
                <div class="benefit">
                  <span class="benefit-icon">🎯</span>
                  <span>Advanced AI models</span>
                </div>
                <div class="benefit">
                  <span class="benefit-icon">📊</span>
                  <span>Usage analytics</span>
                </div>
              </div>
              
              <a href="${appUrl}" class="button">Start Chatting Now</a>
              
              <p style="font-size: 14px; color: #6b7280; margin-top: 24px;">
                You can manage your subscription anytime from your account settings.
              </p>
            </div>
            
            <div class="footer">
              <p>© 2024 ${appName}. All rights reserved.</p>
              <p>This email was sent to ${userEmail}</p>
            </div>
          </div>
        </body>
        </html>
      `,
            text: `
Welcome to ${planName}! 🎉

Hi ${name},

Congratulations! Your ${planName} subscription has been successfully activated. You now have unlimited access to all ${appName} features.

Your benefits:
♾️ Unlimited AI conversations
⚡ Priority processing
🎯 Advanced AI models
📊 Usage analytics

Start chatting now: ${appUrl}

You can manage your subscription anytime from your account settings.

© 2024 ${appName}. All rights reserved.
      `
        };
    }
    // Subscription Renewal Reminder Email Template
    getSubscriptionRenewalReminderEmailTemplate(userEmail, userName, daysUntilRenewal) {
        const name = userName || userEmail.split('@')[0];
        const appName = process.env.APP_NAME || 'AskChat';
        const appUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
        const days = daysUntilRenewal || 7;
        return {
            subject: `Your ${appName} subscription renews in ${days} day${days !== 1 ? 's' : ''}`,
            html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Subscription Renewal Reminder - ${appName}</title>
          <style>
            body { 
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif; 
              line-height: 1.6; 
              color: #111827; 
              background-color: #ffffff; 
              margin: 0; 
              padding: 20px; 
              -webkit-font-smoothing: antialiased;
              -moz-osx-font-smoothing: grayscale;
            }
            .container { 
              max-width: 600px; 
              margin: 0 auto; 
              background-color: #ffffff; 
              border: 1px solid #e5e7eb; 
              border-radius: 8px; 
              overflow: hidden; 
            }
            .header { 
              background-color: #f59e0b; 
              color: white; 
              padding: 32px 24px; 
              text-align: center; 
              border-bottom: 1px solid #d97706;
            }
            .header h1 { 
              margin: 0 0 8px 0; 
              font-size: 24px; 
              font-weight: 600; 
            }
            .header p { 
              margin: 0; 
              opacity: 0.9; 
              font-size: 16px; 
            }
            .content { 
              padding: 32px 24px; 
              background-color: #ffffff; 
            }
            .content p { 
              margin: 0 0 16px 0; 
              color: #374151; 
              font-size: 16px; 
            }
            .button { 
              display: inline-block; 
              background-color: #f59e0b; 
              color: white; 
              padding: 12px 24px; 
              text-decoration: none; 
              border-radius: 6px; 
              font-weight: 500; 
              font-size: 14px; 
              margin: 24px 0; 
              transition: background-color 0.2s; 
              border: 1px solid #d97706;
            }
            .button:hover { 
              background-color: #d97706; 
            }
            .footer { 
              text-align: center; 
              margin-top: 32px; 
              color: #6b7280; 
              font-size: 14px; 
              padding: 24px; 
              background-color: #f9fafb; 
              border-top: 1px solid #e5e7eb; 
            }
            .footer p { 
              margin: 0 0 8px 0; 
            }
            .logo { 
              font-size: 28px; 
              margin-bottom: 16px; 
            }
            .reminder { 
              background-color: #fffbeb; 
              border: 1px solid #fbbf24; 
              border-radius: 6px; 
              padding: 20px; 
              margin: 24px 0; 
            }
            .reminder p { 
              margin: 0; 
              color: #92400e; 
              font-size: 14px; 
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">⏰</div>
              <h1>Subscription Renewal Reminder</h1>
              <p>Hi ${name}, your subscription renews soon</p>
            </div>
            
            <div class="content">
              <p>Your ${appName} Premium subscription will automatically renew in <strong>${days} day${days !== 1 ? 's' : ''}</strong>.</p>
              
              <div class="reminder">
                <p><strong>Next billing date:</strong> ${new Date(Date.now() + days * 24 * 60 * 60 * 1000).toLocaleDateString()}</p>
                <p><strong>Amount:</strong> $14.99/month</p>
              </div>
              
              <p>If you'd like to make any changes to your subscription, you can manage it from your account settings.</p>
              
              <a href="${appUrl}/settings" class="button">Manage Subscription</a>
              
              <p style="font-size: 14px; color: #6b7280; margin-top: 24px;">
                Thank you for being a Premium subscriber! We appreciate your continued support.
              </p>
            </div>
            
            <div class="footer">
              <p>© 2024 ${appName}. All rights reserved.</p>
              <p>This email was sent to ${userEmail}</p>
            </div>
          </div>
        </body>
        </html>
      `,
            text: `
Subscription Renewal Reminder

Hi ${name},

Your ${appName} Premium subscription will automatically renew in ${days} day${days !== 1 ? 's' : ''}.

Next billing date: ${new Date(Date.now() + days * 24 * 60 * 60 * 1000).toLocaleDateString()}
Amount: $14.99/month

If you'd like to make any changes to your subscription, you can manage it from your account settings.

Manage subscription: ${appUrl}/settings

Thank you for being a Premium subscriber! We appreciate your continued support.

© 2024 ${appName}. All rights reserved.
      `
        };
    }
    testConnection() {
        return __awaiter(this, void 0, void 0, function* () {
            if (!this.transporter) {
                console.warn('[EmailService] Cannot test connection - transporter not initialized');
                return false;
            }
            try {
                yield this.transporter.verify();
                console.log('[EmailService] Email connection test successful');
                return true;
            }
            catch (error) {
                console.error('[EmailService] Email connection test failed:', error.message);
                return false;
            }
        });
    }
    // Send Password Reset Email
    sendPasswordResetEmail(userEmail, resetToken) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!this.transporter) {
                console.warn('[EmailService] Cannot send password reset email - transporter not initialized');
                return false;
            }
            try {
                const template = this.getPasswordResetEmailTemplate(userEmail, resetToken);
                const fromEmail = process.env.FROM_EMAIL || process.env.SMTP_USER || process.env.GMAIL_USER || 'noreply@askchat.com';
                const fromName = process.env.FROM_NAME || process.env.APP_NAME || 'AskChat';
                yield this.transporter.sendMail({
                    from: `"${fromName}" <${fromEmail}>`,
                    to: userEmail,
                    subject: template.subject,
                    html: template.html,
                    text: template.text
                });
                console.log(`[EmailService] Password reset email sent to ${userEmail}`);
                return true;
            }
            catch (error) {
                console.error(`[EmailService] Error sending password reset email to ${userEmail}:`, error.message);
                return false;
            }
        });
    }
    // Send Subscription Confirmation Email
    sendSubscriptionConfirmationEmail(userEmail, userName, plan) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!this.transporter) {
                console.warn('[EmailService] Cannot send subscription confirmation email - transporter not initialized');
                return false;
            }
            try {
                const template = this.getSubscriptionConfirmationEmailTemplate(userEmail, userName, plan);
                const fromEmail = process.env.FROM_EMAIL || process.env.SMTP_USER || process.env.GMAIL_USER || 'noreply@askchat.com';
                const fromName = process.env.FROM_NAME || process.env.APP_NAME || 'AskChat';
                yield this.transporter.sendMail({
                    from: `"${fromName}" <${fromEmail}>`,
                    to: userEmail,
                    subject: template.subject,
                    html: template.html,
                    text: template.text
                });
                console.log(`[EmailService] Subscription confirmation email sent to ${userEmail}`);
                return true;
            }
            catch (error) {
                console.error(`[EmailService] Error sending subscription confirmation email to ${userEmail}:`, error.message);
                return false;
            }
        });
    }
    // Send Subscription Renewal Reminder Email
    sendSubscriptionRenewalReminderEmail(userEmail, userName, daysUntilRenewal) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!this.transporter) {
                console.warn('[EmailService] Cannot send subscription renewal reminder email - transporter not initialized');
                return false;
            }
            try {
                const template = this.getSubscriptionRenewalReminderEmailTemplate(userEmail, userName, daysUntilRenewal);
                const fromEmail = process.env.FROM_EMAIL || process.env.SMTP_USER || process.env.GMAIL_USER || 'noreply@askchat.com';
                const fromName = process.env.FROM_NAME || process.env.APP_NAME || 'AskChat';
                yield this.transporter.sendMail({
                    from: `"${fromName}" <${fromEmail}>`,
                    to: userEmail,
                    subject: template.subject,
                    html: template.html,
                    text: template.text
                });
                console.log(`[EmailService] Subscription renewal reminder email sent to ${userEmail}`);
                return true;
            }
            catch (error) {
                console.error(`[EmailService] Error sending subscription renewal reminder email to ${userEmail}:`, error.message);
                return false;
            }
        });
    }
    // Send Automated Email (for onboarding flows)
    sendAutomatedEmail(userEmail, userName, templateName, context) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!this.transporter) {
                console.warn('[EmailService] Cannot send automated email - transporter not initialized');
                return false;
            }
            try {
                const template = this.getAutomatedEmailTemplate(userEmail, userName, templateName, context);
                const fromEmail = process.env.FROM_EMAIL || process.env.SMTP_USER || process.env.GMAIL_USER || 'noreply@askchat.com';
                const fromName = process.env.FROM_NAME || process.env.APP_NAME || 'AskChat';
                yield this.transporter.sendMail({
                    from: `"${fromName}" <${fromEmail}>`,
                    to: userEmail,
                    subject: template.subject,
                    html: template.html,
                    text: template.text
                });
                console.log(`[EmailService] Automated email (${templateName}) sent to ${userEmail}`);
                return true;
            }
            catch (error) {
                console.error(`[EmailService] Error sending automated email (${templateName}) to ${userEmail}:`, error.message);
                return false;
            }
        });
    }
    getAutomatedEmailTemplate(userEmail, userName, templateName, context) {
        const name = userName || userEmail.split('@')[0];
        const appName = process.env.APP_NAME || 'AskChat';
        const appUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
        const messagesUsed = (context === null || context === void 0 ? void 0 : context.messagesUsed) || 0;
        const remainingMessages = 10 - messagesUsed;
        switch (templateName) {
            case 'free-welcome-day1':
                return {
                    subject: '🚀 Welcome to AskChat! Here\'s how to make the most of your 10 free messages',
                    html: `
            <!DOCTYPE html>
            <html>
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
              <title>Welcome to ${appName}</title>
              <style>
                body { 
                  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif; 
                  line-height: 1.6; 
                  color: #111827; 
                  background-color: #ffffff; 
                  margin: 0; 
                  padding: 20px; 
                  -webkit-font-smoothing: antialiased;
                  -moz-osx-font-smoothing: grayscale;
                }
                .container { 
                  max-width: 600px; 
                  margin: 0 auto; 
                  background-color: #ffffff; 
                  border: 1px solid #e5e7eb; 
                  border-radius: 8px; 
                  overflow: hidden; 
                }
                .header { 
                  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                  color: white; 
                  padding: 32px 24px; 
                  text-align: center; 
                }
                .header h1 { 
                  margin: 0 0 8px 0; 
                  font-size: 24px; 
                  font-weight: 600; 
                }
                .header p { 
                  margin: 0; 
                  opacity: 0.9; 
                  font-size: 16px; 
                }
                .content { 
                  padding: 32px 24px; 
                  background-color: #ffffff; 
                }
                .content p { 
                  margin: 0 0 16px 0; 
                  color: #374151; 
                  font-size: 16px; 
                }
                .button { 
                  display: inline-block; 
                  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                  color: white; 
                  padding: 12px 24px; 
                  text-decoration: none; 
                  border-radius: 6px; 
                  font-weight: 500; 
                  font-size: 14px; 
                  margin: 24px 0; 
                  transition: all 0.2s; 
                }
                .button:hover { 
                  transform: translateY(-1px);
                  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
                }
                .footer { 
                  text-align: center; 
                  margin-top: 32px; 
                  color: #6b7280; 
                  font-size: 14px; 
                  padding: 24px; 
                  background-color: #f9fafb; 
                  border-top: 1px solid #e5e7eb; 
                }
                .footer p { 
                  margin: 0 0 8px 0; 
                }
                .logo { 
                  font-size: 28px; 
                  margin-bottom: 16px; 
                }
                .feature-grid {
                  display: grid;
                  grid-template-columns: 1fr 1fr;
                  gap: 16px;
                  margin: 24px 0;
                }
                .feature-card {
                  background: #f8fafc;
                  border: 1px solid #e2e8f0;
                  border-radius: 8px;
                  padding: 16px;
                  text-align: center;
                }
                .feature-icon {
                  font-size: 24px;
                  margin-bottom: 8px;
                }
                .feature-title {
                  font-weight: 600;
                  color: #1f2937;
                  margin-bottom: 4px;
                }
                .feature-desc {
                  font-size: 12px;
                  color: #6b7280;
                }
                .usage-bar {
                  background: #e5e7eb;
                  border-radius: 10px;
                  height: 8px;
                  margin: 16px 0;
                  overflow: hidden;
                }
                .usage-fill {
                  background: linear-gradient(90deg, #10b981, #059669);
                  height: 100%;
                  width: ${(messagesUsed / 10) * 100}%;
                  transition: width 0.3s ease;
                }
              </style>
            </head>
            <body>
              <div class="container">
                <div class="header">
                  <div class="logo">🤖</div>
                  <h1>Welcome to ${appName}!</h1>
                  <p>Hi ${name}, you have 10 free messages to explore AI</p>
                </div>
                
                <div class="content">
                  <p>Welcome to ${appName}! You now have <strong>10 free messages</strong> to explore the power of AI. Here's how to make the most of them:</p>
                  
                  <div class="feature-grid">
                    <div class="feature-card">
                      <div class="feature-icon">💬</div>
                      <div class="feature-title">Smart Conversations</div>
                      <div class="feature-desc">Ask anything, get intelligent responses</div>
                    </div>
                    <div class="feature-card">
                      <div class="feature-icon">🔍</div>
                      <div class="feature-title">Web Search</div>
                      <div class="feature-desc">Get real-time information</div>
                    </div>
                    <div class="feature-card">
                      <div class="feature-icon">🎨</div>
                      <div class="feature-title">Image Generation</div>
                      <div class="feature-desc">Create stunning visuals</div>
                    </div>
                    <div class="feature-card">
                      <div class="feature-icon">📄</div>
                      <div class="feature-title">Document Analysis</div>
                      <div class="feature-desc">Upload and analyze files</div>
                    </div>
                  </div>

                  <div style="background: #f0f9ff; border: 1px solid #0ea5e9; border-radius: 8px; padding: 16px; margin: 24px 0;">
                    <h3 style="margin: 0 0 8px 0; color: #0369a1;">🎯 Pro Tips for Your Free Messages:</h3>
                    <ul style="margin: 0; padding-left: 20px; color: #374151;">
                      <li>Start with a simple question to test the AI</li>
                      <li>Try web search for current information</li>
                      <li>Experiment with image generation</li>
                      <li>Upload a document to see analysis in action</li>
                    </ul>
                  </div>
                  
                  <a href="${appUrl}" class="button">Start Chatting Now</a>
                  
                  <p style="font-size: 14px; color: #6b7280; margin-top: 24px;">
                    <strong>${remainingMessages} messages remaining</strong> • Messages reset every 12 hours • 
                    <a href="${appUrl}/premium" style="color: #3b82f6;">Upgrade to Premium for unlimited access</a>
                  </p>
                </div>
                
                <div class="footer">
                  <p>© 2024 ${appName}. All rights reserved.</p>
                  <p>This email was sent to ${userEmail}</p>
                </div>
              </div>
            </body>
            </html>
          `,
                    text: `
Welcome to ${appName}! 🚀

Hi ${name},

Welcome to ${appName}! You now have 10 free messages to explore the power of AI.

What you can do:
💬 Smart Conversations - Ask anything, get intelligent responses
🔍 Web Search - Get real-time information from the web
🎨 Image Generation - Create stunning visuals with AI
📄 Document Analysis - Upload and analyze files

Pro Tips for Your Free Messages:
• Start with a simple question to test the AI
• Try web search for current information
• Experiment with image generation
• Upload a document to see analysis in action

Start chatting now: ${appUrl}

${remainingMessages} messages remaining • Messages reset every 12 hours
Upgrade to Premium for unlimited access: ${appUrl}/premium

© 2024 ${appName}. All rights reserved.
          `
                };
            case 'free-usage-tips-day3':
                return {
                    subject: '💡 3 powerful ways to use your remaining free messages',
                    html: `
            <!DOCTYPE html>
            <html>
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
              <title>Make the most of your free messages</title>
              <style>
                body { 
                  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif; 
                  line-height: 1.6; 
                  color: #111827; 
                  background-color: #ffffff; 
                  margin: 0; 
                  padding: 20px; 
                  -webkit-font-smoothing: antialiased;
                  -moz-osx-font-smoothing: grayscale;
                }
                .container { 
                  max-width: 600px; 
                  margin: 0 auto; 
                  background-color: #ffffff; 
                  border: 1px solid #e5e7eb; 
                  border-radius: 8px; 
                  overflow: hidden; 
                }
                .header { 
                  background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
                  color: white; 
                  padding: 32px 24px; 
                  text-align: center; 
                }
                .header h1 { 
                  margin: 0 0 8px 0; 
                  font-size: 24px; 
                  font-weight: 600; 
                }
                .header p { 
                  margin: 0; 
                  opacity: 0.9; 
                  font-size: 16px; 
                }
                .content { 
                  padding: 32px 24px; 
                  background-color: #ffffff; 
                }
                .content p { 
                  margin: 0 0 16px 0; 
                  color: #374151; 
                  font-size: 16px; 
                }
                .button { 
                  display: inline-block; 
                  background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
                  color: white; 
                  padding: 12px 24px; 
                  text-decoration: none; 
                  border-radius: 6px; 
                  font-weight: 500; 
                  font-size: 14px; 
                  margin: 24px 0; 
                  transition: all 0.2s; 
                }
                .button:hover { 
                  transform: translateY(-1px);
                  box-shadow: 0 4px 12px rgba(245, 158, 11, 0.4);
                }
                .footer { 
                  text-align: center; 
                  margin-top: 32px; 
                  color: #6b7280; 
                  font-size: 14px; 
                  padding: 24px; 
                  background-color: #f9fafb; 
                  border-top: 1px solid #e5e7eb; 
                }
                .footer p { 
                  margin: 0 0 8px 0; 
                }
                .logo { 
                  font-size: 28px; 
                  margin-bottom: 16px; 
                }
                .tip-card {
                  background: #fffbeb;
                  border: 1px solid #fbbf24;
                  border-radius: 8px;
                  padding: 20px;
                  margin: 16px 0;
                }
                .tip-number {
                  background: #f59e0b;
                  color: white;
                  width: 24px;
                  height: 24px;
                  border-radius: 50%;
                  display: inline-flex;
                  align-items: center;
                  justify-content: center;
                  font-weight: 600;
                  font-size: 12px;
                  margin-right: 12px;
                }
                .tip-title {
                  font-weight: 600;
                  color: #92400e;
                  margin-bottom: 8px;
                }
                .tip-desc {
                  color: #92400e;
                  font-size: 14px;
                }
              </style>
            </head>
            <body>
              <div class="container">
                <div class="header">
                  <div class="logo">💡</div>
                  <h1>Make the most of your free messages!</h1>
                  <p>Hi ${name}, here are 3 powerful ways to use your remaining messages</p>
                </div>
                
                <div class="content">
                  <p>You still have <strong>${remainingMessages} free messages</strong> left! Here are 3 powerful ways to use them:</p>
                  
                  <div class="tip-card">
                    <div style="display: flex; align-items: center; margin-bottom: 12px;">
                      <div class="tip-number">1</div>
                      <div class="tip-title">Research & Analysis</div>
                    </div>
                    <div class="tip-desc">
                      Ask complex questions and get detailed analysis. Try: "Explain quantum computing in simple terms" or "What are the latest trends in AI?"
                    </div>
                  </div>

                  <div class="tip-card">
                    <div style="display: flex; align-items: center; margin-bottom: 12px;">
                      <div class="tip-number">2</div>
                      <div class="tip-title">Creative Projects</div>
                    </div>
                    <div class="tip-desc">
                      Generate images, brainstorm ideas, or get creative writing help. Try: "Create a logo for a coffee shop" or "Write a short story about time travel"
                    </div>
                  </div>

                  <div class="tip-card">
                    <div style="display: flex; align-items: center; margin-bottom: 12px;">
                      <div class="tip-number">3</div>
                      <div class="tip-title">Document Processing</div>
                    </div>
                    <div class="tip-desc">
                      Upload a document and ask AI to summarize, analyze, or extract key information. Perfect for reports, articles, or research papers.
                    </div>
                  </div>
                  
                  <a href="${appUrl}" class="button">Try These Ideas Now</a>
                  
                  <p style="font-size: 14px; color: #6b7280; margin-top: 24px;">
                    <strong>${remainingMessages} messages remaining</strong> • 
                    <a href="${appUrl}/premium" style="color: #f59e0b;">Upgrade to Premium for unlimited access</a>
                  </p>
                </div>
                
                <div class="footer">
                  <p>© 2024 ${appName}. All rights reserved.</p>
                  <p>This email was sent to ${userEmail}</p>
                </div>
              </div>
            </body>
            </html>
          `,
                    text: `
Make the most of your free messages! 💡

Hi ${name},

You still have ${remainingMessages} free messages left! Here are 3 powerful ways to use them:

1. Research & Analysis
Ask complex questions and get detailed analysis. Try: "Explain quantum computing in simple terms" or "What are the latest trends in AI?"

2. Creative Projects
Generate images, brainstorm ideas, or get creative writing help. Try: "Create a logo for a coffee shop" or "Write a short story about time travel"

3. Document Processing
Upload a document and ask AI to summarize, analyze, or extract key information. Perfect for reports, articles, or research papers.

Try these ideas now: ${appUrl}

${remainingMessages} messages remaining
Upgrade to Premium for unlimited access: ${appUrl}/premium

© 2024 ${appName}. All rights reserved.
          `
                };
            case 'free-upgrade-day5':
                return {
                    subject: '🎯 Ready to unlock unlimited AI conversations?',
                    html: `
            <!DOCTYPE html>
            <html>
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
              <title>Upgrade to Premium</title>
              <style>
                body { 
                  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif; 
                  line-height: 1.6; 
                  color: #111827; 
                  background-color: #ffffff; 
                  margin: 0; 
                  padding: 20px; 
                  -webkit-font-smoothing: antialiased;
                  -moz-osx-font-smoothing: grayscale;
                }
                .container { 
                  max-width: 600px; 
                  margin: 0 auto; 
                  background-color: #ffffff; 
                  border: 1px solid #e5e7eb; 
                  border-radius: 8px; 
                  overflow: hidden; 
                }
                .header { 
                  background: linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%);
                  color: white; 
                  padding: 32px 24px; 
                  text-align: center; 
                }
                .header h1 { 
                  margin: 0 0 8px 0; 
                  font-size: 24px; 
                  font-weight: 600; 
                }
                .header p { 
                  margin: 0; 
                  opacity: 0.9; 
                  font-size: 16px; 
                }
                .content { 
                  padding: 32px 24px; 
                  background-color: #ffffff; 
                }
                .content p { 
                  margin: 0 0 16px 0; 
                  color: #374151; 
                  font-size: 16px; 
                }
                .button { 
                  display: inline-block; 
                  background: linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%);
                  color: white; 
                  padding: 12px 24px; 
                  text-decoration: none; 
                  border-radius: 6px; 
                  font-weight: 500; 
                  font-size: 14px; 
                  margin: 24px 0; 
                  transition: all 0.2s; 
                }
                .button:hover { 
                  transform: translateY(-1px);
                  box-shadow: 0 4px 12px rgba(139, 92, 246, 0.4);
                }
                .footer { 
                  text-align: center; 
                  margin-top: 32px; 
                  color: #6b7280; 
                  font-size: 14px; 
                  padding: 24px; 
                  background-color: #f9fafb; 
                  border-top: 1px solid #e5e7eb; 
                }
                .footer p { 
                  margin: 0 0 8px 0; 
                }
                .logo { 
                  font-size: 28px; 
                  margin-bottom: 16px; 
                }
                .benefit-grid {
                  display: grid;
                  grid-template-columns: 1fr 1fr;
                  gap: 16px;
                  margin: 24px 0;
                }
                .benefit-card {
                  background: #faf5ff;
                  border: 1px solid #e9d5ff;
                  border-radius: 8px;
                  padding: 16px;
                  text-align: center;
                }
                .benefit-icon {
                  font-size: 24px;
                  margin-bottom: 8px;
                }
                .benefit-title {
                  font-weight: 600;
                  color: #581c87;
                  margin-bottom: 4px;
                }
                .benefit-desc {
                  font-size: 12px;
                  color: #7c3aed;
                }
                .pricing-card {
                  background: linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%);
                  color: white;
                  border-radius: 8px;
                  padding: 24px;
                  text-align: center;
                  margin: 24px 0;
                }
                .price {
                  font-size: 32px;
                  font-weight: 700;
                  margin-bottom: 8px;
                }
                .price-desc {
                  opacity: 0.9;
                  font-size: 14px;
                }
              </style>
            </head>
            <body>
              <div class="container">
                <div class="header">
                  <div class="logo">🎯</div>
                  <h1>Ready to unlock unlimited AI?</h1>
                  <p>Hi ${name}, you've used ${messagesUsed} messages - time to upgrade!</p>
                </div>
                
                <div class="content">
                  <p>You've already used <strong>${messagesUsed} of your 10 free messages</strong>! Ready to unlock unlimited AI conversations?</p>
                  
                  <div class="pricing-card">
                    <div class="price">$14.99</div>
                    <div class="price-desc">per month • Cancel anytime</div>
                  </div>

                  <div class="benefit-grid">
                    <div class="benefit-card">
                      <div class="benefit-icon">♾️</div>
                      <div class="benefit-title">Unlimited Messages</div>
                      <div class="benefit-desc">No more counting messages</div>
                    </div>
                    <div class="benefit-card">
                      <div class="benefit-icon">🚀</div>
                      <div class="benefit-title">Priority Access</div>
                      <div class="benefit-desc">Faster response times</div>
                    </div>
                    <div class="benefit-card">
                      <div class="benefit-icon">🎨</div>
                      <div class="benefit-title">Advanced Features</div>
                      <div class="benefit-desc">Image generation & more</div>
                    </div>
                    <div class="benefit-card">
                      <div class="benefit-icon">📊</div>
                      <div class="benefit-title">Usage Analytics</div>
                      <div class="benefit-desc">Track your AI usage</div>
                    </div>
                  </div>
                  
                  <a href="${appUrl}/premium" class="button">Upgrade to Premium</a>
                  
                  <p style="font-size: 14px; color: #6b7280; margin-top: 24px;">
                    <strong>${remainingMessages} messages remaining</strong> • 
                    <a href="${appUrl}" style="color: #8b5cf6;">Continue with free plan</a>
                  </p>
                </div>
                
                <div class="footer">
                  <p>© 2024 ${appName}. All rights reserved.</p>
                  <p>This email was sent to ${userEmail}</p>
                </div>
              </div>
            </body>
            </html>
          `,
                    text: `
Ready to unlock unlimited AI? 🎯

Hi ${name},

You've already used ${messagesUsed} of your 10 free messages! Ready to unlock unlimited AI conversations?

Premium Plan: $14.99/month
• Unlimited Messages - No more counting messages
• Priority Access - Faster response times
• Advanced Features - Image generation & more
• Usage Analytics - Track your AI usage

Upgrade to Premium: ${appUrl}/premium

${remainingMessages} messages remaining
Continue with free plan: ${appUrl}

© 2024 ${appName}. All rights reserved.
          `
                };
            case 'premium-welcome-day1':
                return {
                    subject: '🎉 Welcome to Premium! Here\'s your unlimited AI playground',
                    html: `
            <!DOCTYPE html>
            <html>
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
              <title>Welcome to Premium</title>
              <style>
                body { 
                  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif; 
                  line-height: 1.6; 
                  color: #111827; 
                  background-color: #ffffff; 
                  margin: 0; 
                  padding: 20px; 
                  -webkit-font-smoothing: antialiased;
                  -moz-osx-font-smoothing: grayscale;
                }
                .container { 
                  max-width: 600px; 
                  margin: 0 auto; 
                  background-color: #ffffff; 
                  border: 1px solid #e5e7eb; 
                  border-radius: 8px; 
                  overflow: hidden; 
                }
                .header { 
                  background: linear-gradient(135deg, #10b981 0%, #059669 100%);
                  color: white; 
                  padding: 32px 24px; 
                  text-align: center; 
                }
                .header h1 { 
                  margin: 0 0 8px 0; 
                  font-size: 24px; 
                  font-weight: 600; 
                }
                .header p { 
                  margin: 0; 
                  opacity: 0.9; 
                  font-size: 16px; 
                }
                .content { 
                  padding: 32px 24px; 
                  background-color: #ffffff; 
                }
                .content p { 
                  margin: 0 0 16px 0; 
                  color: #374151; 
                  font-size: 16px; 
                }
                .button { 
                  display: inline-block; 
                  background: linear-gradient(135deg, #10b981 0%, #059669 100%);
                  color: white; 
                  padding: 12px 24px; 
                  text-decoration: none; 
                  border-radius: 6px; 
                  font-weight: 500; 
                  font-size: 14px; 
                  margin: 24px 0; 
                  transition: all 0.2s; 
                }
                .button:hover { 
                  transform: translateY(-1px);
                  box-shadow: 0 4px 12px rgba(16, 185, 129, 0.4);
                }
                .footer { 
                  text-align: center; 
                  margin-top: 32px; 
                  color: #6b7280; 
                  font-size: 14px; 
                  padding: 24px; 
                  background-color: #f9fafb; 
                  border-top: 1px solid #e5e7eb; 
                }
                .footer p { 
                  margin: 0 0 8px 0; 
                }
                .logo { 
                  font-size: 28px; 
                  margin-bottom: 16px; 
                }
                .feature-grid {
                  display: grid;
                  grid-template-columns: 1fr 1fr;
                  gap: 16px;
                  margin: 24px 0;
                }
                .feature-card {
                  background: #f0fdf4;
                  border: 1px solid #bbf7d0;
                  border-radius: 8px;
                  padding: 16px;
                  text-align: center;
                }
                .feature-icon {
                  font-size: 24px;
                  margin-bottom: 8px;
                }
                .feature-title {
                  font-weight: 600;
                  color: #166534;
                  margin-bottom: 4px;
                }
                .feature-desc {
                  font-size: 12px;
                  color: #16a34a;
                }
              </style>
            </head>
            <body>
              <div class="container">
                <div class="header">
                  <div class="logo">🎉</div>
                  <h1>Welcome to Premium!</h1>
                  <p>Hi ${name}, you now have unlimited AI power</p>
                </div>
                
                <div class="content">
                  <p>Congratulations! You now have <strong>unlimited access</strong> to all of ${appName}'s premium features. Here's what you can do:</p>
                  
                  <div class="feature-grid">
                    <div class="feature-card">
                      <div class="feature-icon">♾️</div>
                      <div class="feature-title">Unlimited Messages</div>
                      <div class="feature-desc">Chat as much as you want</div>
                    </div>
                    <div class="feature-card">
                      <div class="feature-icon">🔍</div>
                      <div class="feature-title">Web Search</div>
                      <div class="feature-desc">Real-time information</div>
                    </div>
                    <div class="feature-card">
                      <div class="feature-icon">🎨</div>
                      <div class="feature-title">Image Generation</div>
                      <div class="feature-desc">Create stunning visuals</div>
                    </div>
                    <div class="feature-card">
                      <div class="feature-icon">📄</div>
                      <div class="feature-title">Document Analysis</div>
                      <div class="feature-desc">Upload and analyze files</div>
                    </div>
                  </div>

                  <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 16px; margin: 24px 0;">
                    <h3 style="margin: 0 0 8px 0; color: #166534;">🚀 Pro Tips to Get Started:</h3>
                    <ul style="margin: 0; padding-left: 20px; color: #374151;">
                      <li>Try web search for current events and research</li>
                      <li>Generate images for creative projects</li>
                      <li>Upload documents for analysis and summaries</li>
                      <li>Use advanced reasoning for complex problems</li>
                    </ul>
                  </div>
                  
                  <a href="${appUrl}" class="button">Start Exploring Premium Features</a>
                  
                  <p style="font-size: 14px; color: #6b7280; margin-top: 24px;">
                    Need help? Just reply to this email or check out our documentation.
                  </p>
                </div>
                
                <div class="footer">
                  <p>© 2024 ${appName}. All rights reserved.</p>
                  <p>This email was sent to ${userEmail}</p>
                </div>
              </div>
            </body>
            </html>
          `,
                    text: `
Welcome to Premium! 🎉

Hi ${name},

Congratulations! You now have unlimited access to all of ${appName}'s premium features.

What you can do:
♾️ Unlimited Messages - Chat as much as you want
🔍 Web Search - Real-time information from the web
🎨 Image Generation - Create stunning visuals
📄 Document Analysis - Upload and analyze files

Pro Tips to Get Started:
• Try web search for current events and research
• Generate images for creative projects
• Upload documents for analysis and summaries
• Use advanced reasoning for complex problems

Start exploring premium features: ${appUrl}

Need help? Just reply to this email or check out our documentation.

© 2024 ${appName}. All rights reserved.
          `
                };
            default:
                return this.getWelcomeEmailTemplate(userEmail, userName);
        }
    }
}
exports.emailService = new EmailService();
