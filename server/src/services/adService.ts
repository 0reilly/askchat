import OpenAI from 'openai';
import AdModel, { IAd } from '../models/Ad';
import { IMessage } from '../models/Chat';

const openrouter = new OpenAI({
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: process.env.OPENROUTER_API_KEY,
});

const AD_SELECTION_MODEL = "meta-llama/llama-3.1-8b-instruct"; // Faster model for ad selection

interface AdSelectionResult {
  selectedAd: IAd | null;
  reasoning: string;
  confidence: number;
}

interface ConversationContext {
  messages: IMessage[];
  topics: string[];
  userIntent: string;
  technicalLevel: 'beginner' | 'intermediate' | 'advanced';
}

export class AdService {
  
  /**
   * Get active ads that are within budget and date range
   */
  async getActiveAds(): Promise<IAd[]> {
    const now = new Date();
    
    return await AdModel.find({
      isActive: true,
      paymentStatus: 'paid',
      approvalStatus: 'approved', // Only show approved ads
      startDate: { $lte: now },
      $or: [
        { endDate: { $exists: false } },
        { endDate: { $gte: now } }
      ],
      // Check if they still have budget (simplified - in production you'd check daily spend)
      $expr: { $lt: ['$totalSpent', '$totalBudget'] }
          }).sort({ totalBudget: -1 }); // Higher budget ads first
  }

  /**
   * Analyze conversation context to understand user interests and intent
   */
  async analyzeConversationContext(messages: IMessage[]): Promise<ConversationContext> {
    if (messages.length === 0) {
      return {
        messages,
        topics: [],
        userIntent: 'general',
        technicalLevel: 'beginner'
      };
    }

    // Get last 10 messages for context
    const recentMessages = messages.slice(-10);
    const conversationText = recentMessages
      .map(msg => `${msg.isUser ? 'User' : 'Assistant'}: ${msg.text}`)
      .join('\n');

    const analysisPrompt = `Analyze this conversation and extract key information for ad targeting:

Conversation:
${conversationText}

Please respond with a JSON object containing:
{
  "topics": ["array", "of", "main", "topics", "discussed"],
  "userIntent": "brief description of what the user is trying to accomplish",
  "technicalLevel": "beginner|intermediate|advanced",
  "interests": ["specific", "interests", "or", "needs", "mentioned"]
}

Focus on identifying:
- Technical topics (programming, AI, design, marketing, etc.)
- Business needs (tools, services, learning, hiring, etc.)
- User's expertise level
- Specific problems they're trying to solve

Respond only with valid JSON.`;

    try {
      const response = await openrouter.chat.completions.create({
        model: AD_SELECTION_MODEL,
        messages: [{ role: "user", content: analysisPrompt }],
        max_tokens: 300,
        temperature: 0.1,
      });

      const analysisText = response.choices[0]?.message?.content?.trim();
      if (!analysisText) {
        throw new Error('No analysis response');
      }

      // Handle potential markdown code blocks or backticks
      let cleanedAnalysisText = analysisText;
      
      // Remove markdown code blocks if present
      const codeBlockMatch = analysisText.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
      if (codeBlockMatch) {
        cleanedAnalysisText = codeBlockMatch[1];
      } else {
        // Remove leading/trailing backticks if present
        cleanedAnalysisText = analysisText.replace(/^`+|`+$/g, '');
      }

      const analysis = JSON.parse(cleanedAnalysisText);
      
      return {
        messages: recentMessages,
        topics: analysis.topics || [],
        userIntent: analysis.userIntent || 'general',
        technicalLevel: analysis.technicalLevel || 'beginner'
      };
    } catch (error) {
      console.error('[AdService] Error analyzing conversation:', error);
      
      // Fallback: simple keyword extraction
      const topics = this.extractTopicsFromText(conversationText);
      
      return {
        messages: recentMessages,
        topics,
        userIntent: 'general',
        technicalLevel: 'beginner'
      };
    }
  }

