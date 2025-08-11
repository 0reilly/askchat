import cron from 'node-cron';
import User from '../models/User';
import { emailService } from './emailService';

interface EmailFlowConfig {
  enabled: boolean;
  timezone: string;
  maxEmailsPerFlow: number;
  minDaysBetweenEmails: number;
}

interface OnboardingFlow {
  id: string;
  name: string;
  description: string;
  userType: 'free' | 'premium' | 'all';
  emails: OnboardingEmail[];
  conditions?: {
    daysSinceSignup?: number;
    messagesUsed?: number;
  };
}

interface OnboardingEmail {
  day: number; // Days after signup
  subject: string;
  template: string;
  conditions?: {
    messagesUsed?: {
      $lt?: number;
      $gte?: number;
    };
    hasUpgraded?: boolean;
  };
}

class EmailAutomationService {
  private config: EmailFlowConfig = {
    enabled: true,
    timezone: 'UTC',
    maxEmailsPerFlow: 5,
    minDaysBetweenEmails: 2
  };

  private onboardingFlows: OnboardingFlow[] = [
    {
      id: 'free-user-onboarding',
      name: 'Free User Onboarding',
      description: 'Educates free users about features and encourages upgrade',
      userType: 'free',
      emails: [
        {
          day: 1,
          subject: '🚀 Welcome to AskChat! Here\'s how to make the most of your 10 free messages',
          template: 'free-welcome-day1'
        },
        {
          day: 3,
          subject: '💡 3 powerful ways to use your remaining free messages',
          template: 'free-usage-tips-day3',
          conditions: { messagesUsed: { $lt: 5 } }
        },
        {
          day: 5,
          subject: '🎯 Ready to unlock unlimited AI conversations?',
          template: 'free-upgrade-day5',
          conditions: { messagesUsed: { $gte: 5 } }
        },
        {
          day: 7,
          subject: '⏰ Your free messages reset soon - here\'s what you\'ve been missing',
          template: 'free-reset-reminder-day7'
        }
      ]
    },
    {
      id: 'premium-user-engagement',
      name: 'Premium User Engagement',
      description: 'Helps premium users discover advanced features',
      userType: 'premium',
      emails: [
        {
          day: 1,
          subject: '🎉 Welcome to Premium! Here\'s your unlimited AI playground',
          template: 'premium-welcome-day1'
        },
        {
          day: 3,
          subject: '🔍 Pro tip: Use web search for real-time information',
          template: 'premium-web-search-day3'
        },
        {
          day: 7,
          subject: '🎨 Create stunning images with AI - here\'s how',
          template: 'premium-image-gen-day7'
        },
        {
          day: 14,
          subject: '📄 Upload documents and let AI analyze them for you',
          template: 'premium-document-analysis-day14'
        },
        {
          day: 30,
          subject: '🧠 Advanced reasoning mode: Solve complex problems step-by-step',
          template: 'premium-reasoning-day30'
        }
      ]
    }
  ];

  constructor() {
    this.initializeCronJob();
  }

  private initializeCronJob() {
    if (!this.config.enabled) {
      console.log('[EmailAutomationService] Service disabled');
      return;
    }

    // Run daily at 10:00 AM
    cron.schedule('0 10 * * *', async () => {
      console.log('[EmailAutomationService] Running daily email automation check');
      await this.processEmailFlows();
    }, {
      timezone: this.config.timezone
    });

    console.log(`[EmailAutomationService] Cron job initialized - running daily at 10:00 AM ${this.config.timezone}`);
  }

  private async processEmailFlows() {
    try {
      console.log('[EmailAutomationService] Processing email flows...');
      
      for (const flow of this.onboardingFlows) {
        await this.processFlow(flow);
      }
      
      console.log('[EmailAutomationService] Email flows processing completed');
    } catch (error) {
      console.error('[EmailAutomationService] Error processing email flows:', error);
    }
  }

  private async processFlow(flow: OnboardingFlow) {
    try {
      const today = new Date();
      
      for (const email of flow.emails) {
        const targetDate = new Date();
        targetDate.setDate(today.getDate() - email.day);
        
        // Find users who signed up on the target date
        const users = await User.find({
          createdAt: {
            $gte: new Date(targetDate.setHours(0, 0, 0, 0)),
            $lt: new Date(targetDate.setHours(23, 59, 59, 999))
          },
          // Check user type condition
          ...(flow.userType === 'free' && { subscriptionTier: 'free' }),
          ...(flow.userType === 'premium' && { subscriptionTier: 'premium' }),
          // Don't send if we already sent this email
          $or: [
            { [`emailFlowHistory.${flow.id}.${email.day}`]: { $exists: false } },
            { [`emailFlowHistory.${flow.id}.${email.day}.sent`]: false }
          ]
        });

        console.log(`[EmailAutomationService] Found ${users.length} users for ${flow.name} - Day ${email.day}`);

        for (const user of users) {
          await this.sendFlowEmail(user, flow, email);
        }
      }
    } catch (error) {
      console.error(`[EmailAutomationService] Error processing flow ${flow.name}:`, error);
    }
  }

