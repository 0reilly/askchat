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
exports.describeImageWithClaude = describeImageWithClaude;
const sdk_1 = require("@anthropic-ai/sdk");
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
// Validate ANTHROPIC_API_KEY
if (!process.env.ANTHROPIC_API_KEY) {
    console.warn('ANTHROPIC_API_KEY is not set. Image description via Claude will fail.');
}
const anthropic = new sdk_1.Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
});
const CLAUDE_VISION_MODEL = 'claude-3-5-sonnet-20240620';
/**
 * Describes an image using the Anthropic Claude 3.5 Sonnet model.
 * @param imageDataUri The full base64 encoded data URI of the image (e.g., "data:image/jpeg;base64,...").
 * @param userPrompt Optional user prompt to provide context for the analysis.
 * @returns A promise that resolves with the description string.
 * @throws Throws an error if the API call fails or the input is invalid.
 */
function describeImageWithClaude(imageDataUri, userPrompt) {
    return __awaiter(this, void 0, void 0, function* () {
        console.log('[Claude Vision Service] Requesting description for provided image URI...');
        // 1. Validate and Parse Data URI
        const match = imageDataUri.match(/^data:(image\/\w+);base64,(.*)$/);
        if (!match) {
            throw new Error('Invalid image data URI format.');
        }
        const mediaType = match[1]; // Type assertion for clarity
        const base64Data = match[2];
        if (!base64Data) {
            throw new Error('No base64 data found in image URI.');
        }
        // 2. Make API Call to Anthropic
        try {
            const response = yield anthropic.messages.create({
                model: CLAUDE_VISION_MODEL,
                max_tokens: 1024, // Adjust as needed
                messages: [
                    {
                        role: 'user',
                        content: [
                            {
                                type: 'image',
                                source: {
                                    type: 'base64',
                                    media_type: mediaType,
                                    data: base64Data,
                                },
                            },
                            {
                                type: 'text',
                                text: userPrompt
                                    ? `The user wants to know: "${userPrompt}"\n\nAnalyze this image in detail and provide relevant information that would help answer their question. Include:\n- What you see in the image\n- Any text, numbers, or data visible\n- Style, composition, and context\n- Any details that relate to the user's question`
                                    : 'Analyze this image in detail. Describe what you see, including objects, text, style, composition, and any other relevant details that would be useful for understanding the image content.'
                            },
                        ],
                    },
                ],
            });
            console.log('[Claude Vision Service] Received response from Anthropic.');
            // 3. Extract Description (with type checking)
            const firstContentBlock = response.content[0];
            if (firstContentBlock && firstContentBlock.type === 'text') {
                const description = firstContentBlock.text.trim();
                console.log('[Claude Vision Service] Extracted description.');
                return description;
            }
            else {
                console.error('[Claude Vision Service] Unexpected response format: First content block is not text.', JSON.stringify(response, null, 2));
                throw new Error('Failed to extract description from Claude response. Unexpected format.');
            }
        }
        catch (error) {
            console.error('[Claude Vision Service] Error calling Anthropic API:', error);
            // Rethrow a more specific error or handle different Anthropic errors
            throw new Error(`Failed to get description from Claude: ${error.message || 'Unknown error'}`);
        }
    });
}
// Remove the old Replicate-based function
/*
import Replicate from 'replicate';
// ... (rest of old Replicate code)
export async function describeImageWithMolmo(imageDataUri: string): Promise<string> {
    // ... (old implementation)
}
*/ 
