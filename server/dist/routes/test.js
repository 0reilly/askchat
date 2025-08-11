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
const bflImageService_1 = require("../services/bflImageService");
const router = express_1.default.Router();
// Test endpoint for Flux Kontext Pro
router.post('/flux', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { prompt, imageUrl } = req.body;
        console.log('🧪 Test endpoint called with:', { prompt, imageUrl });
        if (!prompt) {
            return res.status(400).json({ error: 'Prompt is required' });
        }
        // Call the Flux Kontext Pro service
        const result = yield (0, bflImageService_1.callBflFluxKontextPro)(prompt, imageUrl || null);
        console.log('✅ Test completed successfully:', result);
        res.json({
            success: true,
            imageUrl: result,
            prompt,
            inputImage: imageUrl || null
        });
    }
    catch (error) {
        console.error('❌ Test failed:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
}));
exports.default = router;