  /**
   * Fallback method to extract topics using simple keyword matching
   */
  private extractTopicsFromText(text: string): string[] {
    const techKeywords = {
      'programming': ['code', 'programming', 'developer', 'software', 'javascript', 'python', 'react', 'api'],
      'ai': ['ai', 'artificial intelligence', 'machine learning', 'llm', 'chatgpt', 'openai'],
      'design': ['design', 'ui', 'ux', 'figma', 'photoshop', 'branding'],
      'marketing': ['marketing', 'seo', 'social media', 'advertising', 'campaign'],
      'business': ['business', 'startup', 'entrepreneur', 'revenue', 'growth'],
      'education': ['learn', 'course', 'tutorial', 'education', 'training']
    };

    const lowerText = text.toLowerCase();
    const foundTopics: string[] = [];

    for (const [topic, keywords] of Object.entries(techKeywords)) {
      if (keywords.some(keyword => lowerText.includes(keyword))) {
        foundTopics.push(topic);
      }
    }

    return foundTopics;
  }

  /**
   * Use LLM to select the most relevant ad based on conversation context
   */
  async selectRelevantAd(context: ConversationContext, availableAds: IAd[]): Promise<AdSelectionResult> {
    if (availableAds.length === 0) {
      return {
        selectedAd: null,
        reasoning: 'No active ads available',
        confidence: 0
      };
    }

    // If only one ad, return it
    if (availableAds.length === 1) {
      return {
        selectedAd: availableAds[0],
        reasoning: 'Only one ad available',
        confidence: 0.5
      };
    }

    // Prepare ads for LLM selection
    const adsForSelection = availableAds.map((ad, index) => ({
      id: index,
      title: ad.title,
      description: ad.description,
      company: ad.company,
      keywords: ad.keywords,
      categories: ad.categories,
      targetAudience: ad.targetAudience || 'General audience'
    }));

    const selectionPrompt = `You are an expert ad targeting system. Select the most relevant ad for this user based on their conversation context.

Conversation Context:
- Topics discussed: ${context.topics.join(', ')}
- User intent: ${context.userIntent}
- Technical level: ${context.technicalLevel}

Available Ads:
${adsForSelection.map(ad => 
  `Ad ${ad.id}: "${ad.title}" by ${ad.company}
  Description: ${ad.description}
  Keywords: ${ad.keywords.join(', ')}
  Categories: ${ad.categories.join(', ')}
  Target: ${ad.targetAudience}`
).join('\n\n')}

Select the most relevant ad and respond with JSON:
{
  "selectedAdId": number,
  "reasoning": "brief explanation of why this ad is most relevant",
  "confidence": number between 0 and 1
}

Consider:
- Relevance to conversation topics
- Match with user's technical level
- Alignment with user intent
- Quality of targeting match

Respond only with valid JSON.`;

    try {
      const response = await openrouter.chat.completions.create({
        model: AD_SELECTION_MODEL,
        messages: [{ role: "user", content: selectionPrompt }],
        max_tokens: 200,
        temperature: 0.2,
      });

      const selectionText = response.choices[0]?.message?.content?.trim();
      if (!selectionText) {
        throw new Error('No selection response');
      }

      // Handle potential markdown code blocks or backticks
      let cleanedSelectionText = selectionText;
      
      // Remove markdown code blocks if present
      const codeBlockMatch = selectionText.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
      if (codeBlockMatch) {
        cleanedSelectionText = codeBlockMatch[1];
      } else {
        // Remove leading/trailing backticks if present
        cleanedSelectionText = selectionText.replace(/^`+|`+$/g, '');
      }

      const selection = JSON.parse(cleanedSelectionText);
      const selectedAdIndex = selection.selectedAdId;
      
      if (selectedAdIndex >= 0 && selectedAdIndex < availableAds.length) {
        return {
          selectedAd: availableAds[selectedAdIndex],
          reasoning: selection.reasoning || 'Selected by AI',
          confidence: Math.min(Math.max(selection.confidence || 0.5, 0), 1)
        };
      } else {
        throw new Error('Invalid ad selection index');
      }
    } catch (error) {
      console.error('[AdService] Error selecting ad:', error);
      
      // Fallback: select based on simple keyword matching
      return this.fallbackAdSelection(context, availableAds);
    }
  }

