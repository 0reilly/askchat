import { IUser } from '../models/User';

interface PromotionalMessage {
  type: 'upgrade_prompt';
  title: string;
  message: string;
  ctaText: string;
  ctaUrl: string;
  features: string[];
}

export class PromotionalService {
  private readonly UPGRADE_MESSAGES = [
    {
      title: "🚀 Ready for an Ad-Free Experience?",
      message: "You've been enjoying AskChat! Upgrade to Premium to remove promotional messages and enjoy a cleaner chat experience. Starting at just $4.99/week.",
      ctaText: "Upgrade to Premium",
      ctaUrl: "/premium",
      features: [
        "🚫 Ad‑Free Experience",
        "🤔 Thinking Mode",
        "🔎 Web Search with Sources",
        "🖼️ Image Generation",
        "📌 Saved Chat History"
      ]
    },
    {
      title: "💎 Enjoy a Cleaner Chat Experience",
      message: "Take your conversations to the next level! Premium removes promotional messages for a distraction-free experience. Plans start at $4.99/week.",
      ctaText: "Get Premium Access",
      ctaUrl: "/premium", 
      features: [
        "🚫 Ad‑Free Experience",
        "🤔 Thinking Mode",
        "🔎 Web Search with Sources",
        "🖼️ Image Generation",
        "📌 Saved Chat History"
      ]
    },
    {
      title: "⭐ Remove Promotional Messages",
      message: "You're getting great value from AskChat! Upgrade now to enjoy conversations without promotional messages. From $4.99/week.",
      ctaText: "Upgrade Now",
      ctaUrl: "/premium",
      features: [
        "🚫 Ad‑Free Experience",
        "🤔 Thinking Mode",
        "🔎 Web Search with Sources",
        "🖼️ Image Generation",
        "📌 Saved Chat History"
      ]
    }
  ];

  /**
   * Get a promotional upgrade message for a user
   */
  async getUpgradeMessage(user: IUser, opts?: { lastUserMessage?: string; selectedTool?: string; lastAiSummary?: string }): Promise<PromotionalMessage> {
    const randomIndex = Math.floor(Math.random() * this.UPGRADE_MESSAGES.length);
    const base = this.UPGRADE_MESSAGES[randomIndex];
    const contextHint = (opts?.lastUserMessage || '').trim();
    const selectedTool = (opts?.selectedTool || '').toString();

    // Build a short benefit line based on current mode
    const toolToBenefit: Record<string, string> = {
      image: 'Generate images without limits',
      web_search: 'Get up‑to‑date answers with cited sources',
      thinking: 'See streamed reasoning for complex tasks',
      normal: 'Chat without interruptions or ads',
    };
    const benefit = toolToBenefit[selectedTool] || toolToBenefit.normal;

    let contextualSuffix = `\n\n${benefit}.`;
    if (contextHint) {
      const clipped = contextHint.length > 140 ? `${contextHint.slice(0, 137)}...` : contextHint;
      contextualSuffix = `\n\nOn “${clipped}”: ${benefit}`;
    }

    // Reorder features to highlight the relevant one first
    const priorityFeature = selectedTool === 'image' ? '🖼️ Image Generation'
      : selectedTool === 'web_search' ? '🔎 Web Search with Sources'
      : selectedTool === 'thinking' ? '🤔 Thinking Mode'
      : '♾️ Unlimited Messages';

    const deduped = [priorityFeature, ...base.features.filter(f => f !== priorityFeature)];

    return {
      type: 'upgrade_prompt',
      ...base,
      features: deduped,
      message: `${base.message}${contextualSuffix}`
    };
  }

  /**
   * Check if user should see promotional message instead of being blocked
   */
  async shouldShowPromotionalMessage(user: IUser): Promise<boolean> {
    // Admin users never see promotional messages
    const adminEmails = ['adamoreilly@gmail.com', 'admin@askchat.app', 'test@askchat.app'];
    if (user.email && adminEmails.includes(user.email)) {
      return false;
    }

    // Premium users never see promotional messages
    if (user.subscriptionTier === 'premium' && user.subscriptionStatus === 'active') {
      return false;
    }

    // For now, show promotional messages to all non-premium users
    // In the future, you could add logic based on usage patterns, time since signup, etc.
    return true;
  }
}

export default new PromotionalService();
