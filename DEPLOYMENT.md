# AskChat Production Deployment Guide

This guide will help you deploy AskChat to production with automated registration emails and usage limits.

## Prerequisites

- Docker and Docker Compose installed
- A domain name (optional but recommended)
- API keys for the required services
- Email service configuration

## Required API Keys

You'll need the following API keys:

1. **OpenRouter API Key** - For AI model access
2. **Anthropic API Key** - For web search and image analysis
3. **Stripe Keys** - For payment processing
4. **Email Service** - For automated emails (Resend, Mailgun, Postmark, Brevo, SMTP, Gmail, or SendGrid)

## Quick Deployment

1. **Clone the repository:**
   ```bash
   git clone <your-repo-url>
   cd askchat-app
   ```

2. **Configure environment variables:**
   ```bash
   cp server/env.prod.template server/.env.prod
   # Edit server/.env.prod with your configuration
   ```

3. **Run the deployment script:**
   ```bash
   ./deploy-production.sh
   ```

## Manual Deployment

If you prefer to deploy manually:

1. **Configure environment variables** in `server/.env.prod`
2. **Build and start containers:**
   ```bash
   docker-compose -f docker-compose.prod.yml up -d --build
   ```

## Environment Configuration

### Required Variables

```bash
# AI Services
OPENROUTER_API_KEY=your_openrouter_api_key
ANTHROPIC_API_KEY=your_anthropic_api_key

# Authentication
JWT_SECRET=your_very_secure_jwt_secret_minimum_32_characters

# Stripe Configuration
STRIPE_SECRET_KEY=your_stripe_secret_key
STRIPE_PUBLISHABLE_KEY=your_stripe_publishable_key
STRIPE_WEBHOOK_SECRET=your_stripe_webhook_secret

# Application URLs
FRONTEND_URL=https://yourdomain.com
```

### Email Configuration (Choose One)

**Option 1: Resend (Recommended)**
```bash
RESEND_API_KEY=your_resend_api_key
```

**Option 2: Mailgun (Enterprise-grade)**
```bash
MAILGUN_API_KEY=your_mailgun_api_key
MAILGUN_DOMAIN=your_mailgun_domain
MAILGUN_SMTP_USER=postmaster@your_mailgun_domain
```

**Option 3: Postmark (Transactional email specialist)**
```bash
POSTMARK_API_KEY=your_postmark_api_key
```

**Option 4: Brevo (formerly Sendinblue - all-in-one)**
```bash
BREVO_API_KEY=your_brevo_api_key
BREVO_SMTP_USER=your_brevo_smtp_user
```

**Option 5: SMTP**
```bash
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
```

**Option 6: Gmail (Simpler)**
```bash
GMAIL_USER=your_email@gmail.com
GMAIL_APP_PASSWORD=your_app_password
```

**Option 7: SendGrid (Legacy)**
```bash
SENDGRID_API_KEY=your_sendgrid_api_key
```

**Email Sender Configuration**
```bash
FROM_EMAIL=noreply@yourdomain.com
FROM_NAME=AskChat
APP_NAME=AskChat
```

## Features Implemented

### 1. Automated Registration Emails

- **Welcome Email**: Sent automatically when users register
- **Subscription Email**: Sent when users hit their message limit
- **Email Templates**: Beautiful HTML emails with branding
- **Multiple Email Providers**: Support for SMTP, Gmail, and SendGrid

### 2. Usage Limits

- **Free Plan**: 10 messages per 12 hours
- **Premium Plan**: Unlimited messages
- **Automatic Tracking**: Usage is tracked per user
- **Limit Enforcement**: Users are blocked when limit is reached
- **Subscription Prompts**: Automatic emails when limits are hit

### 3. Production Ready

- **Docker Containers**: Isolated services
- **Nginx Reverse Proxy**: SSL termination and static file serving
- **MongoDB**: Persistent data storage
- **Health Checks**: Service monitoring
- **Logging**: Comprehensive logging for debugging

## Usage Limit Configuration

The usage limits are configured in `server/src/services/usageService.ts`:

```typescript
private readonly FREE_MESSAGES_LIMIT = 10;
private readonly FREE_PERIOD_HOURS = 12;
```

You can modify these values to change the limits.

## Email Templates

Email templates are located in `server/src/services/emailService.ts`:

- **Welcome Email**: Introduces features and usage limits
- **Subscription Email**: Promotes premium upgrade with benefits

## Monitoring and Management

### View Logs
```bash
# All services
docker-compose -f docker-compose.prod.yml logs -f

# Specific service
docker-compose -f docker-compose.prod.yml logs -f server
```

### Check Status
```bash
docker-compose -f docker-compose.prod.yml ps
```

### Restart Services
```bash
docker-compose -f docker-compose.prod.yml restart
```

### Update and Redeploy
```bash
git pull
./deploy-production.sh
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - User registration (sends welcome email)
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user
- `GET /api/auth/usage` - Get user usage information

### Chat
- `POST /api/chat/stream` - Send message (enforces usage limits)
- `GET /api/chat/history` - Get conversation history

### Billing
- `POST /api/billing/create-premium-checkout-session` - Create subscription
- `POST /api/billing/create-portal-session` - Manage subscription

## Troubleshooting

### Email Issues
1. Check email configuration in `.env.prod`
2. Verify API keys and credentials
3. Check email service logs
4. Test email connection

### Usage Limit Issues
1. Check MongoDB connection
2. Verify user authentication
3. Check usage service logs
4. Reset user usage if needed

### General Issues
1. Check Docker container logs
2. Verify environment variables
3. Check network connectivity
4. Restart services if needed

## Security Considerations

1. **JWT Secret**: Use a strong, unique secret
2. **API Keys**: Keep all API keys secure
3. **HTTPS**: Always use HTTPS in production
4. **Firewall**: Configure firewall rules appropriately
5. **Updates**: Keep dependencies updated

## Scaling Considerations

For high-traffic deployments:

1. **Load Balancing**: Use multiple server instances
2. **Database**: Consider MongoDB Atlas or similar
3. **Caching**: Add Redis for session storage
4. **CDN**: Use CDN for static assets
5. **Monitoring**: Add application monitoring

## Support

For issues or questions:
1. Check the logs first
2. Review this documentation
3. Check the GitHub issues
4. Contact support if needed

## License

This deployment guide is part of the AskChat project. Please refer to the main project license for terms and conditions. 