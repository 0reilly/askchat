# Email Automation System Guide

## Overview

The email automation system provides sophisticated onboarding and engagement flows for both free and premium users. It automatically sends targeted emails based on user behavior, signup date, and subscription status to maximize engagement and conversions.

## 🎯 **Email Flows Overview**

### **1. Free User Onboarding Flow**
**Goal**: Educate free users about features and encourage upgrade
**Timeline**: Days 1, 3, 5, 7 after signup

| Day | Subject | Purpose | Trigger Condition |
|-----|---------|---------|-------------------|
| 1 | 🚀 Welcome to AskChat! Here's how to make the most of your 10 free messages | Welcome & feature introduction | All new free users |
| 3 | 💡 3 powerful ways to use your remaining free messages | Usage tips & engagement | Users with < 5 messages used |
| 5 | 🎯 Ready to unlock unlimited AI conversations? | Upgrade prompt | Users with ≥ 5 messages used |
| 7 | ⏰ Your free messages reset soon - here's what you've been missing | Final upgrade push | All users (reset reminder) |

### **2. Premium User Engagement Flow**
**Goal**: Help premium users discover advanced features
**Timeline**: Days 1, 3, 7, 14, 30 after upgrade

| Day | Subject | Purpose | Feature Focus |
|-----|---------|---------|---------------|
| 1 | 🎉 Welcome to Premium! Here's your unlimited AI playground | Premium welcome & overview | All premium features |
| 3 | 🔍 Pro tip: Use web search for real-time information | Web search tutorial | Web search feature |
| 7 | 🎨 Create stunning images with AI - here's how | Image generation guide | Image generation |
| 14 | 📄 Upload documents and let AI analyze them for you | Document analysis tutorial | Document processing |
| 30 | 🧠 Advanced reasoning mode: Solve complex problems step-by-step | Advanced features | Reasoning mode |

## 🎨 **Email Templates**

### **Free User Templates**

#### **Day 1 - Welcome Email**
- **Design**: Gradient blue header with feature grid
- **Content**: Feature overview, pro tips, usage tracking
- **CTA**: "Start Chatting Now"
- **Key Elements**:
  - Feature cards (Smart Conversations, Web Search, Image Generation, Document Analysis)
  - Pro tips section
  - Usage tracking (remaining messages)
  - Upgrade link

#### **Day 3 - Usage Tips**
- **Design**: Orange gradient with numbered tip cards
- **Content**: 3 specific ways to use remaining messages
- **CTA**: "Try These Ideas Now"
- **Key Elements**:
  - Research & Analysis tips
  - Creative Projects suggestions
  - Document Processing examples
  - Usage-based messaging

#### **Day 5 - Upgrade Prompt**
- **Design**: Purple gradient with pricing card
- **Content**: Upgrade benefits and pricing
- **CTA**: "Upgrade to Premium"
- **Key Elements**:
  - Pricing display ($14.99/month)
  - Benefit grid (Unlimited, Priority, Advanced, Analytics)
  - Usage-based messaging
  - Soft pressure tactics

#### **Day 7 - Reset Reminder**
- **Design**: Warning-style with urgency
- **Content**: Reset timing and missed opportunities
- **CTA**: "Upgrade to Premium"
- **Key Elements**:
  - Reset timing information
  - Missed feature highlights
  - Final upgrade push

### **Premium User Templates**

#### **Day 1 - Premium Welcome**
- **Design**: Green gradient with premium branding
- **Content**: Unlimited access celebration
- **CTA**: "Start Exploring Premium Features"
- **Key Elements**:
  - Unlimited messaging highlight
  - Feature grid with premium focus
  - Pro tips for getting started
  - Support information

#### **Day 3 - Web Search Tutorial**
- **Design**: Search-focused with examples
- **Content**: Web search use cases and tips
- **CTA**: "Try Web Search Now"
- **Key Elements**:
  - Real-time information benefits
  - Search examples
  - Best practices
  - Feature integration tips

#### **Day 7 - Image Generation**
- **Design**: Creative-focused with visual elements
- **Content**: Image generation capabilities
- **CTA**: "Create Your First Image"
- **Key Elements**:
  - Creative project ideas
  - Image generation tips
  - Use case examples
  - Quality optimization

#### **Day 14 - Document Analysis**
- **Design**: Professional with document icons
- **Content**: Document processing capabilities
- **CTA**: "Upload Your First Document"
- **Key Elements**:
  - Document types supported
  - Analysis capabilities
  - Workflow examples
  - Time-saving benefits

#### **Day 30 - Advanced Reasoning**
- **Design**: Brain-focused with complexity theme
- **Content**: Advanced problem-solving features
- **CTA**: "Try Advanced Reasoning"
- **Key Elements**:
  - Complex problem examples
  - Step-by-step reasoning
  - Advanced use cases
  - Power user tips

## ⚙️ **Configuration**

### **Service Configuration**
```javascript
{
  enabled: true,
  timezone: 'UTC',
  maxEmailsPerFlow: 5,
  minDaysBetweenEmails: 2
}
```

