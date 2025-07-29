import axios from 'axios';
import dotenv from 'dotenv';
import Replicate from 'replicate';

dotenv.config(); // Load environment variables

// Note: Replicate client automatically reads REPLICATE_API_TOKEN from process.env
if (!process.env.REPLICATE_API_TOKEN) {
    console.warn("Warning: REPLICATE_API_TOKEN environment variable is not set. Image generation will fail.");
    // throw new Error("FATAL ERROR: REPLICATE_API_TOKEN is not set.");
}

const replicate = new Replicate();
const MODEL_VERSION = "black-forest-labs/flux-dev"; // Define the model name/version

// Keep this helper function if needed elsewhere, 
// but Replicate might handle image downloads if we pass URLs directly?
// For now, assume we still need it if the source image URL needs fetching.
// However, for img2img, we are passing the BASE64 data from the previous step.
async function getImageAsBase64(url: string): Promise<string> { 
    console.log("Downloading image to convert to base64:", url);
    try {
        const response = await axios.get<ArrayBuffer>(url, { responseType: 'arraybuffer' });
        if (response.status !== 200) {
            throw new Error(`Failed to download image: Status code ${response.status}`);
        }
        const buffer = Buffer.from(response.data);
        return buffer.toString('base64');
    } catch (error: any) {
        console.error(`Error fetching or converting image from ${url}:`, error.message);
        throw new Error(`Could not retrieve image for editing: ${error.message}`);
    }
}

// Refactored function using Replicate client predictions
// Accept full URI or null
export const callBflFluxDev = async (prompt: string, imageUri?: string | null): Promise<string> => {
  console.log(`Submitting Replicate prediction task for ${MODEL_VERSION}. Prompt: "${prompt}", Image URI provided: ${!!imageUri}`);

  // Construct the input object 
  const input: any = {
    prompt: prompt,
    aspect_ratio: "1:1", 
    megapixels: "1",      
    num_inference_steps: 28,
    guidance: 3.5,
    output_format: "webp", 
    go_fast: true,       
    // ...
  };

  // Handle img2img case - Use URI directly
  if (imageUri) {
    console.log('Adding image URI input and prompt_strength for img2img...');
    // Pass the full data URI OR a public URL directly to Replicate
    input.image = imageUri; 
    input.prompt_strength = 0.85; 
  }

  console.log('Replicate Input Payload:', JSON.stringify(input).substring(0, 200) + '...'); 

  try {
    console.log("Creating Replicate prediction...");
    // Step 1: Create the prediction
    let prediction = await replicate.predictions.create({
      model: MODEL_VERSION,
      input: input,
      // We could add webhook here later if needed
    });

    console.log(`Prediction created. ID: ${prediction.id}, Status: ${prediction.status}. Waiting for completion...`);

    // Step 2: Wait for the prediction to complete
    prediction = await replicate.wait(prediction, { 
        // Optional: Add interval/timeout if needed
        // interval: 1000, 
        // timeout: 60000, // Example: 60 seconds timeout
    }); 

    console.log(`Prediction finished. Final status: ${prediction.status}`);

    // Step 3: Check status and extract output URL
    if (prediction.status === "succeeded") {
        if (Array.isArray(prediction.output) && prediction.output.length > 0 && typeof prediction.output[0] === 'string') {
            const imageUrl = prediction.output[0];
            console.log("Image generated successfully (Replicate). URL:", imageUrl.substring(0, 50) + '...');
            return imageUrl;
        } else {
            console.error("Replicate prediction succeeded, but output format was unexpected:", prediction.output);
            throw new Error("Image generation succeeded, but failed to get URL from Replicate output.");
        }
    } else if (prediction.status === "failed" || prediction.status === "canceled") {
        console.error("Replicate prediction failed or was canceled:", prediction.error || "No error details provided.");
        throw new Error(`Image generation ${prediction.status}: ${prediction.error || 'Unknown reason'}`);
    } else {
        // Should not happen if replicate.wait() finished correctly
        console.error(`Replicate prediction ended with unexpected status: ${prediction.status}`);
        throw new Error(`Image generation ended with unexpected status: ${prediction.status}`);
    }

  } catch (error: any) {
    console.error("Error during Replicate prediction lifecycle:", error);
    throw new Error(`Image generation failed (Replicate): ${error.message || 'Unknown error'}`);
  }
};

// Remove previous BFL API interfaces and endpoint constants if no longer needed
// interface BflSubmitResponse { ... }
// interface BflResultResponse { ... }
// const API_ENDPOINTS = { ... } 