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
const express_1 = __importDefault(require("express"));
const Ad_1 = __importDefault(require("../models/Ad"));
const adService_1 = require("../services/adService");
const adApprovalService_1 = require("../services/adApprovalService");
const auth_1 = require("../middleware/auth");
const router = express_1.default.Router();
// Public route to get ad for conversation (used by chat system)
router.post('/relevant', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { messages } = req.body;
        if (!Array.isArray(messages)) {
            return res.status(400).json({ error: 'Messages array is required' });
        }
        const result = yield adService_1.adService.getRelevantAdForConversation(messages);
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
    }
    catch (error) {
        console.error('Error getting relevant ad:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}));
// Record ad click
router.post('/click/:adId', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { adId } = req.params;
        yield adService_1.adService.recordClick(adId);
        res.json({ success: true });
    }
    catch (error) {
        console.error('Error recording ad click:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}));
// Self-service ad management routes (require authentication)
// Get all ads for the current user (based on email)
router.get('/my-ads', auth_1.protect, auth_1.requireAuth, (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const userEmail = (_a = req.user) === null || _a === void 0 ? void 0 : _a.email;
        if (!userEmail) {
            return res.status(401).json({ error: 'User email not found' });
        }
        const ads = yield Ad_1.default.find({ contactEmail: userEmail })
            .sort({ createdAt: -1 });
        res.json({ success: true, ads });
    }
    catch (error) {
        console.error('Error fetching user ads:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}));
// Create new ad
router.post('/create', auth_1.protect, auth_1.requireAuth, (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const userEmail = (_a = req.user) === null || _a === void 0 ? void 0 : _a.email;
        if (!userEmail) {
            return res.status(401).json({ error: 'User email not found' });
        }
        const { title, description, url, imageUrl, company, keywords, categories, billingModel, costPerClick, costPerMille, dailyBudget, totalBudget, targetAudience, startDate, endDate } = req.body;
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
        const newAd = new Ad_1.default({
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
        const savedAd = yield newAd.save();
        // Trigger automatic AI approval in the background
        // Don't await this to avoid blocking the response
        adApprovalService_1.adApprovalService.processAdApproval(savedAd._id.toString()).catch(error => {
            console.error('Error in background ad approval:', error);
        });
        res.status(201).json({ success: true, ad: savedAd });
    }
    catch (error) {
        console.error('Error creating ad:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}));
// Update ad
router.put('/:adId', auth_1.protect, auth_1.requireAuth, (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const userEmail = (_a = req.user) === null || _a === void 0 ? void 0 : _a.email;
        const { adId } = req.params;
        if (!userEmail) {
            return res.status(401).json({ error: 'User email not found' });
        }
        // Find ad and verify ownership
        const ad = yield Ad_1.default.findById(adId);
        if (!ad) {
            return res.status(404).json({ error: 'Ad not found' });
        }
        if (ad.contactEmail !== userEmail) {
            return res.status(403).json({ error: 'Not authorized to edit this ad' });
        }
        const { title, description, url, imageUrl, company, keywords, categories, billingModel, costPerClick, costPerMille, dailyBudget, totalBudget, targetAudience, startDate, endDate, isActive } = req.body;
        // Update fields
        if (title !== undefined)
            ad.title = title;
        if (description !== undefined)
            ad.description = description;
        if (url !== undefined)
            ad.url = url;
        if (imageUrl !== undefined)
            ad.imageUrl = imageUrl;
        if (company !== undefined)
            ad.company = company;
        if (keywords !== undefined)
            ad.keywords = keywords;
        if (categories !== undefined)
            ad.categories = categories;
        if (totalBudget !== undefined) {
            if (totalBudget < 100) {
                return res.status(400).json({ error: 'Minimum total budget is $1.00' });
            }
            ad.totalBudget = totalBudget;
        }
        if (billingModel !== undefined)
            ad.billingModel = billingModel;
        if (costPerClick !== undefined)
            ad.costPerClick = costPerClick;
        if (costPerMille !== undefined)
            ad.costPerMille = costPerMille;
        if (dailyBudget !== undefined)
            ad.dailyBudget = dailyBudget;
        if (targetAudience !== undefined)
            ad.targetAudience = targetAudience;
        if (startDate !== undefined)
            ad.startDate = new Date(startDate);
        if (endDate !== undefined)
            ad.endDate = endDate ? new Date(endDate) : undefined;
        if (isActive !== undefined && ad.paymentStatus === 'paid')
            ad.isActive = isActive; // Can only activate if paid
        const updatedAd = yield ad.save();
        res.json({ success: true, ad: updatedAd });
    }
    catch (error) {
        console.error('Error updating ad:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}));
// Delete ad
router.delete('/:adId', auth_1.protect, auth_1.requireAuth, (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const userEmail = (_a = req.user) === null || _a === void 0 ? void 0 : _a.email;
        const { adId } = req.params;
        if (!userEmail) {
            return res.status(401).json({ error: 'User email not found' });
        }
        // Find ad and verify ownership
        const ad = yield Ad_1.default.findById(adId);
        if (!ad) {
            return res.status(404).json({ error: 'Ad not found' });
        }
        if (ad.contactEmail !== userEmail) {
            return res.status(403).json({ error: 'Not authorized to delete this ad' });
        }
        yield Ad_1.default.findByIdAndDelete(adId);
        res.json({ success: true, message: 'Ad deleted successfully' });
    }
    catch (error) {
        console.error('Error deleting ad:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}));
// Get ad analytics
router.get('/:adId/analytics', auth_1.protect, auth_1.requireAuth, (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const userEmail = (_a = req.user) === null || _a === void 0 ? void 0 : _a.email;
        const { adId } = req.params;
        if (!userEmail) {
            return res.status(401).json({ error: 'User email not found' });
        }
        // Find ad and verify ownership
        const ad = yield Ad_1.default.findById(adId);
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
    }
    catch (error) {
        console.error('Error fetching ad analytics:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}));
// Admin routes (for platform management)
// Get all ads (admin only)
router.get('/admin/all', auth_1.protect, auth_1.requireAuth, (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // In a real app, you'd check if user is admin
        const { page = 1, limit = 20, status } = req.query;
        const query = {};
        if (status) {
            if (status === 'active') {
                query.isActive = true;
            }
            else if (status === 'inactive') {
                query.isActive = false;
            }
            else if (status === 'paid') {
                query.paymentStatus = 'paid';
            }
            else if (status === 'unpaid') {
                query.paymentStatus = 'pending';
            }
        }
        const ads = yield Ad_1.default.find(query)
            .sort({ createdAt: -1 })
            .limit(Number(limit))
            .skip((Number(page) - 1) * Number(limit));
        const total = yield Ad_1.default.countDocuments(query);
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
    }
    catch (error) {
        console.error('Error fetching all ads:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}));
// Manual approve/reject ad (admin only)
router.post('/admin/:adId/approve', auth_1.protect, auth_1.requireAuth, (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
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
        yield adApprovalService_1.adApprovalService.manualApproval(adId, approved, reason, (_a = req.user) === null || _a === void 0 ? void 0 : _a.email);
        const updatedAd = yield Ad_1.default.findById(adId);
        res.json({ success: true, ad: updatedAd });
    }
    catch (error) {
        console.error('Error in manual approval:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}));
// Re-analyze ad with AI (admin only)
router.post('/admin/:adId/reanalyze', auth_1.protect, auth_1.requireAuth, (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // In a real app, you'd check if user is admin
        const { adId } = req.params;
        yield adApprovalService_1.adApprovalService.reanalyzeAd(adId);
        const updatedAd = yield Ad_1.default.findById(adId);
        res.json({ success: true, ad: updatedAd });
    }
    catch (error) {
        console.error('Error re-analyzing ad:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}));
// Get pending ads for review (admin only)
router.get('/admin/pending', auth_1.protect, auth_1.requireAuth, (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // In a real app, you'd check if user is admin
        const pendingAds = yield adApprovalService_1.adApprovalService.getPendingAds();
        res.json({ success: true, ads: pendingAds });
    }
    catch (error) {
        console.error('Error fetching pending ads:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}));
// Get platform analytics (admin only)
router.get('/admin/analytics', auth_1.protect, auth_1.requireAuth, (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c, _d, _e;
    try {
        // In a real app, you'd check if user is admin
        const totalAds = yield Ad_1.default.countDocuments();
        const activeAds = yield Ad_1.default.countDocuments({ isActive: true });
        const paidAds = yield Ad_1.default.countDocuments({ paymentStatus: 'paid' });
        const totalImpressions = yield Ad_1.default.aggregate([
            { $group: { _id: null, total: { $sum: '$impressions' } } }
        ]);
        const totalClicks = yield Ad_1.default.aggregate([
            { $group: { _id: null, total: { $sum: '$clicks' } } }
        ]);
        const totalRevenue = yield Ad_1.default.aggregate([
            { $group: { _id: null, total: { $sum: '$totalSpent' } } }
        ]);
        res.json({
            success: true,
            analytics: {
                totalAds,
                activeAds,
                paidAds,
                totalImpressions: ((_a = totalImpressions[0]) === null || _a === void 0 ? void 0 : _a.total) || 0,
                totalClicks: ((_b = totalClicks[0]) === null || _b === void 0 ? void 0 : _b.total) || 0,
                totalRevenue: ((_c = totalRevenue[0]) === null || _c === void 0 ? void 0 : _c.total) || 0,
                averageCTR: ((_d = totalImpressions[0]) === null || _d === void 0 ? void 0 : _d.total) > 0
                    ? ((((_e = totalClicks[0]) === null || _e === void 0 ? void 0 : _e.total) || 0) / totalImpressions[0].total * 100).toFixed(2)
                    : '0.00'
            }
        });
    }
    catch (error) {
        console.error('Error fetching platform analytics:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}));
exports.default = router;