  private async sendFlowEmail(user: any, flow: OnboardingFlow, email: OnboardingEmail) {
    try {
      // Check additional conditions
      if (email.conditions?.messagesUsed) {
        const usageCount = user.usagePeriods?.reduce((total: number, period: any) => 
          total + (period.messagesUsed || 0), 0) || 0;
        
        if (email.conditions.messagesUsed.$lt && usageCount >= email.conditions.messagesUsed.$lt) {
          console.log(`[EmailAutomationService] Skipping email for ${user.email} - usage condition not met`);
          return;
        }
        
        if (email.conditions.messagesUsed.$gte && usageCount < email.conditions.messagesUsed.$gte) {
          console.log(`[EmailAutomationService] Skipping email for ${user.email} - usage condition not met`);
          return;
        }
      }

      const success = await emailService.sendAutomatedEmail(
        user.email,
        user.name || user.email.split('@')[0],
        email.template,
        {
          flowId: flow.id,
          emailDay: email.day,
          userType: user.subscriptionTier,
          messagesUsed: user.usagePeriods?.reduce((total: number, period: any) => 
            total + (period.messagesUsed || 0), 0) || 0
        }
      );

      if (success) {
        console.log(`[EmailAutomationService] ${flow.name} email sent to ${user.email} (Day ${email.day})`);
        
        // Log the email in the database
        await this.logEmailSent(user._id, flow.id, email.day);
      } else {
        console.error(`[EmailAutomationService] Failed to send ${flow.name} email to ${user.email}`);
      }
    } catch (error) {
      console.error(`[EmailAutomationService] Error sending ${flow.name} email to ${user.email}:`, error);
    }
  }

  private async logEmailSent(userId: string, flowId: string, emailDay: number) {
    try {
      await User.findByIdAndUpdate(userId, {
        $set: {
          [`emailFlowHistory.${flowId}.${emailDay}`]: {
            sent: true,
            sentAt: new Date(),
            template: `day${emailDay}`
          }
        }
      });
    } catch (error) {
      console.error('[EmailAutomationService] Error logging email:', error);
    }
  }

  // Manual trigger for testing
  public async sendTestFlowEmail(email: string, flowId: string, emailDay: number) {
    console.log(`[EmailAutomationService] Sending test flow email to ${email}`);
    
    try {
      const flow = this.onboardingFlows.find(f => f.id === flowId);
      if (!flow) {
        console.error(`[EmailAutomationService] Flow ${flowId} not found`);
        return false;
      }

      const emailConfig = flow.emails.find(e => e.day === emailDay);
      if (!emailConfig) {
        console.error(`[EmailAutomationService] Email day ${emailDay} not found in flow ${flowId}`);
        return false;
      }

      const success = await emailService.sendAutomatedEmail(
        email,
        email.split('@')[0],
        emailConfig.template,
        {
          flowId: flow.id,
          emailDay: emailConfig.day,
          userType: 'test',
          messagesUsed: 5
        }
      );

      if (success) {
        console.log(`[EmailAutomationService] Test flow email sent successfully to ${email}`);
      } else {
        console.error(`[EmailAutomationService] Failed to send test flow email to ${email}`);
      }

      return success;
    } catch (error) {
      console.error(`[EmailAutomationService] Error sending test flow email:`, error);
      return false;
    }
  }

  // Get service status
  public getStatus() {
    return {
      enabled: this.config.enabled,
      timezone: this.config.timezone,
      maxEmailsPerFlow: this.config.maxEmailsPerFlow,
      minDaysBetweenEmails: this.config.minDaysBetweenEmails,
      flows: this.onboardingFlows.map(flow => ({
        id: flow.id,
        name: flow.name,
        description: flow.description,
        emailCount: flow.emails.length
      }))
    };
  }

  // Update configuration
  public updateConfig(config: Partial<EmailFlowConfig>) {
    this.config = { ...this.config, ...config };
    console.log('[EmailAutomationService] Configuration updated:', this.config);
  }

  // Manually trigger flow processing
  public async triggerManualProcessing() {
    console.log('[EmailAutomationService] Manual trigger requested');
    await this.processEmailFlows();
  }
}

export const emailAutomationService = new EmailAutomationService(); 