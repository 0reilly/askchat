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
exports.callBflFluxDev = exports.callBflFluxKontextPro = void 0;
const axios_1 = __importDefault(require("axios"));
const dotenv_1 = __importDefault(require("dotenv"));
const replicate_1 = __importDefault(require("replicate"));
dotenv_1.default.config(); // Load environment variables
// Note: Replicate client automatically reads REPLICATE_API_TOKEN from process.env
if (!process.env.REPLICATE_API_TOKEN) {
    console.warn("Warning: REPLICATE_API_TOKEN environment variable is not set. Image generation will fail.");
    // throw new Error("FATAL ERROR: REPLICATE_API_TOKEN is not set.");
}
const replicate = new replicate_1.default();
const MODEL_VERSION = "black-forest-labs/flux-kontext-pro"; // Define the model name/version
// Keep this helper function if needed elsewhere, 
// but Replicate might handle image downloads if we pass URLs directly?
// For now, assume we still need it if the source image URL needs fetching.
// However, for img2img, we are passing the BASE64 data from the previous step.
function getImageAsBase64(url) {
    return __awaiter(this, void 0, void 0, function* () {
        console.log("Downloading image to convert to base64:", url);
        try {
            const response = yield axios_1.default.get(url, { responseType: 'arraybuffer' });
            if (response.status !== 200) {
                throw new Error(`Failed to download image: Status code ${response.status}`);
            }
            const buffer = Buffer.from(response.data);
            return buffer.toString('base64');
        }
        catch (error) {
            console.error(`Error fetching or converting image from ${url}:`, error.message);
            throw new Error(`Could not retrieve image for editing: ${error.message}`);
        }
    });
}
// Refactored function using Replicate client predictions for Flux Kontext Pro
// Accept full URI or null
const callBflFluxKontextPro = (prompt, imageUri) => __awaiter(void 0, void 0, void 0, function* () {
    console.log(`Submitting Replicate prediction task for ${MODEL_VERSION}. Prompt: "${prompt}", Image URI provided: ${!!imageUri}`);
    // Construct the input object for Flux Kontext Pro
    const input = {
        prompt: prompt,
        aspect_ratio: "match_input_image", // Use match_input_image for better compatibility
        output_format: "png", // Default to PNG for better quality
        safety_tolerance: 2, // Default safety tolerance
        prompt_upsampling: true, // Enable automatic prompt improvement
    };
    // Handle img2img case - Use URI directly
    if (imageUri) {
        console.log('Adding input_image for image editing...');
        // Pass the full data URI OR a public URL directly to Replicate
        input.input_image = imageUri;
    }
    console.log('Replicate Input Payload:', JSON.stringify(input).substring(0, 200) + '...');
    try {
        console.log("Creating Replicate prediction...");
        // Step 1: Create the prediction
        let prediction = yield replicate.predictions.create({
            model: MODEL_VERSION,
            input: input,
            // We could add webhook here later if needed
        });
        console.log(`Prediction created. ID: ${prediction.id}, Status: ${prediction.status}. Waiting for completion...`);
        // Step 2: Wait for the prediction to complete
        prediction = yield replicate.wait(prediction, {
        // Optional: Add interval/timeout if needed
        // interval: 1000, 
        // timeout: 60000, // Example: 60 seconds timeout
        });
        console.log(`Prediction finished. Final status: ${prediction.status}`);
        // Step 3: Check status and extract output URL
        if (prediction.status === "succeeded") {
            console.log("Replicate prediction succeeded. Raw output:", JSON.stringify(prediction.output));
            if (Array.isArray(prediction.output) && prediction.output.length > 0 && typeof prediction.output[0] === 'string') {
                const imageUrl = prediction.output[0];
                console.log("Image generated successfully (Replicate). URL:", imageUrl.substring(0, 50) + '...');
                return imageUrl;
            }
            else if (typeof prediction.output === 'string') {
                // Handle case where output is a direct string URL
                console.log("Image generated successfully (Replicate). Direct URL:", prediction.output.substring(0, 50) + '...');
                return prediction.output;
            }
            else {
                console.error("Replicate prediction succeeded, but output format was unexpected:", prediction.output);
                throw new Error("Image generation succeeded, but failed to get URL from Replicate output.");
            }
        }
        else if (prediction.status === "failed" || prediction.status === "canceled") {
            console.error("Replicate prediction failed or was canceled:", prediction.error || "No error details provided.");
            throw new Error(`Image generation ${prediction.status}: ${prediction.error || 'Unknown reason'}`);
        }
        else {
            // Should not happen if replicate.wait() finished correctly
            console.error(`Replicate prediction ended with unexpected status: ${prediction.status}`);
            throw new Error(`Image generation ended with unexpected status: ${prediction.status}`);
        }
    }
    catch (error) {
        console.error("Error during Replicate prediction lifecycle:", error);
        throw new Error(`Image generation failed (Replicate): ${error.message || 'Unknown error'}`);
    }
});
exports.callBflFluxKontextPro = callBflFluxKontextPro;
// Keep backward compatibility alias
exports.callBflFluxDev = exports.callBflFluxKontextPro;
// Remove previous BFL API interfaces and endpoint constants if no longer needed
// interface BflSubmitResponse { ... }
// interface BflResultResponse { ... }
// const API_ENDPOINTS = { ... } 
