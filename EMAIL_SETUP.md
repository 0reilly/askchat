# Email Service Setup Guide

This guide will help you set up an email service for AskChat's automated emails (welcome emails and subscription promotions).

## Recommended: Resend

**Why Resend?**
- Modern, developer-friendly API
- Excellent deliverability
- Simple setup (just one API key)
- Free tier: 3,000 emails/month
- Great documentation and support

### Setup Steps:

1. **Sign up at [resend.com](https://resend.com)**
2. **Get your API key** from the dashboard
3. **Add to your environment**:
   ```bash
   RESEND_API_KEY=re_1234567890abcdef...
   ```

That's it! Resend is the simplest option and highly recommended.

## Alternative Options

### Mailgun (Enterprise-grade)
- **Free tier**: 5,000 emails/month for 3 months
- **Setup**: Requires domain verification
- **Configuration**:
  ```bash
  MAILGUN_API_KEY=key-1234567890abcdef...
  MAILGUN_DOMAIN=yourdomain.com
  MAILGUN_SMTP_USER=postmaster@yourdomain.com
  ```

### Postmark (Transactional specialist)
- **Free tier**: 100 emails/month
- **Best for**: High deliverability requirements
- **Configuration**:
  ```bash
  POSTMARK_API_KEY=12345678-1234-1234-1234-123456789012
  ```

### Brevo (formerly Sendinblue)
- **Free tier**: 300 emails/day
- **Best for**: Marketing + transactional emails
- **Configuration**:
  ```bash
  BREVO_API_KEY=xkeysib-1234567890abcdef...
  BREVO_SMTP_USER=your_username
  ```

### Gmail (Simple)
- **Free tier**: 500 emails/day
- **Setup**: Requires app password
- **Configuration**:
  ```bash
  GMAIL_USER=your_email@gmail.com
  GMAIL_APP_PASSWORD=your_app_password
  ```

### SMTP (Generic)
- **Works with**: Any SMTP provider
- **Configuration**:
  ```bash
  SMTP_HOST=smtp.yourprovider.com
  SMTP_PORT=587
  SMTP_SECURE=false
  SMTP_USER=your_username
  SMTP_PASS=your_password
  ```

## Quick Setup Commands

### For Resend (Recommended):
```bash
# 1. Copy environment template
cp server/env.prod.template server/.env.prod

# 2. Edit and add your Resend API key
echo "RESEND_API_KEY=re_your_api_key_here" >> server/.env.prod

# 3. Deploy
./deploy-production.sh
```

### For Gmail:
```bash
# 1. Copy environment template
cp server/env.prod.template server/.env.prod

# 2. Edit and add your Gmail credentials
echo "GMAIL_USER=your_email@gmail.com" >> server/.env.prod
echo "GMAIL_APP_PASSWORD=your_app_password" >> server/.env.prod

# 3. Deploy
./deploy-production.sh
```

## Testing Email Configuration

After deployment, you can test your email configuration:

```bash
# Check if email service is working
./test-deployment.sh

# View logs to see email activity
docker-compose -f docker-compose.prod.yml logs -f server
```

## Email Templates

The application includes two email templates:

1. **Welcome Email** - Sent when users register
2. **Subscription Email** - Sent when users hit their message limit

Both templates are beautiful HTML emails with:
- Responsive design
- Brand colors and styling
- Clear call-to-action buttons
- Professional formatting

## Troubleshooting

### Common Issues:

1. **Emails not sending**:
   - Check API key is correct
   - Verify domain is verified (for Mailgun)
   - Check logs for error messages

2. **Emails going to spam**:
   - Use a reputable email service (Resend, Mailgun, Postmark)
   - Verify your domain
   - Set up proper SPF/DKIM records

3. **Rate limiting**:
   - Check your email service's sending limits
   - Consider upgrading your plan

### Debug Commands:

```bash
# Check email service logs
docker-compose -f docker-compose.prod.yml logs server | grep -i email

# Test email connection
docker-compose -f docker-compose.prod.yml exec server node -e "
const emailService = require('./dist/services/emailService').emailService;
emailService.testConnection().then(result => {
    console.log('Email test result:', result);
    process.exit(result ? 0 : 1);
}).catch(err => {
    console.error('Email test error:', err);
    process.exit(1);
});
"
```

## Migration from SendGrid

If you're currently using SendGrid and want to switch:

1. **Choose your new provider** (Resend recommended)
2. **Get your new API key**
3. **Update your environment variables**
4. **Redeploy**:
   ```bash
   ./deploy-production.sh
   ```

The application will automatically use the new email service.

## Support

- **Resend**: [docs.resend.com](https://docs.resend.com)
- **Mailgun**: [documentation.mailgun.com](https://documentation.mailgun.com)
- **Postmark**: [postmarkapp.com/docs](https://postmarkapp.com/docs)
- **Brevo**: [developers.brevo.com](https://developers.brevo.com) 