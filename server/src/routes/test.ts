import express from 'express';
import { callBflFluxKontextPro } from '../services/bflImageService';

const router = express.Router();

// Test endpoint for Flux Kontext Pro
router.post('/flux', async (req, res) => {
  try {
    const { prompt, imageUrl } = req.body;
    
    console.log('🧪 Test endpoint called with:', { prompt, imageUrl });
    
    if (!prompt) {
      return res.status(400).json({ error: 'Prompt is required' });
    }
    
    // Call the Flux Kontext Pro service
    const result = await callBflFluxKontextPro(prompt, imageUrl || null);
    
    console.log('✅ Test completed successfully:', result);
    
    res.json({ 
      success: true, 
      imageUrl: result,
      prompt,
      inputImage: imageUrl || null
    });
    
  } catch (error: any) {
    console.error('❌ Test failed:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

export default router;