### **Flow Configuration**
Each flow can be customized with:
- **Timing**: Days after signup/upgrade
- **Conditions**: User type, usage patterns
- **Content**: Subject lines, templates
- **Triggers**: Behavior-based conditions

## 🔧 **API Endpoints**

### **Get Service Status**
```http
GET /api/auth/email-automation-status
```

### **Test Email Flow**
```http
POST /api/auth/test-email-flow
Content-Type: application/json

{
  "email": "user@example.com",
  "flowId": "free-user-onboarding",
  "emailDay": 1
}
```

### **Trigger Manual Processing**
```http
POST /api/auth/trigger-email-automation
```

## 📊 **Database Schema**

### **User Model Extensions**
```javascript
{
  // Email Flow History
  emailFlowHistory: {
    [flowId]: {
      [emailDay]: {
        sent: boolean,
        sentAt: Date,
        template: string
      }
    }
  }
}
```

## 🧪 **Testing**

### **Quick Test**
```bash
node test-email-automation.js
```

### **Individual Flow Testing**
```javascript
// Test specific flow and day
await emailAutomationService.sendTestFlowEmail(
  'user@example.com',
  'free-user-onboarding',
  1
);
```

### **Manual Trigger**
```javascript
// Trigger all flows manually
await emailAutomationService.triggerManualProcessing();
```

## 📈 **Analytics & Tracking**

### **Key Metrics to Track**
1. **Open Rates**: Email engagement
2. **Click Rates**: CTA effectiveness
3. **Conversion Rates**: Free to premium
4. **Unsubscribe Rates**: Content quality
5. **Flow Completion**: User journey tracking

### **A/B Testing Opportunities**
- Subject line variations
- Send timing optimization
- Content personalization
- CTA button text
- Email design variations

## 🎯 **Best Practices**

### **Content Strategy**
1. **Personalization**: Use user name and behavior data
2. **Value-First**: Focus on benefits, not features
3. **Clear CTAs**: Single, prominent call-to-action
4. **Mobile Optimization**: Responsive design
5. **Brand Consistency**: Maintain visual identity

### **Timing Strategy**
1. **Optimal Send Times**: 10:00 AM in user's timezone
2. **Spacing**: Minimum 2 days between emails
3. **User Behavior**: Trigger based on usage patterns
4. **Seasonal Considerations**: Avoid holidays/weekends

### **Engagement Optimization**
1. **Progressive Disclosure**: Build complexity over time
2. **Social Proof**: Include usage statistics
3. **Urgency**: Limited-time offers and deadlines
4. **Exclusivity**: Premium feature highlights

## 🚀 **Advanced Features**

### **Conditional Logic**
- **Usage-Based**: Send different emails based on message count
- **Behavior-Based**: Trigger based on feature usage
- **Time-Based**: Seasonal or event-based campaigns
- **Segment-Based**: Different flows for different user types

### **Personalization**
- **Dynamic Content**: User-specific examples
- **Usage Tracking**: Personalized usage statistics
- **Feature Recommendations**: Based on user behavior
- **Custom CTAs**: Tailored to user journey stage

### **Integration Points**
- **Analytics**: Track email performance
- **CRM**: User journey mapping
- **Support**: Automated help responses
- **Billing**: Subscription management

## 🔍 **Monitoring & Maintenance**

### **Health Checks**
- Email delivery rates
- Bounce rate monitoring
- Spam score tracking
- Template rendering tests

### **Performance Optimization**
- Template loading speed
- Database query optimization
- Email queue management
- Rate limiting compliance

### **Compliance**
- CAN-SPAM compliance
- GDPR considerations
- Unsubscribe handling
- Data retention policies

## 📚 **Future Enhancements**

### **Planned Features**
- **A/B Testing Framework**: Built-in testing tools
- **Advanced Segmentation**: Behavioral targeting
- **Dynamic Templates**: Real-time content generation
- **Multi-Channel**: SMS, push notifications
- **AI-Powered Optimization**: Automated send time optimization

### **Integration Opportunities**
- **Marketing Automation**: HubSpot, Mailchimp integration
- **Analytics Platforms**: Google Analytics, Mixpanel
- **Customer Support**: Zendesk, Intercom
- **CRM Systems**: Salesforce, Pipedrive

## 🎉 **Success Metrics**

### **Conversion Goals**
- **Free to Premium**: 15-25% conversion rate
- **Email Engagement**: 30-40% open rate
- **Feature Adoption**: 60-80% feature usage
- **Retention**: 70-85% monthly retention

### **ROI Tracking**
- **Customer Lifetime Value**: Track LTV increase
- **Acquisition Cost**: Monitor CAC reduction
- **Revenue Impact**: Direct attribution
- **Churn Reduction**: Retention improvement

This email automation system provides a comprehensive solution for user engagement and conversion optimization, with sophisticated targeting, beautiful templates, and robust tracking capabilities. 