  /**
   * Fallback ad selection using simple keyword matching
   */
  private fallbackAdSelection(context: ConversationContext, availableAds: IAd[]): AdSelectionResult {
    let bestAd = availableAds[0];
    let bestScore = 0;

    for (const ad of availableAds) {
      let score = 0;
      
      // Check keyword matches
      for (const topic of context.topics) {
        if (ad.keywords.some(keyword => keyword.toLowerCase().includes(topic.toLowerCase()))) {
          score += 2;
        }
        if (ad.categories.some(category => category.toLowerCase().includes(topic.toLowerCase()))) {
          score += 1;
        }
      }

      // Boost score for higher budget ads
      score += ad.totalBudget / 10000; // Normalize budget for scoring

      if (score > bestScore) {
        bestScore = score;
        bestAd = ad;
      }
    }

    return {
      selectedAd: bestAd,
      reasoning: 'Selected using keyword matching fallback',
      confidence: Math.min(bestScore / 10, 0.8)
    };
  }

  /**
   * Generate dynamic ad content using LLM
   */
  async generateDynamicAdContent(ad: IAd, context: ConversationContext): Promise<string> {
    const contentPrompt = `Create engaging ad content that naturally fits into this conversation context.

Conversation Context:
- Topics: ${context.topics.join(', ')}
- User intent: ${context.userIntent}
- Technical level: ${context.technicalLevel}

Ad Information:
- Title: ${ad.title}
- Description: ${ad.description}
- Company: ${ad.company}
- Target audience: ${ad.targetAudience || 'General audience'}

Create a natural, helpful ad message that:
1. Relates to the conversation context
2. Provides genuine value to the user
3. Doesn't feel overly promotional
4. Includes a subtle call-to-action
5. Is 2-3 sentences maximum

The message should feel like a helpful suggestion from the AI assistant, not a traditional ad.

Example format: "Speaking of [topic], you might find [product/service] useful for [specific benefit]. [Company] offers [key feature] that could help with [user's need]. You can learn more at [URL]."

Generate only the ad content, no additional text:`;

    try {
      const response = await openrouter.chat.completions.create({
        model: AD_SELECTION_MODEL,
        messages: [{ role: "user", content: contentPrompt }],
        max_tokens: 150,
        temperature: 0.7,
      });

      const adContent = response.choices[0]?.message?.content?.trim();
      
      if (!adContent) {
        throw new Error('No ad content generated');
      }

      return adContent;
    } catch (error) {
      console.error('[AdService] Error generating ad content:', error);
      
      // Fallback to basic template
      return `Speaking of ${context.topics[0] || 'your interests'}, you might find ${ad.title} useful. ${ad.company} offers ${ad.description}. Learn more at ${ad.url}`;
    }
  }

  /**
   * Record ad impression
   */
  async recordImpression(adId: string): Promise<void> {
    try {
      // Import billing service dynamically to avoid circular dependencies
      const { billingService } = await import('./billingService');
      
      await billingService.processBillingEvent({
        adId,
        type: 'impression',
        cost: 0, // Cost will be calculated by billing service based on ad's billing model
        timestamp: new Date()
      });
    } catch (error) {
      console.error('[AdService] Error recording impression:', error);
    }
  }

  /**
   * Record ad click
   */
  async recordClick(adId: string): Promise<void> {
    try {
      // Import billing service dynamically to avoid circular dependencies
      const { billingService } = await import('./billingService');
      
      await billingService.processBillingEvent({
        adId,
        type: 'click',
        cost: 0, // Cost will be calculated by billing service based on ad's billing model
        timestamp: new Date()
      });
    } catch (error) {
      console.error('[AdService] Error recording click:', error);
    }
  }

