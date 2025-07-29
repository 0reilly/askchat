import express from 'express';
import AdModel, { IAd } from '../models/Ad';
import { adService } from '../services/adService';
import { adApprovalService } from '../services/adApprovalService';
import { protect, requireAuth } from '../middleware/auth';

const router = express.Router();

// Public route to get ad for conversation (used by chat system)
router.post('/relevant', async (req, res) => {
  try {
    const { messages } = req.body;
    
    if (!Array.isArray(messages)) {
      return res.status(400).json({ error: 'Messages array is required' });
    }

    const result = await adService.getRelevantAdForConversation(messages);
    
    res.json({
      success: true,
      ad: result.ad ? {
        _id: result.ad._id,
        title: result.ad.title,
        description: result.ad.description,
        url: result.ad.url,
        imageUrl: result.ad.imageUrl,
        company: result.ad.company
      } : null,
      content: result.content,
      reasoning: result.reasoning
    });
  } catch (error: any) {
    console.error('Error getting relevant ad:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Record ad click
router.post('/click/:adId', async (req, res) => {
  try {
    const { adId } = req.params;
    await adService.recordClick(adId);
    res.json({ success: true });
  } catch (error: any) {
    console.error('Error recording ad click:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Self-service ad management routes (require authentication)

// Get all ads for the current user (based on email)
router.get('/my-ads', protect, requireAuth, async (req, res) => {
  try {
    const userEmail = req.user?.email;
    if (!userEmail) {
      return res.status(401).json({ error: 'User email not found' });
    }

    const ads = await AdModel.find({ contactEmail: userEmail })
      .sort({ createdAt: -1 });

    res.json({ success: true, ads });
  } catch (error: any) {
    console.error('Error fetching user ads:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new ad
router.post('/create', protect, requireAuth, async (req, res) => {
  try {
    const userEmail = req.user?.email;
    if (!userEmail) {
      return res.status(401).json({ error: 'User email not found' });
    }

    const {
      title,
      description,
      url,
      imageUrl,
      company,
      keywords,
      categories,
      billingModel,
      costPerClick,
      costPerMille,
      dailyBudget,
      totalBudget,
      targetAudience,
      startDate,
      endDate
    } = req.body;

    // Validation
    if (!title || !description || !url || !company || !totalBudget || !billingModel || !startDate) {
      return res.status(400).json({ 
        error: 'Missing required fields: title, description, url, company, totalBudget, billingModel, startDate' 
      });
    }

    if (totalBudget < 100) { // Minimum $1.00
      return res.status(400).json({ error: 'Minimum total budget is $1.00' });
    }

    // Validate billing model specific fields
    if (billingModel === 'cpc' && (!costPerClick || costPerClick < 1)) {
      return res.status(400).json({ error: 'Cost per click is required and must be at least $0.01' });
    }
    
    if (billingModel === 'cpm' && (!costPerMille || costPerMille < 100)) {
      return res.status(400).json({ error: 'Cost per mille is required and must be at least $1.00' });
    }
    
    if (billingModel === 'daily_budget' && (!dailyBudget || dailyBudget < 100)) {
      return res.status(400).json({ error: 'Daily budget is required and must be at least $1.00' });
    }

    const newAd = new AdModel({
      title,
      description,
      url,
      imageUrl,
      company,
      contactEmail: userEmail,
      keywords: keywords || [],
      categories: categories || [],
      billingModel,
      costPerClick: billingModel === 'cpc' ? costPerClick : undefined,
      costPerMille: billingModel === 'cpm' ? costPerMille : undefined,
      dailyBudget: billingModel === 'daily_budget' ? dailyBudget : undefined,
      totalBudget,
      targetAudience,
      startDate: new Date(startDate),
      endDate: endDate ? new Date(endDate) : undefined,
      isActive: false, // Starts inactive until payment
      paymentStatus: 'pending'
    });

    const savedAd = await newAd.save();
    
    // Trigger automatic AI approval in the background
    // Don't await this to avoid blocking the response
    adApprovalService.processAdApproval(savedAd._id.toString()).catch(error => {
      console.error('Error in background ad approval:', error);
    });
    
    res.status(201).json({ success: true, ad: savedAd });
  } catch (error: any) {
    console.error('Error creating ad:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update ad
router.put('/:adId', protect, requireAuth, async (req, res) => {
  try {
    const userEmail = req.user?.email;
    const { adId } = req.params;

    if (!userEmail) {
      return res.status(401).json({ error: 'User email not found' });
    }

    // Find ad and verify ownership
    const ad = await AdModel.findById(adId);
    if (!ad) {
      return res.status(404).json({ error: 'Ad not found' });
    }

    if (ad.contactEmail !== userEmail) {
      return res.status(403).json({ error: 'Not authorized to edit this ad' });
    }

    const {
      title,
      description,
      url,
      imageUrl,
      company,
      keywords,
      categories,
      billingModel,
      costPerClick,
      costPerMille,
      dailyBudget,
      totalBudget,
      targetAudience,
      startDate,
      endDate,
      isActive
    } = req.body;

    // Update fields
    if (title !== undefined) ad.title = title;
    if (description !== undefined) ad.description = description;
    if (url !== undefined) ad.url = url;
    if (imageUrl !== undefined) ad.imageUrl = imageUrl;
    if (company !== undefined) ad.company = company;
    if (keywords !== undefined) ad.keywords = keywords;
    if (categories !== undefined) ad.categories = categories;
    if (totalBudget !== undefined) {
      if (totalBudget < 100) {
        return res.status(400).json({ error: 'Minimum total budget is $1.00' });
      }
      ad.totalBudget = totalBudget;
    }
    if (billingModel !== undefined) ad.billingModel = billingModel;
    if (costPerClick !== undefined) ad.costPerClick = costPerClick;
    if (costPerMille !== undefined) ad.costPerMille = costPerMille;
    if (dailyBudget !== undefined) ad.dailyBudget = dailyBudget;
    if (targetAudience !== undefined) ad.targetAudience = targetAudience;
    if (startDate !== undefined) ad.startDate = new Date(startDate);
    if (endDate !== undefined) ad.endDate = endDate ? new Date(endDate) : undefined;
    if (isActive !== undefined && ad.paymentStatus === 'paid') ad.isActive = isActive; // Can only activate if paid

    const updatedAd = await ad.save();
    res.json({ success: true, ad: updatedAd });
  } catch (error: any) {
    console.error('Error updating ad:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete ad
router.delete('/:adId', protect, requireAuth, async (req, res) => {
  try {
    const userEmail = req.user?.email;
    const { adId } = req.params;

    if (!userEmail) {
      return res.status(401).json({ error: 'User email not found' });
    }

    // Find ad and verify ownership
    const ad = await AdModel.findById(adId);
    if (!ad) {
      return res.status(404).json({ error: 'Ad not found' });
    }

    if (ad.contactEmail !== userEmail) {
      return res.status(403).json({ error: 'Not authorized to delete this ad' });
    }

    await AdModel.findByIdAndDelete(adId);
    res.json({ success: true, message: 'Ad deleted successfully' });
  } catch (error: any) {
    console.error('Error deleting ad:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get ad analytics
router.get('/:adId/analytics', protect, requireAuth, async (req, res) => {
  try {
    const userEmail = req.user?.email;
    const { adId } = req.params;

    if (!userEmail) {
      return res.status(401).json({ error: 'User email not found' });
    }

    // Find ad and verify ownership
    const ad = await AdModel.findById(adId);
    if (!ad) {
      return res.status(404).json({ error: 'Ad not found' });
    }

    if (ad.contactEmail !== userEmail) {
      return res.status(403).json({ error: 'Not authorized to view this ad analytics' });
    }

    const analytics = {
      impressions: ad.impressions,
      clicks: ad.clicks,
      conversions: ad.conversions,
      totalSpent: ad.totalSpent,
      ctr: ad.impressions > 0 ? (ad.clicks / ad.impressions * 100).toFixed(2) : '0.00',
      avgCostPerClick: ad.clicks > 0 ? (ad.totalSpent / ad.clicks).toFixed(2) : '0.00',
      remainingBudget: Math.max(0, ad.totalBudget - ad.totalSpent)
    };

    res.json({ success: true, analytics });
  } catch (error: any) {
    console.error('Error fetching ad analytics:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Admin routes (for platform management)

// Get all ads (admin only)
router.get('/admin/all', protect, requireAuth, async (req, res) => {
  try {
    // In a real app, you'd check if user is admin
    const { page = 1, limit = 20, status } = req.query;
    
    const query: any = {};
    if (status) {
      if (status === 'active') {
        query.isActive = true;
      } else if (status === 'inactive') {
        query.isActive = false;
      } else if (status === 'paid') {
        query.paymentStatus = 'paid';
      } else if (status === 'unpaid') {
        query.paymentStatus = 'pending';
      }
    }

    const ads = await AdModel.find(query)
      .sort({ createdAt: -1 })
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit));

    const total = await AdModel.countDocuments(query);

    res.json({
      success: true,
      ads,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (error: any) {
    console.error('Error fetching all ads:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Manual approve/reject ad (admin only)
router.post('/admin/:adId/approve', protect, requireAuth, async (req, res) => {
  try {
    // In a real app, you'd check if user is admin
    const { adId } = req.params;
    const { approved, reason } = req.body;

    if (typeof approved !== 'boolean') {
      return res.status(400).json({ error: 'approved field must be boolean' });
    }

    if (!reason || typeof reason !== 'string') {
      return res.status(400).json({ error: 'reason field is required' });
    }

    await adApprovalService.manualApproval(adId, approved, reason, req.user?.email);

    const updatedAd = await AdModel.findById(adId);
    res.json({ success: true, ad: updatedAd });
  } catch (error: any) {
    console.error('Error in manual approval:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Re-analyze ad with AI (admin only)
router.post('/admin/:adId/reanalyze', protect, requireAuth, async (req, res) => {
  try {
    // In a real app, you'd check if user is admin
    const { adId } = req.params;

    await adApprovalService.reanalyzeAd(adId);

    const updatedAd = await AdModel.findById(adId);
    res.json({ success: true, ad: updatedAd });
  } catch (error: any) {
    console.error('Error re-analyzing ad:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get pending ads for review (admin only)
router.get('/admin/pending', protect, requireAuth, async (req, res) => {
  try {
    // In a real app, you'd check if user is admin
    const pendingAds = await adApprovalService.getPendingAds();
    res.json({ success: true, ads: pendingAds });
  } catch (error: any) {
    console.error('Error fetching pending ads:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get platform analytics (admin only)
router.get('/admin/analytics', protect, requireAuth, async (req, res) => {
  try {
    // In a real app, you'd check if user is admin
    const totalAds = await AdModel.countDocuments();
    const activeAds = await AdModel.countDocuments({ isActive: true });
    const paidAds = await AdModel.countDocuments({ paymentStatus: 'paid' });
    
    const totalImpressions = await AdModel.aggregate([
      { $group: { _id: null, total: { $sum: '$impressions' } } }
    ]);
    
    const totalClicks = await AdModel.aggregate([
      { $group: { _id: null, total: { $sum: '$clicks' } } }
    ]);
    
    const totalRevenue = await AdModel.aggregate([
      { $group: { _id: null, total: { $sum: '$totalSpent' } } }
    ]);

    res.json({
      success: true,
      analytics: {
        totalAds,
        activeAds,
        paidAds,
        totalImpressions: totalImpressions[0]?.total || 0,
        totalClicks: totalClicks[0]?.total || 0,
        totalRevenue: totalRevenue[0]?.total || 0,
        averageCTR: totalImpressions[0]?.total > 0 
          ? ((totalClicks[0]?.total || 0) / totalImpressions[0].total * 100).toFixed(2)
          : '0.00'
      }
    });
  } catch (error: any) {
    console.error('Error fetching platform analytics:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router; 