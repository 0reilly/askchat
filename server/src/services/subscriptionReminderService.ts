import cron from 'node-cron';
import User from '../models/User';
import { emailService } from './emailService';

interface RenewalReminderConfig {
  daysBeforeRenewal: number[];
  enabled: boolean;
  maxRetries: number;
  retryDelayMinutes: number;
  timezone: string;
  sendTime: string; // HH:mm format
}

class SubscriptionReminderService {
  private config: RenewalReminderConfig = {
    daysBeforeRenewal: [7, 3, 1], // Send reminders 7, 3, and 1 day before renewal
    enabled: true,
    maxRetries: 3,
    retryDelayMinutes: 30,
    timezone: 'UTC',
    sendTime: '09:00'
  };

  constructor() {
    this.initializeCronJob();
  }

  private initializeCronJob() {
    if (!this.config.enabled) {
      console.log('[SubscriptionReminderService] Service disabled');
      return;
    }

    // Parse send time
    const [hours, minutes] = this.config.sendTime.split(':').map(Number);
    
    // Run daily at configured time
    cron.schedule(`${minutes} ${hours} * * *`, async () => {
      console.log(`[SubscriptionReminderService] Running daily renewal reminder check at ${this.config.sendTime} ${this.config.timezone}`);
      await this.checkAndSendRenewalReminders();
    }, {
      timezone: this.config.timezone
    });

    console.log(`[SubscriptionReminderService] Cron job initialized - running daily at ${this.config.sendTime} ${this.config.timezone}`);
  }

  private async checkAndSendRenewalReminders() {
    try {
      const today = new Date();
      let totalRemindersSent = 0;
      let totalErrors = 0;
      
      console.log(`[SubscriptionReminderService] Starting renewal reminder check for ${this.config.daysBeforeRenewal.length} reminder intervals`);
      
      for (const daysBefore of this.config.daysBeforeRenewal) {
        const targetDate = new Date(today);
        targetDate.setDate(today.getDate() + daysBefore);
        
        // Find users whose subscription renews on the target date
        const users = await User.find({
          subscriptionStatus: 'active',
          subscriptionTier: 'premium',
          nextBillingDate: {
            $gte: new Date(targetDate.setHours(0, 0, 0, 0)),
            $lt: new Date(targetDate.setHours(23, 59, 59, 999))
          },
          // Don't send if we already sent a reminder for this renewal
          $or: [
            { lastRenewalReminderSent: { $exists: false } },
            { lastRenewalReminderSent: { $lt: new Date(targetDate.setHours(0, 0, 0, 0)) } }
          ]
        });

        console.log(`[SubscriptionReminderService] Found ${users.length} users with renewal in ${daysBefore} days`);

        for (const user of users) {
          const result = await this.sendRenewalReminderWithRetry(user, daysBefore);
          if (result.success) {
            totalRemindersSent++;
          } else {
            totalErrors++;
          }
        }
      }
      
      console.log(`[SubscriptionReminderService] Daily check completed: ${totalRemindersSent} reminders sent, ${totalErrors} errors`);
    } catch (error) {
      console.error('[SubscriptionReminderService] Error checking renewal reminders:', error);
    }
  }

  private async sendRenewalReminderWithRetry(user: any, daysBefore: number): Promise<{ success: boolean; error?: string }> {
    let lastError: string | undefined;
    
    for (let attempt = 1; attempt <= this.config.maxRetries; attempt++) {
      try {
        const success = await emailService.sendSubscriptionRenewalReminderEmail(
          user.email,
          user.name || user.email.split('@')[0],
          daysBefore
        );

        if (success) {
          console.log(`[SubscriptionReminderService] Renewal reminder sent to ${user.email} (${daysBefore} days before) - attempt ${attempt}`);
          
          // Log the reminder in the database
          await this.logReminderSent(user._id, daysBefore);
          return { success: true };
        } else {
          lastError = 'Email service returned false';
          console.error(`[SubscriptionReminderService] Failed to send renewal reminder to ${user.email} - attempt ${attempt}`);
        }
      } catch (error: any) {
        lastError = error.message;
        console.error(`[SubscriptionReminderService] Error sending renewal reminder to ${user.email} - attempt ${attempt}:`, error.message);
      }
      
      // Wait before retry (except on last attempt)
      if (attempt < this.config.maxRetries) {
        console.log(`[SubscriptionReminderService] Retrying in ${this.config.retryDelayMinutes} minutes...`);
        await new Promise(resolve => setTimeout(resolve, this.config.retryDelayMinutes * 60 * 1000));
      }
    }
    
    console.error(`[SubscriptionReminderService] Failed to send renewal reminder to ${user.email} after ${this.config.maxRetries} attempts`);
    return { success: false, error: lastError };
  }

  private async sendRenewalReminder(user: any, daysBefore: number) {
    // Legacy method - now uses sendRenewalReminderWithRetry
    const result = await this.sendRenewalReminderWithRetry(user, daysBefore);
    return result.success;
  }

  private async logReminderSent(userId: string, daysBefore: number) {
    try {
      // Update the user's lastRenewalReminderSent field
      await User.findByIdAndUpdate(userId, {
        lastRenewalReminderSent: new Date(),
        $push: {
          renewalReminderHistory: {
            sentAt: new Date(),
            daysBeforeRenewal: daysBefore,
            reminderType: 'renewal'
          }
        }
      });
    } catch (error) {
      console.error('[SubscriptionReminderService] Error logging reminder:', error);
    }
  }

  // Manual trigger for testing
  public async sendTestReminder(email: string, daysBefore: number = 7) {
    console.log(`[SubscriptionReminderService] Sending test renewal reminder to ${email}`);
    
    try {
      const success = await emailService.sendSubscriptionRenewalReminderEmail(
        email,
        email.split('@')[0],
        daysBefore
      );

      if (success) {
        console.log(`[SubscriptionReminderService] Test renewal reminder sent successfully to ${email}`);
      } else {
        console.error(`[SubscriptionReminderService] Failed to send test renewal reminder to ${email}`);
      }

      return success;
    } catch (error) {
      console.error(`[SubscriptionReminderService] Error sending test renewal reminder:`, error);
      return false;
    }
  }

  // Get service status
  public getStatus() {
    return {
      enabled: this.config.enabled,
      daysBeforeRenewal: this.config.daysBeforeRenewal,
      timezone: this.config.timezone,
      sendTime: this.config.sendTime,
      maxRetries: this.config.maxRetries,
      retryDelayMinutes: this.config.retryDelayMinutes
    };
  }

  // Update configuration
  public updateConfig(config: Partial<RenewalReminderConfig>) {
    this.config = { ...this.config, ...config };
    console.log('[SubscriptionReminderService] Configuration updated:', this.config);
    
    // Reinitialize cron job if time or timezone changed
    if (config.sendTime || config.timezone) {
      this.initializeCronJob();
    }
  }

  // Manually trigger reminder check
  public async triggerManualCheck() {
    console.log('[SubscriptionReminderService] Manual trigger requested');
    await this.checkAndSendRenewalReminders();
  }
}

export const subscriptionReminderService = new SubscriptionReminderService(); 