  /**
   * Main method to get a relevant ad for a conversation
   */
  async getRelevantAdForConversation(messages: IMessage[], userPremiumStatus = false): Promise<{
    ad: IAd | null;
    content: string | null;
    reasoning: string;
    isPremiumUpgrade?: boolean;
  }> {
    // Premium users don't see any ads
    if (userPremiumStatus) {
      return {
        ad: null,
        content: null,
        reasoning: 'Premium user - no ads served'
      };
    }
    try {
      // Analyze conversation context first
      const context = await this.analyzeConversationContext(messages);

      // Get active ads
      const activeAds = await this.getActiveAds();
      if (activeAds.length === 0) {
        // Try to generate contextual premium upgrade message
        const upgradeResult = await this.generatePremiumUpgradeMessage(context);
        
        // Only return upgrade message if it was successfully generated
        if (upgradeResult.content) {
          return upgradeResult;
        }
        
        // If no upgrade message generated, return no ad
        return {
          ad: null,
          content: null,
          reasoning: 'No ads available and failed to generate upgrade message'
        };
      }

      // Select most relevant ad
      const selection = await this.selectRelevantAd(context, activeAds);
      
      if (!selection.selectedAd) {
        // Try to generate contextual premium upgrade message
        const upgradeResult = await this.generatePremiumUpgradeMessage(context);
        
        // Only return upgrade message if it was successfully generated
        if (upgradeResult.content) {
          return upgradeResult;
        }
        
        // If no upgrade message generated, return no ad
        return {
          ad: null,
          content: null,
          reasoning: 'No ads available and failed to generate upgrade message'
        };
      }

      // Generate dynamic content
      const adContent = await this.generateDynamicAdContent(selection.selectedAd, context);

      // Record impression
      await this.recordImpression(selection.selectedAd._id);

      return {
        ad: selection.selectedAd,
        content: adContent,
        reasoning: selection.reasoning
      };
    } catch (error) {
      console.error('[AdService] Error getting relevant ad:', error);
      
      // Try to generate contextual premium upgrade message
      const upgradeResult = await this.generatePremiumUpgradeMessage();
      
      // Only return upgrade message if it was successfully generated
      if (upgradeResult.content) {
        return upgradeResult;
      }
      
      // If no upgrade message generated, return no ad
      return {
        ad: null,
        content: null,
        reasoning: 'Error occurred and failed to generate upgrade message'
      };
    }
  }

  /**
   * Generate a premium upgrade message when no ads are available
   */
  private async generatePremiumUpgradeMessage(conversationContext?: ConversationContext): Promise<{
    ad: IAd | null;
    content: string | null;
    reasoning: string;
    isPremiumUpgrade: boolean;
  }> {
    // Always try to generate a contextual LLM-based upgrade message
    try {
      const contextualPrompt = `You are AskChat AI assistant. Create a brief, natural upgrade message that flows with the conversation.

Conversation Context:
- Current topics: ${conversationContext?.topics?.slice(0, 3).join(', ') || 'general conversation'}
- User intent: ${conversationContext?.userIntent || 'general discussion'}
- Technical level: ${conversationContext?.technicalLevel || 'beginner'}

Create a conversational premium upgrade message that:
1. References the current conversation naturally and engagingly
2. Builds on what the user is discussing or working on
3. Naturally flows to explaining that Premium removes ads
4. Emphasizes that the free version has unlimited usage, just occasional ads
5. Sounds like a helpful suggestion, not a sales pitch
6. Is 1-2 sentences maximum
7. Feels like part of the conversation flow

Example approaches:
- "Since you're diving deep into [topic], you might love Premium's completely ad-free experience - no interruptions when you're in the zone!"
- "Working on [topic]? Your free account has unlimited usage, but Premium removes all ads for uninterrupted conversations."
- "This [topic] conversation is getting good! Premium removes ads like this one while keeping unlimited access to all features."
- "Exploring [topic] like this? Your free account has no limits, but Premium gives you a completely ad-free experience."

Generate only the upgrade message, no additional text:`;

      const response = await openrouter.chat.completions.create({
        model: AD_SELECTION_MODEL,
        messages: [{ role: "user", content: contextualPrompt }],
        max_tokens: 100,
        temperature: 0.8,
      });

      const contextualMessage = response.choices[0]?.message?.content?.trim();
      
      if (contextualMessage && contextualMessage.length > 20) {
        return {
          ad: null,
          content: contextualMessage,
          reasoning: 'Generated contextual premium upgrade message',
          isPremiumUpgrade: true
        };
      }
    } catch (error) {
      console.error('[AdService] Error generating contextual upgrade message:', error);
    }

    // If LLM generation fails, return null instead of fallback
    return {
      ad: null,
      content: null,
      reasoning: 'Failed to generate contextual upgrade message',
      isPremiumUpgrade: false
    };
  }
}

export const adService = new AdService(); 