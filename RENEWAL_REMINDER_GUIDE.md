# Renewal Reminder System Guide

## Overview

The renewal reminder system automatically sends email notifications to premium subscribers before their subscription renews. This helps reduce churn by giving users advance notice of upcoming charges and allowing them to manage their subscription if needed.

## How It Works

### 1. **Automated Scheduling**
- Runs daily at a configurable time (default: 9:00 AM UTC)
- Uses cron jobs for reliable scheduling
- Configurable timezone support

### 2. **Multiple Reminder Intervals**
- Default: Sends reminders 7, 3, and 1 day before renewal
- Configurable intervals (e.g., 14, 7, 3, 1 days)
- Each interval sends a unique email with appropriate messaging

### 3. **Duplicate Prevention**
- Tracks `lastRenewalReminderSent` to avoid sending multiple reminders
- Only sends one reminder per renewal cycle per interval
- Maintains reminder history for audit purposes

### 4. **Retry Logic**
- Configurable retry attempts (default: 3)
- Configurable retry delay (default: 30 minutes)
- Comprehensive error logging

## Configuration

### Default Settings
```javascript
{
  daysBeforeRenewal: [7, 3, 1],
  enabled: true,
  maxRetries: 3,
  retryDelayMinutes: 30,
  timezone: 'UTC',
  sendTime: '09:00'
}
```

### Configuration Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `daysBeforeRenewal` | number[] | [7, 3, 1] | Days before renewal to send reminders |
| `enabled` | boolean | true | Enable/disable the service |
| `maxRetries` | number | 3 | Maximum retry attempts for failed emails |
| `retryDelayMinutes` | number | 30 | Minutes to wait between retry attempts |
| `timezone` | string | 'UTC' | Timezone for scheduling (e.g., 'America/New_York') |
| `sendTime` | string | '09:00' | Daily execution time (HH:mm format) |

## API Endpoints

### 1. **Test Reminder Email**
```http
POST /api/auth/test-reminder
Content-Type: application/json

{
  "email": "user@example.com",
  "daysBefore": 7
}
```

### 2. **Get Service Status**
```http
GET /api/auth/reminder-status
```

### 3. **Update Configuration**
```http
PUT /api/auth/reminder-config
Content-Type: application/json

{
  "daysBeforeRenewal": [14, 7, 3, 1],
  "timezone": "America/New_York",
  "sendTime": "10:00",
  "maxRetries": 5,
  "retryDelayMinutes": 15
}
```

### 4. **Manual Trigger**
```http
POST /api/auth/trigger-reminders
```

## Database Schema

### User Model Fields
```javascript
{
  // ... other fields ...
  nextBillingDate: Date, // When subscription will next be billed
  lastRenewalReminderSent: Date, // Last reminder sent timestamp
  renewalReminderHistory: [{
    sentAt: Date,
    daysBeforeRenewal: Number,
    reminderType: String
  }]
}
```

## Email Templates

### Features
- **Responsive Design**: Works on desktop and mobile
- **Professional Styling**: Branded with your app colors
- **Clear Information**: Shows renewal date, amount, and management link
- **Fallback Text**: Plain text version for all email clients

### Template Variables
- `userName`: User's name or email prefix
- `daysUntilRenewal`: Number of days until renewal
- `nextBillingDate`: Calculated renewal date
- `amount`: Subscription amount ($14.99/month)
- `managementUrl`: Link to subscription management

## Testing

### 1. **Quick Test**
```bash
node test-reminder.js
```

### 2. **Enhanced Testing**
The enhanced test script includes:
- Service status checking
- Multiple reminder interval testing
- Configuration updates
- Manual trigger testing
- Configuration restoration

### 3. **Manual Testing**
```javascript
// Test specific reminder
await subscriptionReminderService.sendTestReminder('user@example.com', 7);

// Check service status
const status = subscriptionReminderService.getStatus();

// Update configuration
subscriptionReminderService.updateConfig({
  daysBeforeRenewal: [14, 7, 3, 1]
});

// Manual trigger
await subscriptionReminderService.triggerManualCheck();
```

## Monitoring and Logging

### Log Messages
The service provides detailed logging:
```
[SubscriptionReminderService] Running daily renewal reminder check at 09:00 UTC
[SubscriptionReminderService] Found 5 users with renewal in 7 days
[SubscriptionReminderService] Renewal reminder sent to user@example.com (7 days before) - attempt 1
[SubscriptionReminderService] Daily check completed: 5 reminders sent, 0 errors
```

### Error Handling
- Failed email sends are retried automatically
- All errors are logged with context
- Service continues running even if individual emails fail

## Best Practices

### 1. **Timing**
- Send reminders during business hours in the user's timezone
- Avoid sending on weekends or holidays
- Consider user engagement patterns

### 2. **Frequency**
- Don't overwhelm users with too many reminders
- 3-4 reminders per renewal cycle is optimal
- Space reminders appropriately (e.g., 7, 3, 1 days)

### 3. **Content**
- Keep emails concise and actionable
- Include clear renewal date and amount
- Provide easy access to subscription management
- Use friendly, non-pressuring language

### 4. **Testing**
- Test with different email clients
- Verify timezone handling
- Test retry logic with temporary failures
- Monitor delivery rates and open rates

## Troubleshooting

### Common Issues

1. **Emails not sending**
   - Check email service configuration
   - Verify SMTP credentials
   - Check server logs for errors

2. **Wrong timing**
   - Verify timezone configuration
   - Check cron job scheduling
   - Ensure server time is correct

3. **Duplicate emails**
   - Check `lastRenewalReminderSent` tracking
   - Verify database queries
   - Review reminder history

4. **Service not running**
   - Check if service is enabled
   - Verify cron job is active
   - Check server logs for initialization errors

### Debug Commands
```bash
# Check service status
curl http://localhost:3001/api/auth/reminder-status

# Test email sending
curl -X POST http://localhost:3001/api/auth/test-reminder \
  -H "Content-Type: application/json" \
  -d '{"email": "test@example.com", "daysBefore": 7}'

# Manual trigger
curl -X POST http://localhost:3001/api/auth/trigger-reminders
```

## Integration with Billing System

The renewal reminder system integrates with your Stripe billing system:

1. **Subscription Creation**: `nextBillingDate` is set when subscription is created
2. **Renewal Processing**: Reminders are sent based on `nextBillingDate`
3. **Status Tracking**: Only active subscriptions receive reminders
4. **Cancellation Handling**: Cancelled subscriptions are automatically excluded

## Future Enhancements

Potential improvements to consider:
- A/B testing for email content
- Personalized reminder timing based on user behavior
- Integration with analytics for conversion tracking
- Support for different subscription tiers
- Automated optimization of reminder timing
- Integration with customer support system 