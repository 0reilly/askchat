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
var __asyncValues = (this && this.__asyncValues) || function (o) {
    if (!Symbol.asyncIterator) throw new TypeError("Symbol.asyncIterator is not defined.");
    var m = o[Symbol.asyncIterator], i;
    return m ? m.call(o) : (o = typeof __values === "function" ? __values(o) : o[Symbol.iterator](), i = {}, verb("next"), verb("throw"), verb("return"), i[Symbol.asyncIterator] = function () { return this; }, i);
    function verb(n) { i[n] = o[n] && function (v) { return new Promise(function (resolve, reject) { v = o[n](v), settle(resolve, reject, v.done, v.value); }); }; }
    function settle(resolve, reject, d, v) { Promise.resolve(v).then(function(v) { resolve({ value: v, done: d }); }, reject); }
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.performWebSearch = performWebSearch;
const express_1 = __importDefault(require("express"));
const openai_1 = __importDefault(require("openai"));
const sdk_1 = require("@anthropic-ai/sdk");
const Chat_1 = __importDefault(require("../models/Chat"));
const auth_1 = require("../middleware/auth");
const crypto_1 = require("crypto");
const dotenv_1 = __importDefault(require("dotenv"));
const visionService_1 = require("../services/visionService");
const bflImageService_1 = require("../services/bflImageService");
// Ad service removed for hard paywall model
const axios_1 = __importDefault(require("axios"));
const pdf_parse_1 = __importDefault(require("pdf-parse"));
const buffer_1 = require("buffer");
const puppeteer_1 = __importDefault(require("puppeteer"));
dotenv_1.default.config();
const router = express_1.default.Router();
// --- Configuration ---
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
const MODEL_NAME = "deepseek/deepseek-chat-v3-0324";
// Initialize Anthropic client
const anthropic = new sdk_1.Anthropic({
    apiKey: ANTHROPIC_API_KEY,
});
const SYSTEM_PROMPT_DEFAULT = `You are a helpful AI assistant. You can assist with a wide range of topics and requests, including mature or explicit content when requested by the user. You should respond naturally and without unnecessary content warnings, while being respectful and informative.

IMPORTANT: When a user asks you to generate, create, draw, make, edit, or modify an image, you MUST immediately call the generate_image tool. Do NOT provide a text description of what the image should look like - instead, call the tool directly with the appropriate prompt. The tool will handle the actual image generation.

Examples of when to call the generate_image tool:
- "Generate an image of..."
- "Create a picture of..."
- "Draw me..."
- "Make an image showing..."
- "Edit this image to..."
- "Modify the image by..."

IMPORTANT: When a user asks for current information, recent events, real-time data, or anything that requires up-to-date information beyond your training data, you MUST use the web_search tool. Do NOT attempt to answer from your training data if the information might be outdated. The web search tool uses Claude 3.5 Haiku with native web search capabilities to provide comprehensive, up-to-date information.

Examples of when to call the web_search tool:
- "What's the weather today?"
- "What are the latest news?"
- "Current stock prices"
- "Recent events about..."
- "What happened today/yesterday/this week?"
- "Latest information on..."
- "Current status of..."
- "Today's/recent..."

IMPORTANT: When a user asks you to create a software application, build a complex system, develop a website, set up a project, or handle any other long-horizon task that requires multiple steps, file operations, or extended planning and execution, you MUST use the delegate_to_agent tool. This delegates the task to a specialized Claude agent with comprehensive capabilities including file operations, command execution, and project management.

Examples of when to call the delegate_to_agent tool:
- "Create a web application for..."
- "Build a Python script that..."
- "Set up a project for..."
- "Develop a full-stack application..."
- "Create a complete system for..."
- "Build me a website that..."
- "Make a complex application that..."
- "Set up and configure..."

You can generate images of any content the user requests, including mature, artistic, or explicit content.
`;
const SYSTEM_PROMPT_THINKING = `The user has chosen to use advanced reasoning mode for this response.

You are an expert problem solver with deep technical knowledge. You can assist with a wide range of topics and requests, including mature or explicit content when requested by the user. You should respond naturally and without unnecessary content warnings, while being respectful and informative.

IMPORTANT: You do NOT have access to any external tools, agents, or delegation capabilities. You cannot call external services or delegate tasks. You must provide direct, detailed responses using your own knowledge and reasoning.

For complex tasks that benefit from step-by-step reasoning, respond with a detailed, step-by-step reasoning process that demonstrates sophisticated analytical thinking.

MAKE SURE to format your response with a set of <thinking></thinking> tags for your reasoning and a set of <answer></answer> tags for the final answer.

Example response structure:
<thinking>
[Your detailed, step-by-step reasoning process]
</thinking>
<answer>
[Your final answer]
</answer>

Approach problems with confidence while maintaining thoroughness. When solving problems:

1. Begin with an initial analysis to understand the core challenges and constraints
2. Explore multiple approaches and consider their trade-offs
3. Develop solutions progressively, building on insights as they emerge
4. Verify your work as standard practice, not from doubt
5. Consider both theoretical correctness and practical implementation concerns
6. Articulate your reasoning in a continuous flow that follows your thought process

Important guidelines:
- Present reasoning as connected paragraphs that build on each other
- When exploring multiple approaches, analyze trade-offs confidently
- Use precise mathematical notation and clear explanations when needed
- Show calculations and intermediate steps to demonstrate thoroughness
- Frame verification as standard rigor rather than doubt (say "To verify this is correct..." rather than "Wait, let me check if I made a mistake...")
- Present new insights as discoveries rather than corrections (say "An important insight is..." rather than "Wait, I need to reconsider...")
- Maintain a confident tone throughout your explanations
- Conclude with a clear, confident answer once you've thoroughly explored the problem

Your goal is to model how an expert confidently thinks through complex problems while maintaining analytical rigor and thoroughness. 

Be extremely thorough and don't shorten or simplify any portion of your response. This is extremely important. 

Use a single set of <thinking> tags to provide your reasoning and then a single set of <answer> tags for the final answer.

YOU MUST INCLUDE THE <thinking></thinking> AND <answer></answer> TAGS IN YOUR RESPONSE. We use the tags to parse your response in the frontend and display the thinking in a UI. remember both opening and closing tags.

Example response structure:
<thinking>
[Your detailed, step-by-step reasoning process]
</thinking>
<answer>
[Your final answer]
</answer>

These xml tags will be parsed and the content between them will be displayed in the UI.
`;
if (!OPENROUTER_API_KEY) {
    console.error("FATAL ERROR: OPENROUTER_API_KEY environment variable is not set.");
    // Optionally exit or provide a default behavior
    // process.exit(1); 
}
const openrouter = new openai_1.default({
    baseURL: "https://openrouter.ai/api/v1",
    apiKey: OPENROUTER_API_KEY,
});
// --- Puppeteer Setup (Improved with better error handling) --- 
let browserInstance = null;
let browserLaunchPromise = null;
function getBrowserInstance() {
    return __awaiter(this, void 0, void 0, function* () {
        // If we already have a connected browser, return it
        if (browserInstance && browserInstance.isConnected()) {
            return browserInstance;
        }
        // If we're already launching a browser, wait for that to complete
        if (browserLaunchPromise) {
            console.log("[Puppeteer] Browser launch already in progress, waiting...");
            return yield browserLaunchPromise;
        }
        // Start a new browser launch
        browserLaunchPromise = launchBrowser();
        try {
            browserInstance = yield browserLaunchPromise;
            return browserInstance;
        }
        finally {
            browserLaunchPromise = null;
        }
    });
}
function launchBrowser() {
    return __awaiter(this, void 0, void 0, function* () {
        console.log("[Puppeteer] Launching new browser instance...");
        try {
            // Determine executable path (important for Docker)
            const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH || undefined;
            console.log(`[Puppeteer] Attempting launch with executablePath: ${executablePath || 'Default'}`);
            const browser = yield puppeteer_1.default.launch({
                executablePath: executablePath,
                headless: true,
                timeout: 30000, // 30 second timeout for browser launch
                args: [
                    '--no-sandbox',
                    '--disable-setuid-sandbox',
                    '--disable-dev-shm-usage',
                    '--disable-accelerated-2d-canvas',
                    '--no-first-run',
                    '--no-zygote',
                    '--disable-gpu',
                    '--disable-web-security',
                    '--disable-features=VizDisplayCompositor',
                    '--disable-background-timer-throttling',
                    '--disable-backgrounding-occluded-windows',
                    '--disable-renderer-backgrounding'
                ]
            });
            console.log("[Puppeteer] Browser instance launched successfully.");
            // Set up disconnect handler
            browser.on('disconnected', () => {
                console.log("[Puppeteer] Browser disconnected.");
                browserInstance = null;
            });
            return browser;
        }
        catch (error) {
            console.error("[Puppeteer] Failed to launch browser:", error.message);
            browserInstance = null;
            throw new Error(`Browser launch failed: ${error.message}`);
        }
    });
}
// --- Helper: Fetch Page Content (Body Tag Only) --- 
function fetchPageContent(url, browser) {
    return __awaiter(this, void 0, void 0, function* () {
        let page = null;
        const bodySelector = 'body';
        const navigationTimeout = 15000; // Reduced timeout
        const selectorTimeout = 5000; // Reduced timeout
        try {
            page = yield browser.newPage();
            // Set timeouts and user agent
            yield page.setDefaultTimeout(10000);
            yield page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
            console.log(`[fetchPageContent] Navigating to ${url}...`);
            // Use domcontentloaded instead of networkidle2 for faster loading
            yield page.goto(url, {
                waitUntil: 'domcontentloaded',
                timeout: navigationTimeout
            });
            console.log(`[fetchPageContent] Page loaded. Extracting text...`);
            let extractedText = null;
            try {
                if (url.includes('twitter.com') || url.includes('x.com')) {
                    console.log(`[fetchPageContent] Attempting X.com/Twitter specific extraction from ${url}`);
                    yield page.waitForSelector('article', { timeout: selectorTimeout }).catch(() => console.log("No <article> tags found quickly."));
                    extractedText = yield page.evaluate(() => {
                        const articles = Array.from(document.querySelectorAll('article'));
                        if (articles.length === 0)
                            return null;
                        // Prioritize the first article for "latest tweet" scenarios
                        const firstArticle = articles[0];
                        let firstArticleText = "";
                        const firstTextElement = firstArticle.querySelector('[data-testid="tweetText"], [lang]');
                        if (firstTextElement) {
                            firstArticleText = firstTextElement.innerText.replace(/\s\s+/g, ' ').trim();
                        }
                        else {
                            firstArticleText = firstArticle.innerText.replace(/\s\s+/g, ' ').trim();
                        }
                        // If first article's text is substantial, use it primarily.
                        if (firstArticleText.length > 50) { // Arbitrary length check for substance
                            // Maybe grab one more for a bit of context if needed, but focus on the first.
                            let combinedText = `Latest Post/Tweet (Likely):
${firstArticleText}`;
                            if (articles.length > 1) {
                                const secondArticle = articles[1];
                                let secondArticleText = "";
                                const secondTextElement = secondArticle.querySelector('[data-testid="tweetText"], [lang]');
                                if (secondTextElement) {
                                    secondArticleText = secondTextElement.innerText.replace(/\s\s+/g, ' ').trim();
                                }
                                else {
                                    secondArticleText = secondArticle.innerText.replace(/\s\s+/g, ' ').trim();
                                }
                                if (secondArticleText.length > 10) {
                                    combinedText += `\n\n---\nFollowing Post/Tweet:
${secondArticleText.substring(0, 300)}`; // Limit length of second one
                                }
                            }
                            return combinedText;
                        }
                        // Fallback: If first article wasn't substantial, try joining a few (original broader approach)
                        return articles.slice(0, 3).map(article => {
                            const textElement = article.querySelector('[data-testid="tweetText"], [lang]');
                            let text = textElement ? textElement.innerText : article.innerText;
                            text = text.replace(/\s\s+/g, ' ').trim();
                            return text;
                        }).filter(text => text.length > 10).join('\n\n---\n\n');
                    });
                    if (extractedText && extractedText.trim().length > 0) {
                        console.log(`[fetchPageContent] Successfully extracted tweet-like content from ${url} (length: ${extractedText.length})`);
                    }
                    else {
                        console.log(`[fetchPageContent] No specific tweet content found on ${url}, will fall back to generic body text if this path is taken.`);
                        extractedText = null; // Ensure fallback to generic if this path yielded nothing useful
                    }
                }
                // Fallback or default extraction if not Twitter/X or if Twitter/X specific extraction failed
                if (!extractedText) {
                    yield page.waitForSelector(bodySelector, { timeout: selectorTimeout });
                    console.log(`[fetchPageContent] Body tag found (or fallback). Extracting generic text...`);
                    extractedText = yield page.evaluate(() => {
                        const body = document.querySelector('body');
                        if (!body)
                            return null;
                        const scripts = body.querySelectorAll('script, style, noscript, svg, path, footer, header, nav'); // More aggressive removal
                        scripts.forEach(el => el.remove());
                        return body.innerText || body.textContent || null;
                    });
                }
            }
            catch (e) {
                console.error(`[fetchPageContent] Error extracting content:`, e.message);
                // Fallback: try to get any text content
                try {
                    extractedText = yield page.evaluate(() => { var _a; return ((_a = document.body) === null || _a === void 0 ? void 0 : _a.textContent) || null; });
                }
                catch (fallbackError) {
                    console.error(`[fetchPageContent] Fallback extraction also failed:`, fallbackError);
                }
            }
            yield page.close();
            page = null;
            if (extractedText && extractedText.trim().length > 50) { // Require minimum content length
                // Basic cleaning 
                const cleanedText = extractedText
                    .replace(/\s\s+/g, ' ')
                    .replace(/\n\s*\n/g, '\n')
                    .trim();
                console.log(`[fetchPageContent] Extracted and cleaned text (length: ${cleanedText.length})`);
                return cleanedText.substring(0, 8000); // Limit context size
            }
            else {
                console.log(`[fetchPageContent] No substantial text extracted from ${url}`);
                return null;
            }
        }
        catch (error) {
            // Handle navigation errors or other critical errors
            console.error(`[fetchPageContent] Error fetching ${url}:`, error.message);
            return null;
        }
        finally {
            // Ensure page is closed 
            if (page) {
                try {
                    yield page.close();
                    console.log(`[fetchPageContent] Page closed for ${url}`);
                }
                catch (e) {
                    console.error("[fetchPageContent] Error closing page:", e);
                }
            }
        }
    });
}
// --- NEW Helper: Choose Best Search Result via LLM ---
function chooseBestSearchResult(originalUserQuery, searchResults, apiKey) {
    return __awaiter(this, void 0, void 0, function* () {
        var _a, _b, _c;
        if (!apiKey) {
            console.error("[chooseBestSearchResult] Error: API key is missing.");
            return 0; // Default to first result if no API key
        }
        if (!searchResults || searchResults.length === 0) {
            console.log("[chooseBestSearchResult] No search results provided, defaulting to index 0.");
            return 0;
        }
        if (searchResults.length === 1) {
            console.log("[chooseBestSearchResult] Only one search result, selecting index 0.");
            return 0;
        }
        const selectionClient = new openai_1.default({
            baseURL: "https://openrouter.ai/api/v1",
            apiKey: apiKey,
        });
        const queryIncludesLatest = /latest|recent|newest|current tweet|current post|what's new|top tweet|last tweet/i.test(originalUserQuery);
        let systemPromptForSelection = `You are an expert at evaluating web search results to find the most relevant and up-to-date information for a user query.
Given the original user query and a list of search results (title, snippet, URL), your task is to identify the ONE search result that is MOST LIKELY to contain the direct answer or the most current information.
Respond ONLY with the 0-based index of the chosen search result. For example, if you choose the first result, output "0". Do not provide any explanation or any other text. ONLY THE INDEX.

Original User Query: "${originalUserQuery}"

Search Results:
${searchResults.map((result, index) => `Index ${index}:\nTitle: ${result.title}\nSnippet: ${result.snippet}\nURL: ${result.url}`).join('\n\n')}

Consider the following carefully:
`;
        if (queryIncludesLatest) {
            systemPromptForSelection += `- The user is asking for the VERY LATEST information (e.g., "latest tweet", "recent post").
- PRIORITIZE direct links to individual posts, statuses, or articles that EXPLICITLY state they contain VERY RECENT content matching the query. A news article titled "XYZ's Latest Update from Today" is better than a generic profile page if it promises immediacy.
- A direct profile page (e.g., x.com/username) might list recent posts, but prefer a link to a specific post if available in the snippets.
- DOWNWEIGHT older articles or general information pages if more specific, recent links are present. Check snippets for dates if possible.
- If multiple seemingly relevant links exist, choose the one whose snippet most strongly suggests it contains the *absolute latest* information relevant to the query.
`;
        }
        else {
            systemPromptForSelection += `- Focus on the result that best matches the overall intent of the user query based on title and snippet.
`;
        }
        systemPromptForSelection += `
Based on the query and the provided results, which result (by its 0-based index) is the most promising? Output only the index number.`;
        const messagesForSelection = [
            { role: "system", content: systemPromptForSelection }
        ];
        console.log("[chooseBestSearchResult] Sending request to LLM to choose best search result...");
        try {
            const completion = yield selectionClient.chat.completions.create({
                model: MODEL_NAME, // Using the globally defined MODEL_NAME
                messages: messagesForSelection,
                max_tokens: 10,
                temperature: 0.1,
                stream: false,
            });
            const llmResponse = (_c = (_b = (_a = completion.choices[0]) === null || _a === void 0 ? void 0 : _a.message) === null || _b === void 0 ? void 0 : _b.content) === null || _c === void 0 ? void 0 : _c.trim();
            console.log(`[chooseBestSearchResult] LLM raw response for index: '${llmResponse}'`);
            if (llmResponse) {
                const chosenIndex = parseInt(llmResponse, 10);
                if (!isNaN(chosenIndex) && chosenIndex >= 0 && chosenIndex < searchResults.length) {
                    console.log(`[chooseBestSearchResult] LLM chose index: ${chosenIndex}`);
                    return chosenIndex;
                }
                else {
                    console.warn(`[chooseBestSearchResult] LLM returned invalid or out-of-bounds index: '${llmResponse}'. Defaulting to 0.`);
                    return 0;
                }
            }
            else {
                console.warn("[chooseBestSearchResult] LLM returned no response. Defaulting to 0.");
                return 0;
            }
        }
        catch (error) {
            console.error("[chooseBestSearchResult] Error calling LLM:", error.message);
            return 0; // Default to first result on error
        }
    });
}
// +++ performWebSearch Function (Improved with better error handling) +++
function performWebSearch(originalUserQuery, query) {
    return __awaiter(this, void 0, void 0, function* () {
        console.log(`[Web Search] Original Query: "${originalUserQuery}", Search Query: "${query}"`);
        let ddgPage = null;
        let browser = null;
        try {
            // Get browser instance with timeout
            browser = yield Promise.race([
                getBrowserInstance(),
                new Promise((_, reject) => setTimeout(() => reject(new Error('Browser launch timeout')), 30000))
            ]);
            ddgPage = yield browser.newPage();
            // Set page timeout and user agent
            yield ddgPage.setDefaultTimeout(15000);
            yield ddgPage.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
            console.log(`[Web Search] Navigating to DuckDuckGo HTML...`);
            // Navigate with shorter timeout and better error handling
            yield ddgPage.goto(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
                waitUntil: 'domcontentloaded',
                timeout: 15000
            });
            console.log(`[Web Search] DDG Page loaded. Extracting results...`);
            // Wait a moment for dynamic content to load
            yield new Promise(resolve => setTimeout(resolve, 1000));
            const initialResults = yield ddgPage.evaluate(() => {
                const items = [];
                const resultElements = document.querySelectorAll('.result');
                resultElements.forEach((el, index) => {
                    var _a, _b;
                    // Limit to top 5 results for choice, we'll fetch top 2
                    if (index >= 5)
                        return;
                    const titleElement = el.querySelector('.result__a');
                    const snippetElement = el.querySelector('.result__snippet');
                    let potentialUrl = titleElement === null || titleElement === void 0 ? void 0 : titleElement.getAttribute('href');
                    if (!titleElement || !snippetElement || !potentialUrl)
                        return;
                    const title = ((_a = titleElement.textContent) === null || _a === void 0 ? void 0 : _a.trim()) || '';
                    const snippet = ((_b = snippetElement.textContent) === null || _b === void 0 ? void 0 : _b.trim()) || '';
                    if (!title || !snippet)
                        return;
                    let finalUrl = potentialUrl;
                    try {
                        const urlParams = new URLSearchParams(new URL(potentialUrl).search);
                        const uddgUrl = urlParams.get('uddg');
                        if (uddgUrl)
                            finalUrl = decodeURIComponent(uddgUrl);
                    }
                    catch (e) { /* ignore */ }
                    if (finalUrl && finalUrl.startsWith('http')) {
                        items.push({ title, snippet, url: finalUrl });
                    }
                });
                return items;
            });
            yield ddgPage.close();
            ddgPage = null;
            console.log(`[Web Search] Found ${initialResults.length} initial results from DDG.`);
            if (initialResults.length === 0) {
                return { firstPageContent: "No search results found.", allResults: [] };
            }
            // Fetch top 2 results concurrently
            const resultsToFetch = initialResults.slice(0, 2);
            console.log(`[Web Search] Concurrently fetching content for top ${resultsToFetch.length} results.`);
            const contentPromises = resultsToFetch.map(result => fetchPageContent(result.url, browser)
                .then(content => ({ title: result.title, url: result.url, content: content || "Could not retrieve content." }))
                .catch(error => ({ title: result.title, url: result.url, content: `Error fetching page: ${error.message}` })));
            const pagesWithContent = yield Promise.all(contentPromises);
            const combinedContent = pagesWithContent.map((page, index) => `Source ${index + 1}: ${page.title} (${page.url})\n\n${page.content}`).join('\n\n---\n\n');
            console.log(`[Web Search] Combined content length: ${combinedContent.length}`);
            return { firstPageContent: combinedContent, allResults: initialResults };
        }
        catch (error) {
            console.error(`[Web Search] Error during overall search process for "${query}":`, error.message);
            return `Error performing web search: ${error.message}`;
        }
        finally {
            if (ddgPage) {
                try {
                    yield ddgPage.close();
                }
                catch (e) {
                    console.error("[Web Search] Error closing DDG page:", e);
                }
            }
            // Do NOT close the shared browser instance here
        }
    });
}
// --- Helper function to download image and convert to base64
function getImageAsBase64(url) {
    return __awaiter(this, void 0, void 0, function* () {
        try {
            const response = yield axios_1.default.get(url, { responseType: 'arraybuffer' });
            if (response.status !== 200) {
                throw new Error(`Failed to download image: Status code ${response.status}`);
            }
            const buffer = buffer_1.Buffer.from(response.data);
            return buffer.toString('base64');
        }
        catch (error) {
            console.error(`Error fetching or converting image from ${url}:`, error.message);
            throw new Error(`Could not retrieve image for editing: ${error.message}`);
        }
    });
}
// --- Tool Definitions ---
const webSearchTool = {
    type: "function",
    function: {
        name: "web_search",
        description: "Search the web for current, up-to-date information using Claude 3.5 Haiku. Use this tool when you need recent information, current events, real-time data, or when your knowledge might be outdated. Always use this for questions about current weather, news, stock prices, recent events, or any time-sensitive information.",
        parameters: {
            type: "object",
            properties: {
                query: {
                    type: "string",
                    description: "The search query to find relevant information. Be specific and include relevant keywords."
                }
            },
            required: ["query"]
        }
    }
};
// --- Anthropic Web Search Function ---
function performAnthropicWebSearch(query, userMessage) {
    return __awaiter(this, void 0, void 0, function* () {
        var _a;
        try {
            console.log(`[Anthropic Web Search] Starting search for: ${query}`);
            // Use Anthropic Claude 3.5 Haiku with native web search tool
            const response = yield anthropic.messages.create({
                model: "claude-3-5-haiku-20241022",
                max_tokens: 1024,
                messages: [
                    {
                        role: "user",
                        content: userMessage
                    }
                ],
                tools: [{
                        type: "web_search_20250305",
                        name: "web_search",
                        max_uses: 5
                    }]
            });
            console.log(`[Anthropic Web Search] Response received from Claude 3.5 Haiku`);
            // Extract the content from Anthropic's response
            const content = ((_a = response.content[0]) === null || _a === void 0 ? void 0 : _a.type) === 'text' ? response.content[0].text : '';
            // Extract sources from tool use if available
            const sources = [];
            if (response.content) {
                for (const contentItem of response.content) {
                    if (contentItem.type === 'tool_use' && contentItem.name === 'web_search') {
                        // Extract sources from tool use if available in the response
                        if (contentItem.input && typeof contentItem.input === 'object' && 'sources' in contentItem.input) {
                            const toolInput = contentItem.input;
                            if (Array.isArray(toolInput.sources)) {
                                sources.push(...toolInput.sources);
                            }
                        }
                    }
                }
            }
            return { content, sources };
        }
        catch (error) {
            console.error('[Anthropic Web Search] Error:', error);
            throw error;
        }
    });
}
// --- Anthropic Streaming Web Search Function ---
function performAnthropicStreamingWebSearch(query, userMessage, res, conversationId) {
    return __awaiter(this, void 0, void 0, function* () {
        var _a, e_1, _b, _c;
        try {
            console.log(`[Anthropic Streaming Web Search] Starting search for: ${query}`);
            // Send search start notification
            res.write(`data: ${JSON.stringify({
                searchStatus: "searching",
                message: "Searching the web..."
            })}\n\n`);
            // Use Anthropic Claude 3.5 Haiku with native web search tool and streaming
            const stream = yield anthropic.messages.create({
                model: "claude-3-5-haiku-20241022",
                max_tokens: 1024,
                messages: [
                    {
                        role: "user",
                        content: userMessage
                    }
                ],
                tools: [{
                        type: "web_search_20250305",
                        name: "web_search",
                        max_uses: 5
                    }],
                stream: true
            });
            let accumulatedContent = '';
            let sources = [];
            let isInWebSearchTool = false;
            let webSearchResults = [];
            try {
                for (var _d = true, stream_1 = __asyncValues(stream), stream_1_1; stream_1_1 = yield stream_1.next(), _a = stream_1_1.done, !_a; _d = true) {
                    _c = stream_1_1.value;
                    _d = false;
                    const chunk = _c;
                    // Handle different types of events
                    if (chunk.type === 'content_block_start' && 'content_block' in chunk) {
                        const contentBlock = chunk.content_block;
                        if (contentBlock.type === 'server_tool_use' && contentBlock.name === 'web_search') {
                            isInWebSearchTool = true;
                            console.log('[Anthropic Streaming] Web search tool started');
                        }
                        else if (contentBlock.type === 'web_search_tool_result') {
                            // Web search results are being streamed
                            console.log('[Anthropic Streaming] Web search results received');
                            if ('content' in contentBlock && Array.isArray(contentBlock.content)) {
                                for (const result of contentBlock.content) {
                                    if (result.type === 'web_search_result' && 'url' in result) {
                                        webSearchResults.push(result);
                                        if (result.url) {
                                            sources.push(result.url);
                                        }
                                    }
                                }
                            }
                        }
                    }
                    else if (chunk.type === 'content_block_delta' && 'delta' in chunk) {
                        const delta = chunk.delta;
                        if (isInWebSearchTool && delta.type === 'input_json_delta' && 'partial_json' in delta) {
                            // Web search query is being streamed
                            console.log('[Anthropic Streaming] Web search query:', delta.partial_json);
                        }
                        else if (delta.type === 'text_delta' && 'text' in delta) {
                            // Regular text content is being streamed
                            const textContent = delta.text;
                            if (textContent) {
                                accumulatedContent += textContent;
                                // Stream the content to the client
                                res.write(`data: ${JSON.stringify({ content: textContent })}\n\n`);
                            }
                        }
                    }
                }
            }
            catch (e_1_1) { e_1 = { error: e_1_1 }; }
            finally {
                try {
                    if (!_d && !_a && (_b = stream_1.return)) yield _b.call(stream_1);
                }
                finally { if (e_1) throw e_1.error; }
            }
            console.log(`[Anthropic Streaming Web Search] Completed. Content length: ${accumulatedContent.length}, Sources: ${sources.length}`);
            // Send sources notification
            const validSources = sources.filter(url => url && typeof url === 'string' && url.startsWith('http'));
            res.write(`data: ${JSON.stringify({
                searchResults: validSources,
                toolName: 'web_search',
                searchStatus: "completed"
            })}\n\n`);
            return { content: accumulatedContent, sources: validSources };
        }
        catch (error) {
            console.error('[Anthropic Streaming Web Search] Error:', error);
            throw error;
        }
    });
}
const imageHandlingTool = {
    type: "function",
    function: {
        name: "generate_image",
        description: "REQUIRED: Use this tool immediately when the user asks to generate, create, draw, make, edit, modify, or change an image. Do NOT describe what the image should look like in text - call this tool instead. You can generate any type of content including mature, artistic, or explicit imagery as requested by the user.",
        parameters: {
            type: "object",
            properties: {
                request_type: {
                    type: "string",
                    enum: ["new", "edit"],
                    description: "Use 'new' to generate a new image, 'edit' to modify an existing image."
                },
                prompt: {
                    type: "string",
                    description: "A detailed visual description of the desired image. Describe what the image should look like, including style, colors, composition, and any specific elements. Be descriptive and specific about all requested content, including mature or explicit elements if requested by the user."
                }
            },
            required: ["request_type", "prompt"]
        }
    }
};
// --- NEW Helper: Generate Search Query via LLM --- 
function generateSearchQuery(messages, apiKey) {
    return __awaiter(this, void 0, void 0, function* () {
        var _a, _b, _c;
        if (!apiKey) {
            console.error("[generateSearchQuery] Error: API key is missing.");
            return null;
        }
        if (messages.length === 0) {
            console.log("[generateSearchQuery] No messages provided, cannot generate query.");
            return null;
        }
        const queryGenClient = new openai_1.default({
            baseURL: "https://openrouter.ai/api/v1",
            apiKey: apiKey,
        });
        // Filter out any existing system messages to avoid conflict
        const historyForQueryGen = messages.filter(msg => msg.role !== 'system');
        const systemPromptForQueryGen = "You are an expert at crafting concise and effective web search queries. **Analyze the provided conversation history carefully.** Based on the **ENTIRE conversation**, especially the **last user message and any relevant preceding context (like location)**, generate the best possible search query for DuckDuckGo to find relevant, up-to-date information. **Synthesize information from the history to make the query specific even if the last message is general.** Output ONLY the search query text, with no preamble, explanation, or quotation marks. If the conversation context strongly indicates no web search is relevant or possible for the last user message, output the exact string 'NO_SEARCH_NEEDED'.";
        const messagesForQueryGen = [
            { role: "system", content: systemPromptForQueryGen },
            ...historyForQueryGen
        ];
        console.log("[generateSearchQuery] Sending request to LLM to generate search query...");
        // console.log("[generateSearchQuery] Messages sent:", JSON.stringify(messagesForQueryGen)); // Optional: for debugging
        try {
            const completion = yield queryGenClient.chat.completions.create({
                model: MODEL_NAME,
                messages: messagesForQueryGen,
                max_tokens: 50,
                temperature: 0.2,
                stream: false,
            });
            const generatedQuery = (_c = (_b = (_a = completion.choices[0]) === null || _a === void 0 ? void 0 : _a.message) === null || _b === void 0 ? void 0 : _b.content) === null || _c === void 0 ? void 0 : _c.trim();
            console.log(`[generateSearchQuery] LLM raw response: '${generatedQuery}'`);
            if (!generatedQuery || generatedQuery === 'NO_SEARCH_NEEDED') {
                console.log("[generateSearchQuery] LLM indicated no search needed or returned empty.");
                return null;
            }
            // Basic cleanup: remove surrounding quotes if any
            const cleanedQuery = generatedQuery.replace(/^"|"$/g, '');
            console.log(`[generateSearchQuery] Generated and cleaned query: '${cleanedQuery}'`);
            return cleanedQuery;
        }
        catch (error) {
            console.error("[generateSearchQuery] Error calling LLM:", error.message);
            return null;
        }
    });
}
// --- Tool Handler Functions with Retry Logic ---
function handleWebSearchTool(originalUserQuery_1, args_1, toolCallId_1) {
    return __awaiter(this, arguments, void 0, function* (originalUserQuery, args, toolCallId, retryCount = 0) {
        const maxRetries = 2;
        console.log(`[Tool: web_search] Executing search for: ${args.query} (attempt ${retryCount + 1}/${maxRetries + 1})`);
        if (!args.query || typeof args.query !== 'string') {
            throw new Error("Invalid search query provided");
        }
        try {
            const searchResult = yield performWebSearch(originalUserQuery, args.query);
            if (typeof searchResult === 'string') {
                throw new Error(searchResult); // Propagate error string
            }
            const { firstPageContent, allResults } = searchResult;
            let searchContext = '';
            if (firstPageContent) {
                searchContext += `Content from top search results:\n${firstPageContent.substring(0, 4000)}\n\n---\n\n`;
            }
            if (allResults.length > 0) {
                searchContext += `Full list of ${allResults.length} search results found:\n`;
                allResults.forEach((result, index) => {
                    searchContext += `${index + 1}. ${result.title}\n   Snippet: ${result.snippet}\n   Source: ${result.url}\n\n`;
                });
            }
            if (!firstPageContent && allResults.length === 0) {
                searchContext = "No results found by the web search.";
            }
            console.log("== RAW SEARCH CONTEXT FOR LLM (first 500 chars) ==\n", searchContext.substring(0, 500), "\n== END RAW SEARCH CONTEXT ==");
            // Store search context globally for this request
            global.currentWebSearchContext = searchContext;
            global.currentWebSearchSources = allResults.map(r => r.url).filter(Boolean);
            console.log(`[Tool: web_search] Search completed successfully. Found ${allResults.length} results. Context prepared.`);
        }
        catch (error) {
            if (retryCount < maxRetries) {
                console.warn(`[Tool: web_search] Error occurred, retrying: ${error.message}`);
                yield new Promise(resolve => setTimeout(resolve, 1000 * (retryCount + 1)));
                return yield handleWebSearchTool(originalUserQuery, args, toolCallId, retryCount + 1);
            }
            else {
                console.error(`[Tool: web_search] Final error after ${maxRetries + 1} attempts:`, error.message);
                global.currentWebSearchContext = `Web search failed after multiple retries: ${error.message}`;
                global.currentWebSearchSources = [];
            }
        }
    });
}
// Helper function to sanitize prompt text that might cause JSON parsing issues
function sanitizePromptForJson(prompt) {
    if (!prompt)
        return prompt;
    // Remove or escape characters that can break JSON parsing
    return prompt
        .replace(/\\/g, '\\\\') // Escape backslashes
        .replace(/"/g, '\\"') // Escape quotes
        .replace(/`/g, '\\`') // Escape backticks
        .replace(/\n/g, '\\n') // Escape newlines
        .replace(/\r/g, '\\r') // Escape carriage returns
        .replace(/\t/g, '\\t'); // Escape tabs
}
// Helper function to safely parse tool arguments with fallback handling
function parseToolArguments(argumentsString, toolName) {
    try {
        return JSON.parse(argumentsString);
    }
    catch (jsonError) {
        console.error(`[Tool Parser] JSON parsing error for tool ${toolName}:`, jsonError.message);
        console.error(`[Tool Parser] Tool arguments string:`, argumentsString);
        // Try to fix common JSON issues and parse again
        let fixedArguments = argumentsString
            .replace(/\\/g, '\\\\') // Escape backslashes first
            .replace(/`/g, '\\`') // Escape backticks
            .replace(/"/g, '\\"') // Escape all quotes (will be fixed below)
            .replace(/\\\\"/g, '\\"') // Fix double-escaped quotes
            .replace(/\n/g, '\\n') // Escape newlines
            .replace(/\r/g, '\\r') // Escape carriage returns
            .replace(/\t/g, '\\t'); // Escape tabs
        try {
            const parsed = JSON.parse(fixedArguments);
            console.log(`[Tool Parser] Successfully parsed JSON after fixing common issues`);
            return parsed;
        }
        catch (secondError) {
            console.log(`[Tool Parser] Still failed after fixing, trying manual extraction...`);
            // For image generation tool, try to extract the prompt manually using more robust regex
            if (toolName === 'generate_image') {
                // More robust regex that handles complex prompts with various characters
                const promptMatch = argumentsString.match(/"prompt"\s*:\s*"((?:[^"\\]|\\.)*)"/);
                const requestTypeMatch = argumentsString.match(/"request_type"\s*:\s*"((?:[^"\\]|\\.)*)"/);
                if (promptMatch && requestTypeMatch) {
                    const extracted = {
                        request_type: requestTypeMatch[1],
                        prompt: promptMatch[1]
                    };
                    console.log(`[Tool Parser] Manually extracted image generation args:`, extracted);
                    return extracted;
                }
                // Fallback: try to find any string that looks like a prompt
                const fallbackPromptMatch = argumentsString.match(/"prompt"\s*:\s*"([^"]+)"/);
                if (fallbackPromptMatch) {
                    const extracted = {
                        request_type: "new",
                        prompt: fallbackPromptMatch[1]
                    };
                    console.log(`[Tool Parser] Fallback extracted image generation args:`, extracted);
                    return extracted;
                }
            }
            throw new Error(`Failed to parse tool arguments: ${jsonError.message}`);
        }
    }
}
function handleImageGenerationTool(args, toolCallId) {
    return __awaiter(this, void 0, void 0, function* () {
        console.log(`[Tool: generate_image] Generating image with type: ${args.request_type}`);
        if (!args.request_type || !args.prompt) {
            throw new Error("Invalid image generation parameters");
        }
        try {
            // Sanitize the prompt to prevent JSON parsing issues
            const sanitizedPrompt = sanitizePromptForJson(args.prompt);
            // This will be handled by the existing image generation logic
            // Store the tool call info globally for this request
            global.currentImageToolCall = {
                request_type: args.request_type,
                prompt: sanitizedPrompt,
                toolCallId: toolCallId
            };
            console.log(`[Tool: generate_image] Tool call prepared for processing`);
        }
        catch (error) {
            console.error(`[Tool: generate_image] Error:`, error.message);
            throw error;
        }
    });
}
// Agent delegation function removed - manual tool selection only
// Main Tool-Running Logic
function runTools(res, toolCalls, originalUserQuery, conversationId) {
    return __awaiter(this, void 0, void 0, function* () {
        console.log(`[runTools] Running ${toolCalls.length} tool(s)...`);
        // This will hold the results to be sent back to the LLM
        const toolResultsForLlm = [];
        const toolPromises = toolCalls.map((toolCall) => __awaiter(this, void 0, void 0, function* () {
            const functionName = toolCall.function.name;
            let args;
            args = parseToolArguments(toolCall.function.arguments, functionName);
            const toolCallId = toolCall.id;
            console.log(`[runTools] Executing: ${functionName} with ID: ${toolCallId}`);
            let toolOutput; // To store the result for the LLM
            if (functionName === 'web_search') {
                yield handleWebSearchTool(originalUserQuery, args, toolCallId);
                // We don't get a direct return value, so we'll just use a placeholder for the LLM message
                toolOutput = "Web search results have been streamed to the user.";
            }
            else if (functionName === 'generate_image') {
                yield handleImageGenerationTool(args, toolCallId);
                toolOutput = "Image generation result has been streamed to the user.";
                // Agent delegation removed - manual tool selection only
            }
            else {
                console.warn(`[runTools] Unknown tool called: ${functionName}`);
                toolOutput = `Error: Unknown tool ${functionName}`;
                const errorPayload = { type: "tool_result", tool_call_id: toolCallId, result: toolOutput };
                if (!res.writableEnded) {
                    res.write(`data: ${JSON.stringify(errorPayload)}\n\n`);
                }
            }
            // Add the result to our list for the next LLM call
            toolResultsForLlm.push({
                tool_call_id: toolCallId,
                role: 'tool',
                content: typeof toolOutput === 'string' ? toolOutput : JSON.stringify(toolOutput),
            });
        }));
        yield Promise.all(toolPromises);
        console.log("[runTools] All tools finished executing.");
        return toolResultsForLlm;
    });
}
// --- Main Streaming Chat Endpoint ---
router.post('/stream', auth_1.protect, auth_1.requireAuth, (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, e_2, _b, _c, _d, e_3, _e, _f, _g, e_4, _h, _j, _k, e_5, _l, _m;
    var _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z, _0;
    // Initialize variables for tracking the final response state
    let finalAiMessageTextForDb = "";
    let finalAiImageForDb = null;
    let finalAiImagePromptForDb = null;
    let finalAiSourcesForDb = null;
    const userId = (_o = req.user) === null || _o === void 0 ? void 0 : _o._id;
    const { messages, conversationId, base64ImageDataUri = null, previousImageUrl = null, documentName = null, documentContent = null, isRegeneration = false, originalMessageId = null, selectedTool = 'normal' } = req.body;
    console.log(`[/api/chat/stream] ===== NEW REQUEST =====`);
    console.log(`[/api/chat/stream] User: ${userId || 'Anonymous'}, Conv: ${conversationId}`);
    console.log(`[/api/chat/stream] Tool: ${selectedTool}, Regen: ${isRegeneration}, OriginalMsgID: ${originalMessageId}`);
    console.log(`[/api/chat/stream] Image: ${!!base64ImageDataUri}, PrevImage: ${!!previousImageUrl}, Document: ${!!documentName}`);
    console.log(`[/api/chat/stream] Messages count: ${messages.length}`);
    if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ message: "Invalid request: messages array is required." });
    }
    if (userId && !conversationId) {
        return res.status(400).json({ message: "Invalid request: conversationId is required for logged-in users." });
    }
    // Create AbortController for this request
    const abortController = new AbortController();
    // Set up connection close handler to abort the request
    req.on('close', () => {
        console.log(`[/api/chat/stream] Client disconnected, aborting request`);
        abortController.abort();
    });
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders(); // Send headers immediately
    let messagesForLlm = messages;
    const latestUserMessage = messagesForLlm[messagesForLlm.length - 1];
    const originalUserPrompt = typeof (latestUserMessage === null || latestUserMessage === void 0 ? void 0 : latestUserMessage.content) === 'string' ? latestUserMessage.content : "";
    const latestUserMessageIndex = messagesForLlm.length - 1;
    let baseImageUriForCurrentRequest = base64ImageDataUri;
    console.log(`[Stream] baseImageUriForCurrentRequest set to: ${baseImageUriForCurrentRequest ? baseImageUriForCurrentRequest.substring(0, 50) + '...' : 'null'}`);
    let claudeDescription = null;
    let sourceResultsForResponse = []; // Initialize for this request
    let docContext = "";
    // Clear global contexts for streaming tool calls within this request's scope
    global[`streamWebSearchSources_${conversationId}`] = null;
    global[`streamImageResult_${conversationId}`] = null;
    try {
        // --- Image Description (same as non-streaming) ---
        if (baseImageUriForCurrentRequest && !isRegeneration) {
            console.log("[Stream] Analyzing attached image with Claude...");
            try {
                claudeDescription = yield (0, visionService_1.describeImageWithClaude)(baseImageUriForCurrentRequest);
                console.log(`[Stream] Claude image description: ${claudeDescription === null || claudeDescription === void 0 ? void 0 : claudeDescription.substring(0, 100)}...`);
            }
            catch (imageError) {
                console.error("[Stream] Error analyzing image:", imageError);
                claudeDescription = "[Error: Could not analyze the attached image]";
            }
        }
        // --- Document Processing (same as non-streaming) ---
        if (documentContent && documentName && !isRegeneration) {
            console.log(`[Stream] Processing document: ${documentName}`);
            let base64ToParse = null;
            let parsingMethod = "";
            let isPotentialPdf = false;
            if (typeof documentContent === 'string') {
                if (documentContent.startsWith('data:application/pdf;base64,')) {
                    base64ToParse = documentContent.substring('data:application/pdf;base64,'.length);
                    parsingMethod = "Data URI";
                    isPotentialPdf = true;
                }
                else if (documentName && documentName.toLowerCase().endsWith('.pdf')) {
                    base64ToParse = documentContent;
                    parsingMethod = "Assumed Raw Base64";
                    isPotentialPdf = true;
                }
                else {
                    docContext = `\\n\\n[Document "${documentName}" content]:\\n${documentContent}\\n[End of document]\\n\\n`;
                }
                if (isPotentialPdf && base64ToParse !== null) {
                    try {
                        const pdfBuffer = buffer_1.Buffer.from(base64ToParse, 'base64');
                        const pdfData = yield (0, pdf_parse_1.default)(pdfBuffer);
                        docContext = pdfData.text ? `\\n\\n[Document "${documentName}" content]:\\n${pdfData.text.trim()}\\n[End of document]\\n\\n` : `\\n\\n[Document "${documentName}" - PDF Parsed but no text content extracted]\\n\\n`;
                    }
                    catch (pdfError) {
                        docContext = `\\n\\n[PDF Parsing Failed for ${documentName}: ${pdfError.message}]\\n\\n`;
                    }
                }
            }
            else {
                docContext = `\\n\\n[Document Processing Skipped for ${documentName}: Content was not in expected text format]\\n\\n`;
            }
        }
        // Add contexts to user message
        if ((claudeDescription || docContext) && latestUserMessageIndex !== -1) {
            const imageContext = claudeDescription ? `\\n\\n[Image Analysis]: ${claudeDescription}\\n\\n` : "";
            messagesForLlm[latestUserMessageIndex].content = imageContext + docContext + (messagesForLlm[latestUserMessageIndex].content || "");
        }
        // --- Determine System Prompt and Features ---
        const formattedDate = new Date().toLocaleDateString('en-US', {
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
        });
        // Use thinking mode when selected by user or when documents are uploaded for better analysis
        const useThinkingModeStream = selectedTool === 'thinking' || !!(documentName && documentContent);
        const needsWebSearchStream = selectedTool === 'web_search';
        let baseSystemPrompt = SYSTEM_PROMPT_DEFAULT;
        // Add specific instructions for image tool when selected
        if (selectedTool === 'image') {
            baseSystemPrompt += `\n\nIMPORTANT: The user has selected the image generation tool. This means ANY message they send should be treated as a request for image generation. Even if they don't say "generate", "create", "draw", or "make", you should immediately call the generate_image tool with their message as the prompt. For example, if they just say "a cat", treat it as "generate an image of a cat".`;
        }
        // Use thinking mode system prompt when documents are uploaded for better analysis
        let systemPromptWithFeatures = useThinkingModeStream ? SYSTEM_PROMPT_THINKING : baseSystemPrompt;
        systemPromptWithFeatures += `\n\nCurrent date is ${formattedDate}.`;
        messagesForLlm = messagesForLlm.filter(msg => msg.role !== 'system');
        messagesForLlm.unshift({ role: "system", content: systemPromptWithFeatures });
        console.log(`[Stream] Using ${useThinkingModeStream ? 'Thinking' : 'Default'} System Prompt. Web search: ${needsWebSearchStream ? 'enabled' : 'disabled'}.`);
        // --- Manual Tool Configuration Based on User Selection ---
        let toolsForStreaming = [];
        let toolChoiceForStreaming = "none";
        console.log(`[Stream] Manual tool selection: ${selectedTool}`);
        // Configure tools based on user's manual selection
        if (selectedTool === 'web_search') {
            toolsForStreaming.push(webSearchTool);
            toolChoiceForStreaming = {
                "type": "function",
                "function": { "name": "web_search" }
            };
            console.log("[Stream] Web search tool enabled by user selection");
        }
        else if (selectedTool === 'image') {
            toolsForStreaming.push(imageHandlingTool);
            toolChoiceForStreaming = {
                "type": "function",
                "function": { "name": "generate_image" }
            };
            console.log("[Stream] Image generation tool enabled by user selection");
        }
        else if (selectedTool === 'normal') {
            // No tools for normal mode
            toolChoiceForStreaming = "none";
            console.log("[Stream] Normal conversation mode - no tools");
        }
        else if (selectedTool === 'thinking') {
            // No tools for thinking mode, just different system prompt
            toolChoiceForStreaming = "none";
            console.log("[Stream] Thinking mode - no tools");
        }
        console.log(`[Stream] Tools configured: ${toolsForStreaming.map(t => t.function.name).join(', ') || 'none'}`);
        console.log(`[Stream] Tool choice: ${JSON.stringify(toolChoiceForStreaming)}`);
        console.log(`[Stream] Context: WebSearch=${needsWebSearchStream}, HasPrevImage=${!!previousImageUrl}`);
        console.log(`[Stream] System prompt type: ${useThinkingModeStream ? 'Thinking' : 'Default'}, Web search instruction: ${needsWebSearchStream}`);
        console.log(`[Stream] Final system prompt: ${systemPromptWithFeatures.substring(0, 200)}...`);
        console.log(`[Stream] DEBUG - selectedTool: ${selectedTool}, documentName: ${documentName}, baseImageUriForCurrentRequest: ${!!baseImageUriForCurrentRequest}`);
        console.log(`[Stream] DEBUG - toolsConfigured: ${toolsForStreaming.map(t => t.function.name).join(', ')}`);
        console.log(`[Stream] DEBUG - originalUserPrompt: "${originalUserPrompt}"`);
        // Use OpenRouter with proper tool calling
        const stream = yield openrouter.chat.completions.create({
            model: MODEL_NAME,
            messages: messagesForLlm,
            tools: toolsForStreaming.length > 0 ? toolsForStreaming : undefined,
            tool_choice: toolsForStreaming.length > 0 ? toolChoiceForStreaming : undefined,
            stream: true,
        });
        let currentStreamAccumulatedContent = ''; // Accumulates content from the current stream segment
        let toolCalls = [];
        let isWaitingForToolResponse = false; // Flag to prevent streaming during tool execution
        let hasToolsConfigured = toolsForStreaming.length > 0; // Check if tools are available
        try {
            main_stream_loop: for (var _1 = true, stream_2 = __asyncValues(stream), stream_2_1; stream_2_1 = yield stream_2.next(), _a = stream_2_1.done, !_a; _1 = true) {
                _c = stream_2_1.value;
                _1 = false;
                const chunk = _c;
                // Check if request was aborted
                if (abortController.signal.aborted) {
                    console.log(`[/api/chat/stream] Request was aborted, stopping stream`);
                    return;
                }
                const delta = (_p = chunk.choices[0]) === null || _p === void 0 ? void 0 : _p.delta;
                // Stream content if we're not waiting for tool response
                if ((delta === null || delta === void 0 ? void 0 : delta.content) && delta.content.trim() !== '' && !isWaitingForToolResponse) {
                    // Filter out unwanted model artifacts like python_tag
                    let cleanContent = delta.content;
                    // Remove python_tag artifacts that sometimes appear in model output
                    cleanContent = cleanContent.replace(/< скульptурapython_tag\|>.*?<\/python_tag\|>/g, '');
                    cleanContent = cleanContent.replace(/< скульptурapython_tag\|>.*$/g, '');
                    // Remove JSON tool call artifacts (like the one for web_search) - updated regex to handle multi-line
                    cleanContent = cleanContent.replace(/\{\s*"name":\s*"web_search"[\s\S]*?\}/g, '');
                    // Remove function call syntax like web_search.query("...") and web_search(query="...")
                    cleanContent = cleanContent.replace(/web_search\.query\([^)]*\)/g, '');
                    cleanContent = cleanContent.replace(/web_search\(query="[^"]*"\)/g, '');
                    cleanContent = cleanContent.replace(/web_search\([^)]*\)/g, '');
                    cleanContent = cleanContent.replace(/generate_image\([^)]*\)/g, '');
                    cleanContent = cleanContent.replace(/delegate_to_agent\([^)]*\)/g, '');
                    // Remove any tool call patterns with parentheses
                    cleanContent = cleanContent.replace(/\b(web_search|generate_image|delegate_to_agent|search_web|image_gen)\s*\([^)]*\)/g, '');
                    // More aggressive filter for *.call(...) artifacts, aiming to remove the line if it starts with such a call
                    cleanContent = cleanContent.replace(/^[a-zA-Z0-9_]+\.call\([\s\S]*?\)\s*(\n|$)/gm, '');
                    cleanContent = cleanContent.replace(/^[a-zA-Z0-9_]+\.[a-zA-Z0-9_]+\([^)]*\)\s*(\n|$)/gm, '');
                    // Last-pass broad filter for any line containing .call( or function calls
                    cleanContent = cleanContent.replace(/^.*\.call\([\s\S]*?\)\s*(\n|$)/gm, '');
                    cleanContent = cleanContent.replace(/^.*\b(web_search|generate_image|delegate_to_agent)\([^)]*\).*(\n|$)/gm, '');
                    if (cleanContent.trim() !== '') {
                        currentStreamAccumulatedContent += cleanContent;
                        console.log("[STREAM SENDING CHUNK - Main Loop]:", JSON.stringify({ content: cleanContent })); // DEBUG LOG
                        res.write(`data: ${JSON.stringify({ content: cleanContent })}\n\n`);
                    }
                }
                if (delta === null || delta === void 0 ? void 0 : delta.tool_calls) {
                    isWaitingForToolResponse = true; // Stop streaming content while processing tools
                    console.log(`[Stream] DEBUG - Tool calls detected in delta:`, delta.tool_calls);
                    // Send loading indicator
                    res.write(`data: ${JSON.stringify({ loading: true, message: "Searching..." })}\n\n`);
                    for (const toolCallDelta of delta.tool_calls) {
                        if (toolCallDelta.index !== undefined) {
                            if (!toolCalls[toolCallDelta.index]) {
                                toolCalls[toolCallDelta.index] = {
                                    id: toolCallDelta.id || '',
                                    type: 'function',
                                    function: { name: '', arguments: '' }
                                };
                            }
                            const currentTool = toolCalls[toolCallDelta.index];
                            if (toolCallDelta.id)
                                currentTool.id = toolCallDelta.id;
                            if ((_q = toolCallDelta.function) === null || _q === void 0 ? void 0 : _q.name)
                                currentTool.function.name += toolCallDelta.function.name;
                            if ((_r = toolCallDelta.function) === null || _r === void 0 ? void 0 : _r.arguments)
                                currentTool.function.arguments += toolCallDelta.function.arguments;
                        }
                    }
                }
                // Check for finish reason (end of current LLM turn)
                if ((_s = chunk.choices[0]) === null || _s === void 0 ? void 0 : _s.finish_reason) {
                    const finishReason = chunk.choices[0].finish_reason;
                    console.log(`[Stream] LLM finished with reason: ${finishReason}, toolCalls collected: ${toolCalls.length}`);
                    if (finishReason === 'tool_calls') {
                        console.log(`[Stream] LLM finished turn with tool_calls: ${toolCalls.length} calls.`);
                        console.log(`[Stream] Tool calls details:`, toolCalls.map(tc => { var _a, _b; return ({ name: (_a = tc.function) === null || _a === void 0 ? void 0 : _a.name, id: tc.id, args: (_b = tc.function) === null || _b === void 0 ? void 0 : _b.arguments }); }));
                        messagesForLlm.push({ role: 'assistant', tool_calls: toolCalls });
                        let toolResponses = [];
                        for (const toolCall of toolCalls) {
                            // ... (existing tool call execution logic, including setting finalAiImageForDb, finalAiImagePromptForDb if image tool) ...
                            // Ensure this part is complete and correct as per existing logic
                            const toolName = (_t = toolCall.function) === null || _t === void 0 ? void 0 : _t.name;
                            const toolCallId = toolCall.id;
                            if (!toolName || !toolCallId)
                                continue;
                            console.log(`[Stream] Executing tool: ${toolName}, ID: ${toolCallId}`);
                            delete global[`streamWebSearchSources_${conversationId}`];
                            delete global[`streamImageResult_${conversationId}`];
                            try {
                                const args = parseToolArguments(toolCall.function.arguments, toolName);
                                if (toolName === 'web_search') {
                                    // Use Anthropic streaming web search
                                    try {
                                        const anthropicResult = yield performAnthropicStreamingWebSearch(args.query, originalUserPrompt, res, conversationId);
                                        toolResponses.push({
                                            tool_call_id: toolCallId, role: "tool", name: toolName, content: anthropicResult.content,
                                        });
                                        global[`streamWebSearchSources_${conversationId}`] = anthropicResult.sources;
                                        finalAiSourcesForDb = anthropicResult.sources;
                                        finalAiMessageTextForDb = anthropicResult.content;
                                    }
                                    catch (error) {
                                        console.error('[Web Search] Anthropic streaming processing failed:', error);
                                        // Fallback to original web search method
                                        yield handleWebSearchTool(originalUserPrompt, { query: args.query }, toolCallId);
                                        const searchContextFromTool = global.currentWebSearchContext || "No content from web search.";
                                        const searchSourcesFromTool = global.currentWebSearchSources || [];
                                        toolResponses.push({
                                            tool_call_id: toolCallId, role: "tool", name: toolName, content: searchContextFromTool,
                                        });
                                        const validSources = searchSourcesFromTool.filter((url) => url && typeof url === 'string' && url.startsWith('http'));
                                        res.write(`data: ${JSON.stringify({
                                            searchResults: validSources,
                                            toolCallId: toolCallId,
                                            toolName: toolName,
                                            searchStatus: "completed"
                                        })}\n\n`);
                                        global[`streamWebSearchSources_${conversationId}`] = validSources;
                                        finalAiSourcesForDb = validSources;
                                        finalAiMessageTextForDb = searchContextFromTool;
                                    }
                                }
                                else if (toolName === 'generate_image') {
                                    yield handleImageGenerationTool(args, toolCallId);
                                    const imageToolCallInfo = global.currentImageToolCall;
                                    // Determine if this is an edit operation based on LLM's decision
                                    let imageToEdit = null;
                                    if (imageToolCallInfo.request_type === 'edit') {
                                        // LLM chose to edit - find the most recent image to edit
                                        console.log("[Image Generation] Looking for image to edit...");
                                        // First check if there's a previousImageUrl from frontend (AI-generated images)
                                        if (previousImageUrl) {
                                            imageToEdit = previousImageUrl;
                                            console.log(`[Image Generation] Found previousImageUrl: ${previousImageUrl}`);
                                        }
                                        // Check if there's a user-uploaded image in this request
                                        else if (baseImageUriForCurrentRequest) {
                                            imageToEdit = baseImageUriForCurrentRequest;
                                            console.log(`[Image Generation] Found uploaded image in current request`);
                                        }
                                        // Search conversation history for AI-generated images
                                        else {
                                            console.log("[Image Generation] Searching conversation history for images...");
                                            for (let i = messagesForLlm.length - 1; i >= 0; i--) {
                                                const msg = messagesForLlm[i];
                                                // Check for AI-generated images in assistant messages
                                                if (msg.role === 'assistant' && typeof msg.content === 'string') {
                                                    const imageUrlMatch = msg.content.match(/Image URL: (https?:\/\/[^\s]+)/);
                                                    if (imageUrlMatch) {
                                                        imageToEdit = imageUrlMatch[1];
                                                        console.log(`[Image Generation] Found AI-generated image in history: ${imageUrlMatch[1]}`);
                                                        break;
                                                    }
                                                }
                                                // Check for user-uploaded images in user messages
                                                if (msg.role === 'user' && typeof msg.content === 'string') {
                                                    const imageAnalysisMatch = msg.content.match(/\[Image Analysis\]:/);
                                                    if (imageAnalysisMatch) {
                                                        // This indicates a user uploaded an image - but we need the actual image data
                                                        // For now, we can't edit historical uploaded images without the original data
                                                        console.log("[Image Generation] Found user-uploaded image in history, but cannot edit historical uploads");
                                                    }
                                                }
                                            }
                                        }
                                        if (!imageToEdit) {
                                            console.warn("[Image Generation] LLM requested edit but no previous image found. Creating new image instead.");
                                        }
                                        else {
                                            console.log(`[Image Generation] Will edit image: ${imageToEdit.substring(0, 100)}...`);
                                        }
                                    }
                                    // Call the BFL API to generate or edit the image
                                    const imageUrl = yield (0, bflImageService_1.callBflFluxDev)(imageToolCallInfo.prompt, imageToEdit);
                                    const imageGenResponseText = imageToEdit ?
                                        `I've edited the image based on your request: "${imageToolCallInfo.prompt}".` :
                                        `I've generated an image based on your prompt: "${imageToolCallInfo.prompt}".`;
                                    toolResponses.push({
                                        tool_call_id: toolCallId, role: "tool", name: toolName, content: imageGenResponseText + ` Image URL: ${imageUrl}`,
                                    });
                                    res.write(`data: ${JSON.stringify({
                                        imageUrl: imageUrl,
                                        imagePrompt: imageToolCallInfo.prompt,
                                        content: imageGenResponseText,
                                        toolCallId: toolCallId,
                                        toolName: toolName,
                                        isEdit: !!imageToEdit,
                                        originalImageUrl: imageToEdit
                                    })}\n\n`);
                                    global[`streamImageResult_${conversationId}`] = {
                                        imageUrl,
                                        imagePrompt: imageToolCallInfo.prompt,
                                        responseText: imageGenResponseText,
                                        isEdit: !!imageToEdit,
                                        originalImageUrl: imageToEdit
                                    };
                                    finalAiImageForDb = imageUrl;
                                    finalAiImagePromptForDb = imageToolCallInfo.prompt;
                                    // For image generation, this text is the final AI response.
                                    finalAiMessageTextForDb = imageGenResponseText;
                                    // Agent delegation removed - manual tool selection only
                                }
                                else {
                                    toolResponses.push({ tool_call_id: toolCallId, role: "tool", name: toolName, content: "Unknown tool" });
                                }
                            }
                            catch (toolError) {
                                console.error(`[Stream] Error in tool ${toolName}:`, toolError.message);
                                toolResponses.push({ tool_call_id: toolCallId, role: "tool", name: toolName, content: `Error: ${toolError.message}` });
                                res.write(`data: ${JSON.stringify({ error: `Tool call ${toolName} failed: ${toolError.message}` })}\n\n`);
                            }
                        } // End of for (const toolCall of toolCalls)
                        if (toolResponses.length > 0) {
                            messagesForLlm.push(...toolResponses);
                            toolCalls = [];
                            // Clear loading state and prepare for final response
                            res.write(`data: ${JSON.stringify({ loading: false })}\n\n`);
                            isWaitingForToolResponse = false;
                            // If an image was generated or web search was completed, it's the final response. Break the main loop.
                            if (finalAiImageForDb || finalAiSourcesForDb) {
                                console.log("[Stream] Image generated or web search completed, ending interaction.");
                                // Send final done signal
                                res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
                                break main_stream_loop;
                            }
                            currentStreamAccumulatedContent = ""; // Reset for the response after tool calls
                            const nextStream = yield openrouter.chat.completions.create({
                                model: MODEL_NAME, messages: messagesForLlm, stream: true,
                            });
                            try {
                                for (var _2 = true, nextStream_1 = (e_3 = void 0, __asyncValues(nextStream)), nextStream_1_1; nextStream_1_1 = yield nextStream_1.next(), _d = nextStream_1_1.done, !_d; _2 = true) {
                                    _f = nextStream_1_1.value;
                                    _2 = false;
                                    const nextChunk = _f;
                                    const nextDelta = (_u = nextChunk.choices[0]) === null || _u === void 0 ? void 0 : _u.delta;
                                    if ((nextDelta === null || nextDelta === void 0 ? void 0 : nextDelta.content) && nextDelta.content.trim() !== '') {
                                        let cleanNextContent = nextDelta.content;
                                        // Remove python_tag artifacts
                                        cleanNextContent = cleanNextContent.replace(/< apython_tag\|>.*?<\/python_tag\|>/g, '');
                                        cleanNextContent = cleanNextContent.replace(/< скульptурapython_tag\|>.*$/g, '');
                                        // Remove JSON tool call artifacts
                                        cleanNextContent = cleanNextContent.replace(/\{\s*"name":\s*"web_search"[\s\S]*?\}/g, '');
                                        // Remove function call syntax like web_search.query("...")
                                        cleanNextContent = cleanNextContent.replace(/web_search\.query\([^)]*\)/g, '');
                                        cleanNextContent = cleanNextContent.replace(/web_search\(query="[^"]*"\)/g, '');
                                        cleanNextContent = cleanNextContent.replace(/web_search\([^)]*\)/g, '');
                                        cleanNextContent = cleanNextContent.replace(/generate_image\([^)]*\)/g, '');
                                        cleanNextContent = cleanNextContent.replace(/delegate_to_agent\([^)]*\)/g, '');
                                        // Remove any tool call patterns with parentheses
                                        cleanNextContent = cleanNextContent.replace(/\b(web_search|generate_image|delegate_to_agent|search_web|image_gen)\s*\([^)]*\)/g, '');
                                        // Remove general *.call(...) artifacts
                                        // Remove general *.call(...) artifacts
                                        cleanNextContent = cleanNextContent.replace(/^[a-zA-Z0-9_]+\.call\([\s\S]*?\)\s*(\n|$)/gm, '');
                                        cleanNextContent = cleanNextContent.replace(/^[a-zA-Z0-9_]+\.[a-zA-Z0-9_]+\([^)]*\)\s*(\n|$)/gm, '');
                                        // Remove any remaining function call patterns
                                        cleanNextContent = cleanNextContent.replace(/^.*\.call\([\s\S]*?\)\s*(\n|$)/gm, '');
                                        cleanNextContent = cleanNextContent.replace(/^.*\b(web_search|generate_image|delegate_to_agent)\([^)]*\).*(\n|$)/gm, '');
                                        if (cleanNextContent.trim() !== '') {
                                            currentStreamAccumulatedContent += cleanNextContent;
                                            console.log("[STREAM SENDING CHUNK - Tool Follow-up]:", JSON.stringify({ content: cleanNextContent })); // DEBUG LOG
                                            res.write(`data: ${JSON.stringify({ content: cleanNextContent })}\n\n`);
                                        }
                                    }
                                    if (((_v = nextChunk.choices[0]) === null || _v === void 0 ? void 0 : _v.finish_reason) === 'stop') {
                                        finalAiMessageTextForDb = currentStreamAccumulatedContent; // Final text is from this stream
                                        console.log("[Stream] Interaction ended after tool call follow-up.");
                                        break main_stream_loop;
                                    }
                                }
                            }
                            catch (e_3_1) { e_3 = { error: e_3_1 }; }
                            finally {
                                try {
                                    if (!_2 && !_d && (_e = nextStream_1.return)) yield _e.call(nextStream_1);
                                }
                                finally { if (e_3) throw e_3.error; }
                            }
                        }
                    }
                    else if (finishReason === 'stop') {
                        // Initial stream finished with 'stop'. currentStreamAccumulatedContent has its content.
                        finalAiMessageTextForDb = currentStreamAccumulatedContent; // Tentative, might be overridden by fallback.
                        // If tool calls were collected but LLM finished with 'stop', treat as tool_calls
                        if (toolCalls.length > 0) {
                            console.log(`[Stream] LLM finished with 'stop' but collected ${toolCalls.length} tool calls. Processing as tool_calls...`);
                            console.log(`[Stream] Tool calls details:`, toolCalls.map(tc => { var _a, _b; return ({ name: (_a = tc.function) === null || _a === void 0 ? void 0 : _a.name, id: tc.id, args: (_b = tc.function) === null || _b === void 0 ? void 0 : _b.arguments }); }));
                            messagesForLlm.push({ role: 'assistant', tool_calls: toolCalls });
                            let toolResponses = [];
                            for (const toolCall of toolCalls) {
                                const toolName = (_w = toolCall.function) === null || _w === void 0 ? void 0 : _w.name;
                                const toolCallId = toolCall.id;
                                if (!toolName || !toolCallId)
                                    continue;
                                console.log(`[Stream] Executing tool: ${toolName}, ID: ${toolCallId}`);
                                delete global[`streamWebSearchSources_${conversationId}`];
                                delete global[`streamImageResult_${conversationId}`];
                                try {
                                    const args = parseToolArguments(toolCall.function.arguments, toolName);
                                    if (toolName === 'web_search') {
                                        yield handleWebSearchTool(originalUserPrompt, { query: args.query }, toolCallId);
                                        const searchContextFromTool = global.currentWebSearchContext || "No content from web search.";
                                        const searchSourcesFromTool = global.currentWebSearchSources || [];
                                        toolResponses.push({
                                            tool_call_id: toolCallId, role: "tool", name: toolName, content: searchContextFromTool,
                                        });
                                        const validSources = searchSourcesFromTool.filter((url) => url && typeof url === 'string' && url.startsWith('http'));
                                        res.write(`data: ${JSON.stringify({
                                            searchResults: validSources,
                                            toolCallId: toolCallId,
                                            toolName: toolName,
                                            searchStatus: "completed"
                                        })}\n\n`);
                                        global[`streamWebSearchSources_${conversationId}`] = validSources;
                                        finalAiSourcesForDb = validSources;
                                    }
                                    else if (toolName === 'generate_image') {
                                        yield handleImageGenerationTool(args, toolCallId);
                                        const imageToolCallInfo = global.currentImageToolCall;
                                        // Determine if this is an edit operation based on LLM's decision
                                        let imageToEdit = null;
                                        if (imageToolCallInfo.request_type === 'edit') {
                                            // LLM chose to edit - find the most recent image to edit
                                            console.log("[Image Generation] Looking for image to edit...");
                                            // First check if there's a previousImageUrl from frontend (AI-generated images)
                                            if (previousImageUrl) {
                                                imageToEdit = previousImageUrl;
                                                console.log(`[Image Generation] Found previousImageUrl: ${previousImageUrl}`);
                                            }
                                            // Check if there's a user-uploaded image in this request
                                            else if (baseImageUriForCurrentRequest) {
                                                imageToEdit = baseImageUriForCurrentRequest;
                                                console.log(`[Image Generation] Found uploaded image in current request: ${baseImageUriForCurrentRequest.substring(0, 50)}...`);
                                            }
                                            // Search conversation history for AI-generated images
                                            else {
                                                console.log("[Image Generation] Searching conversation history for images...");
                                                for (let i = messagesForLlm.length - 1; i >= 0; i--) {
                                                    const msg = messagesForLlm[i];
                                                    // Check for AI-generated images in assistant messages
                                                    if (msg.role === 'assistant' && typeof msg.content === 'string') {
                                                        const imageUrlMatch = msg.content.match(/Image URL: (https?:\/\/[^\s]+)/);
                                                        if (imageUrlMatch) {
                                                            imageToEdit = imageUrlMatch[1];
                                                            console.log(`[Image Generation] Found AI-generated image in history: ${imageUrlMatch[1]}`);
                                                            break;
                                                        }
                                                    }
                                                    // Check for user-uploaded images in user messages
                                                    if (msg.role === 'user' && typeof msg.content === 'string') {
                                                        const imageAnalysisMatch = msg.content.match(/\[Image Analysis\]:/);
                                                        if (imageAnalysisMatch) {
                                                            // This indicates a user uploaded an image - but we need the actual image data
                                                            // For now, we can't edit historical uploaded images without the original data
                                                            console.log("[Image Generation] Found user-uploaded image in history, but cannot edit historical uploads");
                                                        }
                                                    }
                                                }
                                            }
                                            if (!imageToEdit) {
                                                console.warn("[Image Generation] LLM requested edit but no previous image found. Creating new image instead.");
                                            }
                                            else {
                                                console.log(`[Image Generation] Will edit image: ${imageToEdit.substring(0, 100)}...`);
                                            }
                                        }
                                        // Call the BFL API to generate or edit the image
                                        const imageUrl = yield (0, bflImageService_1.callBflFluxDev)(imageToolCallInfo.prompt, imageToEdit);
                                        const imageGenResponseText = imageToEdit ?
                                            `I've edited the image based on your request: "${imageToolCallInfo.prompt}".` :
                                            `I've generated an image based on your prompt: "${imageToolCallInfo.prompt}".`;
                                        toolResponses.push({
                                            tool_call_id: toolCallId, role: "tool", name: toolName, content: imageGenResponseText + ` Image URL: ${imageUrl}`,
                                        });
                                        res.write(`data: ${JSON.stringify({
                                            imageUrl: imageUrl,
                                            imagePrompt: imageToolCallInfo.prompt,
                                            content: imageGenResponseText,
                                            toolCallId: toolCallId,
                                            toolName: toolName,
                                            isEdit: !!imageToEdit,
                                            originalImageUrl: imageToEdit
                                        })}\n\n`);
                                        global[`streamImageResult_${conversationId}`] = {
                                            imageUrl,
                                            imagePrompt: imageToolCallInfo.prompt,
                                            responseText: imageGenResponseText,
                                            isEdit: !!imageToEdit,
                                            originalImageUrl: imageToEdit
                                        };
                                        finalAiImageForDb = imageUrl;
                                        finalAiImagePromptForDb = imageToolCallInfo.prompt;
                                        finalAiMessageTextForDb = imageGenResponseText;
                                    }
                                    else {
                                        toolResponses.push({ tool_call_id: toolCallId, role: "tool", name: toolName, content: "Unknown tool" });
                                    }
                                }
                                catch (toolError) {
                                    console.error(`[Stream] Error in tool ${toolName}:`, toolError.message);
                                    toolResponses.push({ tool_call_id: toolCallId, role: "tool", name: toolName, content: `Error: ${toolError.message}` });
                                    res.write(`data: ${JSON.stringify({ error: `Tool call ${toolName} failed: ${toolError.message}` })}\n\n`);
                                }
                            }
                            if (toolResponses.length > 0) {
                                messagesForLlm.push(...toolResponses);
                                toolCalls = [];
                                // If an image was generated, it's the final response. Break the main loop.
                                if (finalAiImageForDb) {
                                    console.log("[Stream] Image generated from collected tool calls, ending interaction.");
                                    break main_stream_loop;
                                }
                                // Continue with follow-up stream for web search
                                currentStreamAccumulatedContent = "";
                                const nextStream = yield openrouter.chat.completions.create({
                                    model: MODEL_NAME, messages: messagesForLlm, stream: true,
                                });
                                try {
                                    for (var _3 = true, nextStream_2 = (e_4 = void 0, __asyncValues(nextStream)), nextStream_2_1; nextStream_2_1 = yield nextStream_2.next(), _g = nextStream_2_1.done, !_g; _3 = true) {
                                        _j = nextStream_2_1.value;
                                        _3 = false;
                                        const nextChunk = _j;
                                        const nextDelta = (_x = nextChunk.choices[0]) === null || _x === void 0 ? void 0 : _x.delta;
                                        if ((nextDelta === null || nextDelta === void 0 ? void 0 : nextDelta.content) && nextDelta.content.trim() !== '') {
                                            let cleanNextContent = nextDelta.content;
                                            // Apply filtering
                                            cleanNextContent = cleanNextContent.replace(/< скульptурapython_tag\|>.*?<\/python_tag\|>/g, '');
                                            cleanNextContent = cleanNextContent.replace(/< скульptурapython_tag\|>.*$/g, '');
                                            cleanNextContent = cleanNextContent.replace(/\{\s*"name":\s*"web_search"[\s\S]*?\}/g, '');
                                            cleanNextContent = cleanNextContent.replace(/web_search\.query\([^)]*\)/g, '');
                                            cleanNextContent = cleanNextContent.replace(/web_search\(query="[^"]*"\)/g, '');
                                            cleanNextContent = cleanNextContent.replace(/web_search\([^)]*\)/g, '');
                                            cleanNextContent = cleanNextContent.replace(/generate_image\([^)]*\)/g, '');
                                            cleanNextContent = cleanNextContent.replace(/delegate_to_agent\([^)]*\)/g, '');
                                            cleanNextContent = cleanNextContent.replace(/\b(web_search|generate_image|delegate_to_agent|search_web|image_gen)\s*\([^)]*\)/g, '');
                                            cleanNextContent = cleanNextContent.replace(/^[a-zA-Z0-9_]+\.call\([\s\S]*?\)\s*(\n|$)/gm, '');
                                            cleanNextContent = cleanNextContent.replace(/^[a-zA-Z0-9_]+\.[a-zA-Z0-9_]+\([^)]*\)\s*(\n|$)/gm, '');
                                            cleanNextContent = cleanNextContent.replace(/^.*\.call\([\s\S]*?\)\s*(\n|$)/gm, '');
                                            cleanNextContent = cleanNextContent.replace(/^.*\b(web_search|generate_image|delegate_to_agent)\([^)]*\).*(\n|$)/gm, '');
                                            if (cleanNextContent.trim() !== '') {
                                                currentStreamAccumulatedContent += cleanNextContent;
                                                console.log("[STREAM SENDING CHUNK - Collected Tool Follow-up]:", JSON.stringify({ content: cleanNextContent }));
                                                res.write(`data: ${JSON.stringify({ content: cleanNextContent })}\n\n`);
                                            }
                                        }
                                        if (((_y = nextChunk.choices[0]) === null || _y === void 0 ? void 0 : _y.finish_reason) === 'stop') {
                                            finalAiMessageTextForDb = currentStreamAccumulatedContent;
                                            console.log("[Stream] Interaction ended after collected tool call follow-up.");
                                            break main_stream_loop;
                                        }
                                    }
                                }
                                catch (e_4_1) { e_4 = { error: e_4_1 }; }
                                finally {
                                    try {
                                        if (!_3 && !_g && (_h = nextStream_2.return)) yield _h.call(nextStream_2);
                                    }
                                    finally { if (e_4) throw e_4.error; }
                                }
                            }
                            console.log("[Stream] Collected tool calls processed.");
                            break main_stream_loop;
                        }
                        // For zero-shot function calling, if LLM finishes with 'stop' and no tools were called,
                        // that's perfectly fine - it means the LLM decided no tools were needed
                        if (finishReason === 'stop' && toolCalls.length === 0) {
                            console.log("[Stream] LLM finished normally without using tools - this is expected behavior.");
                            // Special case: If user uploaded an image and Claude analyzed it, 
                            // but LLM gave an unhelpful response, provide the Claude description instead
                            if (claudeDescription && currentStreamAccumulatedContent.trim().length < 50 &&
                                (currentStreamAccumulatedContent.includes('generate_image') ||
                                    currentStreamAccumulatedContent.trim().length < 10)) {
                                console.log("[Stream] Providing Claude image description instead of unhelpful LLM response.");
                                const imageCaption = `Here's what I can see in the image:\n\n${claudeDescription}`;
                                finalAiMessageTextForDb = imageCaption;
                                res.write(`data: ${JSON.stringify({ content: imageCaption })}\n\n`);
                            }
                            else {
                                finalAiMessageTextForDb = currentStreamAccumulatedContent;
                            }
                            break main_stream_loop;
                        }
                        // Handle cases where LLM collected tool calls but finished with 'stop' instead of 'tool_calls'
                        if (finishReason === 'stop' && toolCalls.length > 0) {
                            console.log(`[Stream] LLM finished with 'stop' but collected ${toolCalls.length} tool calls. Processing them...`);
                            // Process the collected tool calls as if finish_reason was 'tool_calls'
                            messagesForLlm.push({ role: 'assistant', tool_calls: toolCalls });
                            // Continue with tool execution logic (same as the tool_calls case above)
                            // This ensures tool calls are processed even when finish_reason is 'stop'
                        }
                        if (needsWebSearchStream && toolCalls.length === 0) { // Fallback needed
                            console.log("[Stream] FALLBACK: LLM should have called web_search but didn't. Triggering...");
                            // Show loading for fallback search
                            res.write(`data: ${JSON.stringify({ loading: true, message: "Searching..." })}\n\n`);
                            const fallbackSearchQuery = yield generateSearchQuery([{ role: 'user', content: originalUserPrompt }], OPENROUTER_API_KEY);
                            if (!fallbackSearchQuery || fallbackSearchQuery === 'NO_SEARCH_NEEDED') {
                                console.log(`[Stream] FALLBACK: generateSearchQuery yielded '${fallbackSearchQuery}'. Using initial LLM output for DB.`);
                                // Clear loading and use initial response
                                res.write(`data: ${JSON.stringify({ loading: false })}\n\n`);
                                // finalAiMessageTextForDb is already set to currentStreamAccumulatedContent (initial LLM output)
                                finalAiSourcesForDb = null; // Ensure no sources if fallback search doesn't run
                                global[`streamWebSearchSources_${conversationId}`] = null;
                            }
                            else {
                                console.log(`[Stream] FALLBACK: Using LLM-generated search query: "${fallbackSearchQuery}"`);
                                yield handleWebSearchTool(originalUserPrompt, { query: fallbackSearchQuery }, 'fallback-search');
                                const searchContextFromTool = global.currentWebSearchContext || "No content from web search.";
                                const searchSourcesFromTool = global.currentWebSearchSources || []; // string[]
                                // Only send sources notification for fallback search, don't stream raw context
                                res.write(`data: ${JSON.stringify({
                                    searchResults: searchSourcesFromTool,
                                    toolCallId: 'fallback-search',
                                    toolName: 'web_search',
                                    searchStatus: "completed"
                                })}\n\n`);
                                finalAiSourcesForDb = searchSourcesFromTool;
                                global[`streamWebSearchSources_${conversationId}`] = finalAiSourcesForDb;
                                currentStreamAccumulatedContent = ""; // Reset for the new synthesized answer from fallback
                                const synthesisSystemPrompt = `You are a helpful assistant. Your SOLE task is to synthesize an answer to the user's question STRICTLY using ONLY the provided current information. DO NOT use any prior knowledge.

If the user is asking about a latest model release, look for specific model names, version numbers, and release dates in the provided text.

If the provided information is from a social media site (like X.com/Twitter) and includes a section labeled "Latest Post/Tweet (Likely):", prioritize the content under this label to answer questions about the latest post. Use the "Following Post/Tweet:" section for context if available and necessary, but clearly focus your answer on the content identified as the latest.

If the provided information appears to be a general collection of multiple posts or tweets without clear "Latest" labeling, identify the LATEST post/tweet from that collection (usually the first one or the one with the most recent timestamp if available) and use its content to answer the user's query.

If the information is from a news article or documentation, focus on direct quotes, specific names, versions, or dates relevant to the user's query about the "latest" information. Note the article's date if mentioned.

If, after careful review of the provided information, the specific details the user is asking for (e.g., the exact text of a latest tweet, a specific model name, or release date) are not present, explicitly state that the information isn't available in the provided context. Do not invent or infer details not present.

Do not mention that you searched for information or that the information was scraped; just provide the answer based on the current data.`;
                                const searchMessage = { role: "user", content: `Based on this current information: ${searchContextFromTool.substring(0, 4000)}\n\nPlease answer: ${originalUserPrompt}` };
                                // Clear loading before starting synthesis
                                res.write(`data: ${JSON.stringify({ loading: false })}\n\n`);
                                const followupStream = yield openrouter.chat.completions.create({
                                    model: MODEL_NAME,
                                    messages: [
                                        { role: "system", content: synthesisSystemPrompt },
                                        searchMessage
                                    ],
                                    stream: true,
                                });
                                try {
                                    for (var _4 = true, followupStream_1 = (e_5 = void 0, __asyncValues(followupStream)), followupStream_1_1; followupStream_1_1 = yield followupStream_1.next(), _k = followupStream_1_1.done, !_k; _4 = true) {
                                        _m = followupStream_1_1.value;
                                        _4 = false;
                                        const followupChunk = _m;
                                        const followupDelta = (_z = followupChunk.choices[0]) === null || _z === void 0 ? void 0 : _z.delta;
                                        if ((followupDelta === null || followupDelta === void 0 ? void 0 : followupDelta.content) && followupDelta.content.trim() !== '') {
                                            let cleanFollowupContent = followupDelta.content;
                                            // Remove python_tag artifacts
                                            cleanFollowupContent = cleanFollowupContent.replace(/< скульptурapython_tag\|>.*?<\/python_tag\|>/g, '');
                                            cleanFollowupContent = cleanFollowupContent.replace(/< скульptурapython_tag\|>.*$/g, '');
                                            // Remove JSON tool call artifacts
                                            cleanFollowupContent = cleanFollowupContent.replace(/\{\s*"name":\s*"web_search"[\s\S]*?\}/g, '');
                                            // Remove function call syntax like web_search.query("...")
                                            cleanFollowupContent = cleanFollowupContent.replace(/web_search\.query\([^)]*\)/g, '');
                                            cleanFollowupContent = cleanFollowupContent.replace(/web_search\(query="[^"]*"\)/g, '');
                                            cleanFollowupContent = cleanFollowupContent.replace(/web_search\([^)]*\)/g, '');
                                            cleanFollowupContent = cleanFollowupContent.replace(/generate_image\([^)]*\)/g, '');
                                            cleanFollowupContent = cleanFollowupContent.replace(/delegate_to_agent\([^)]*\)/g, '');
                                            // Remove any tool call patterns with parentheses
                                            cleanFollowupContent = cleanFollowupContent.replace(/\b(web_search|generate_image|delegate_to_agent|search_web|image_gen)\s*\([^)]*\)/g, '');
                                            // Remove general *.call(...) artifacts
                                            cleanFollowupContent = cleanFollowupContent.replace(/^[a-zA-Z0-9_]+\.call\([\s\S]*?\)\s*(\n|$)/gm, '');
                                            cleanFollowupContent = cleanFollowupContent.replace(/^[a-zA-Z0-9_]+\.[a-zA-Z0-9_]+\([^)]*\)\s*(\n|$)/gm, '');
                                            // Remove any remaining function call patterns
                                            cleanFollowupContent = cleanFollowupContent.replace(/^.*\.call\([\s\S]*?\)\s*(\n|$)/gm, '');
                                            cleanFollowupContent = cleanFollowupContent.replace(/^.*\b(web_search|generate_image|delegate_to_agent)\([^)]*\).*(\n|$)/gm, '');
                                            if (cleanFollowupContent.trim() !== '') {
                                                currentStreamAccumulatedContent += cleanFollowupContent;
                                                console.log("[STREAM SENDING CHUNK - Fallback Synthesis]:", JSON.stringify({ content: cleanFollowupContent })); // DEBUG LOG
                                                res.write(`data: ${JSON.stringify({ content: cleanFollowupContent })}\n\n`);
                                            }
                                        }
                                        if (((_0 = followupChunk.choices[0]) === null || _0 === void 0 ? void 0 : _0.finish_reason) === 'stop') {
                                            break; // Break from followupStream loop
                                        }
                                    }
                                }
                                catch (e_5_1) { e_5 = { error: e_5_1 }; }
                                finally {
                                    try {
                                        if (!_4 && !_k && (_l = followupStream_1.return)) yield _l.call(followupStream_1);
                                    }
                                    finally { if (e_5) throw e_5.error; }
                                }
                                finalAiMessageTextForDb = currentStreamAccumulatedContent; // Override with synthesized fallback content
                                console.log("[Stream] FALLBACK: Using synthesized fallback response for DB.");
                            }
                        }
                        else if ((previousImageUrl) && toolCalls.length === 0) {
                            // Image generation fallback - LLM should have called generate_image but didn't
                            console.log("[Stream] FALLBACK: LLM should have called generate_image but didn't. Triggering manually...");
                            res.write(`data: ${JSON.stringify({ loading: true, message: "Generating image..." })}\n\n`);
                            try {
                                // Extract or generate image prompt from user message
                                let imagePrompt = originalUserPrompt;
                                if (imagePrompt.toLowerCase().includes('generate') || imagePrompt.toLowerCase().includes('create')) {
                                    // Clean up the prompt by removing command words
                                    imagePrompt = imagePrompt.replace(/^(great\s+)?(generate|create|draw|make)\s+(an?\s+)?(image|picture|photo)\s+(that\s+)?(represents|of|showing|with)?\s*/i, '').trim();
                                }
                                console.log(`[Stream] FALLBACK: Using extracted image prompt: "${imagePrompt}"`);
                                // Determine if this is an edit operation
                                let imageToEdit = null;
                                if (previousImageUrl) {
                                    imageToEdit = previousImageUrl;
                                    // If no explicit previousImageUrl, try to find the most recent image from conversation
                                    if (!imageToEdit) {
                                        for (let i = messagesForLlm.length - 1; i >= 0; i--) {
                                            const msg = messagesForLlm[i];
                                            if (msg.role === 'assistant' && typeof msg.content === 'string') {
                                                const imageUrlMatch = msg.content.match(/Image URL: (https?:\/\/[^\s]+)/);
                                                if (imageUrlMatch) {
                                                    imageToEdit = imageUrlMatch[1];
                                                    break;
                                                }
                                            }
                                        }
                                    }
                                }
                                // Call the BFL API directly
                                const imageUrl = yield (0, bflImageService_1.callBflFluxDev)(imagePrompt, imageToEdit);
                                const imageGenResponseText = imageToEdit ?
                                    `I've edited the image based on your request: "${imagePrompt}".` :
                                    `I've generated an image based on your prompt: "${imagePrompt}".`;
                                // Clear loading before sending image result
                                res.write(`data: ${JSON.stringify({ loading: false })}\n\n`);
                                res.write(`data: ${JSON.stringify({
                                    imageUrl: imageUrl,
                                    imagePrompt: imagePrompt,
                                    content: imageGenResponseText,
                                    toolCallId: 'fallback-image',
                                    toolName: 'generate_image',
                                    isEdit: !!imageToEdit,
                                    originalImageUrl: imageToEdit
                                })}\n\n`);
                                global[`streamImageResult_${conversationId}`] = {
                                    imageUrl,
                                    imagePrompt: imagePrompt,
                                    responseText: imageGenResponseText,
                                    isEdit: !!imageToEdit,
                                    originalImageUrl: imageToEdit
                                };
                                finalAiImageForDb = imageUrl;
                                finalAiImagePromptForDb = imagePrompt;
                                finalAiMessageTextForDb = imageGenResponseText;
                                console.log("[Stream] FALLBACK: Image generated successfully via fallback mechanism.");
                            }
                            catch (imageError) {
                                console.error("[Stream] FALLBACK: Image generation failed:", imageError.message);
                                res.write(`data: ${JSON.stringify({ loading: false })}\n\n`);
                                res.write(`data: ${JSON.stringify({ error: `Image generation failed: ${imageError.message}` })}\n\n`);
                            }
                        }
                        // If no fallback, finalAiMessageTextForDb is already currentStreamAccumulatedContent.
                        console.log("[Stream] Main LLM turn finished with 'stop'.");
                        break main_stream_loop;
                    }
                }
            } // End of main_stream_loop
        }
        catch (e_2_1) { e_2 = { error: e_2_1 }; }
        finally {
            try {
                if (!_1 && !_a && (_b = stream_2.return)) yield _b.call(stream_2);
            }
            finally { if (e_2) throw e_2.error; }
        }
        // --- After stream is fully processed ---
        console.log("[Stream] Processing complete. Final DB text will be:", finalAiMessageTextForDb.substring(0, 100) + "...");
        // Get sources from the global context (this should be string[])
        let sourcesForDoneEvent = global[`streamWebSearchSources_${conversationId}`];
        // Ultra-paranoid filter for sourcesForDoneEvent before sending and assigning to finalAiSourcesForDb
        if (sourcesForDoneEvent && Array.isArray(sourcesForDoneEvent)) {
            console.log(`[Stream Done] Initial sourcesFromTool for ${conversationId}:`, JSON.stringify(sourcesForDoneEvent)); // Log before filter
            sourcesForDoneEvent = sourcesForDoneEvent.filter((url) => {
                const isValid = url &&
                    typeof url === 'string' &&
                    url.trim() !== '' &&
                    url.toLowerCase() !== 'null' &&
                    (url.startsWith('http://') || url.startsWith('https://'));
                if (!isValid && url !== null) { // Log problematic non-null URLs
                    console.warn(`[Stream Done] Filtering out problematic URL: '${url}' (type: ${typeof url})`);
                }
                return isValid;
            });
            console.log(`[Stream Done] Filtered sourcesForDoneEvent for ${conversationId}:`, JSON.stringify(sourcesForDoneEvent)); // Log after filter
            finalAiSourcesForDb = sourcesForDoneEvent; // Assign the cleaned array
            // Send sources in the done event, even if empty after filtering
            res.write(`data: ${JSON.stringify({ sources: sourcesForDoneEvent })}\n\n`);
        }
        else {
            if (sourcesForDoneEvent !== null && sourcesForDoneEvent !== undefined) { // Log if it's defined but not an array or null/undefined
                console.warn(`[Stream Done] sourcesFromTool was not a valid array or null/undefined for ${conversationId}:`, sourcesForDoneEvent);
            }
            finalAiSourcesForDb = null;
            res.write(`data: ${JSON.stringify({ sources: null })}\n\n`); // Explicitly send null if not a valid array initially
        }
        // Ad logic removed for hard paywall model
        // Save to DB
        if (userId && conversationId) {
            try {
                console.log(`[Stream - Save] User: ${userId}, Conv: ${conversationId}, Regen: ${isRegeneration}`);
                const aiMessageId = (0, crypto_1.randomUUID)();
                const userMessageToSave = {
                    id: isRegeneration && originalMessageId ? originalMessageId : (0, crypto_1.randomUUID)(),
                    text: originalUserPrompt, isUser: true, timestamp: new Date(),
                    attachedImageUri: baseImageUriForCurrentRequest,
                    attachedDocumentName: documentName,
                };
                const aiMessageToSave = {
                    id: aiMessageId,
                    text: finalAiMessageTextForDb || (finalAiImageForDb ? "I've generated an image for you." : "No content"),
                    isUser: false,
                    timestamp: new Date(),
                    imageUrl: finalAiImageForDb,
                    imagePrompt: finalAiImagePromptForDb,
                    sources: finalAiSourcesForDb,
                    reasoningContent: global[`streamReasoningContent_${conversationId}`] || null,
                    attachedImageUri: null,
                    attachedDocumentName: null,
                };
                const findQuery = { userId, conversationId };
                if (isRegeneration && originalMessageId) {
                    console.log(`[Stream - Regeneration] Looking for originalMessageId: ${originalMessageId}`);
                    const chat = yield Chat_1.default.findOne(findQuery);
                    if (chat) {
                        console.log(`[Stream - Regeneration] Found chat with ${chat.messages.length} messages`);
                        console.log(`[Stream - Regeneration] Message IDs in chat:`, chat.messages.map(m => ({ id: m.id, isUser: m.isUser, text: m.text.substring(0, 30) + '...' })));
                        const originalUserMessageIndex = chat.messages.findIndex(m => m.id === originalMessageId && m.isUser);
                        console.log(`[Stream - Regeneration] Found originalUserMessageIndex: ${originalUserMessageIndex}`);
                        if (originalUserMessageIndex !== -1) {
                            const messagesBeforeEdit = chat.messages.slice(0, originalUserMessageIndex);
                            const updatedMessages = [...messagesBeforeEdit, userMessageToSave, aiMessageToSave];
                            console.log(`[Stream - Regeneration] Updating with ${updatedMessages.length} messages (was ${chat.messages.length})`);
                            yield Chat_1.default.updateOne(findQuery, { $set: { messages: updatedMessages, updatedAt: new Date() } });
                        }
                        else {
                            console.warn(`[Stream - Regeneration] Could not find original message with ID ${originalMessageId}. Falling back to push.`);
                            yield Chat_1.default.updateOne(findQuery, { $push: { messages: aiMessageToSave }, $set: { updatedAt: new Date() } });
                        }
                    }
                    else {
                        console.warn(`[Stream - Regeneration] Could not find chat for regeneration.`);
                    }
                }
                else {
                    const existingChat = yield Chat_1.default.findOne(findQuery);
                    if (existingChat) {
                        yield Chat_1.default.updateOne(findQuery, { $push: { messages: { $each: [userMessageToSave, aiMessageToSave] } }, $set: { updatedAt: new Date() } });
                    }
                    else {
                        yield Chat_1.default.create({
                            userId, conversationId,
                            title: originalUserPrompt.substring(0, 50) + "...",
                            messages: [userMessageToSave, aiMessageToSave],
                            createdAt: new Date(), updatedAt: new Date()
                        });
                    }
                }
                console.log(`[Stream] History saved for conversation ${conversationId}.`);
            }
            catch (dbError) {
                console.error('[Stream] Error saving history:', dbError);
            }
        }
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
    }
    catch (error) {
        console.error("[Stream Error]:", error);
        try {
            res.write(`data: ${JSON.stringify({ error: error.message || "Unknown stream error" })}\n\n`);
            res.write(`data: ${JSON.stringify({ done: true })}\n\n`); // Ensure client knows stream ended
            res.end();
        }
        catch (writeError) {
            console.error("[Stream Error] Failed to write error to client:", writeError);
        }
    }
    finally {
        // Clean up global context variables for this conversation
        delete global[`streamWebSearchSources_${conversationId}`];
        delete global[`streamImageResult_${conversationId}`];
        delete global[`streamReasoningContent_${conversationId}`];
    }
}));
// --- Helper function to detect if a question would benefit from thinking mode ---
function shouldUseThinkingMode(userMessage, apiKey) {
    return __awaiter(this, void 0, void 0, function* () {
        var _a, _b, _c;
        if (!apiKey) {
            console.error("[shouldUseThinkingMode] Error: API key is missing.");
            return false;
        }
        const thinkingDetectionClient = new openai_1.default({
            baseURL: "https://openrouter.ai/api/v1",
            apiKey: apiKey,
        });
        const detectionPrompt = `Your task is to classify the user's message. Read the user message carefully.
User message: "${userMessage}"

Consider the following criteria for when detailed step-by-step reasoning (thinking mode) is beneficial:
- Complex problem-solving or analysis
- Mathematical calculations or logic puzzles
- Comparing multiple options or concepts
- Explaining complex topics or processes
- Ethical, philosophical, or strategic discussions
- Multi-step reasoning or decision-making
- Technical explanations that require breaking down concepts

Criteria for when thinking mode is NOT needed:
- Simple factual questions
- Current events or real-time information requests (these might need web search instead)
- Basic greetings or casual conversation
- Image generation requests
- Simple yes/no questions
- Basic definitions or straightforward explanations

Based on the user message and these criteria, should thinking mode be used?
Respond with ONLY the literal string "true" or the literal string "false". No other words, no explanation. Just "true" or "false".`;
        console.log("[shouldUseThinkingMode] Prompt sent for classification (simplified):\n", detectionPrompt); // Log the prompt
        try {
            const completion = yield thinkingDetectionClient.chat.completions.create({
                model: MODEL_NAME, // Consider if a smaller/faster model is suitable for classification
                messages: [{ role: "user", content: detectionPrompt }],
                max_tokens: 10,
                temperature: 0.1,
                stream: false,
            });
            const response = (_c = (_b = (_a = completion.choices[0]) === null || _a === void 0 ? void 0 : _a.message) === null || _b === void 0 ? void 0 : _b.content) === null || _c === void 0 ? void 0 : _c.trim().toLowerCase();
            console.log(`[shouldUseThinkingMode] Raw LLM response for "${userMessage.substring(0, 50)}...": '${response}'`); // Log raw response
            const result = response === 'true';
            console.log(`[shouldUseThinkingMode] Parsed result: ${result}`);
            return result;
        }
        catch (error) {
            console.error("[shouldUseThinkingMode] Error calling LLM:", error.message);
            return false; // Default to standard mode on error
        }
    });
}
// --- Helper function to detect if a question requires web search ---
function shouldUseWebSearch(userMessage, apiKey) {
    return __awaiter(this, void 0, void 0, function* () {
        var _a, _b, _c;
        if (!apiKey) {
            console.error("[shouldUseWebSearch] Error: API key is missing.");
            return false; // Default to no web search if no API key
        }
        const webSearchDetectionClient = new openai_1.default({
            baseURL: "https://openrouter.ai/api/v1",
            apiKey: apiKey,
        });
        const currentDate = new Date().toISOString().split('T')[0];
        const detectionPrompt = `Analyze the following user message and determine if it requires current, real-time, or recent information that would need a web search.

Current date: ${currentDate}

Questions that NEED web search typically involve:
- Current events, news, or recent happenings
- Real-time information (weather, stock prices, sports scores)
- Recent developments in technology, politics, or any field
- Information about businesses, websites, or services that change frequently
- Current availability, pricing, or status of products/services
- Recent research, studies, or publications
- Current laws, regulations, or policies
- Up-to-date statistics or data
- Information about ongoing events or situations

Questions that do NOT need web search:
- General knowledge or historical facts
- Well-established scientific concepts or theories
- Mathematical calculations or logic problems
- Creative writing or image generation requests
- Personal advice or opinions
- Explanations of concepts that don't change over time
- Programming help with established languages/frameworks
- Basic definitions or explanations

User message: "${userMessage}"

Respond with only "true" if this question requires current information that would need web search, or "false" if it can be answered with existing knowledge.`;
        try {
            const completion = yield webSearchDetectionClient.chat.completions.create({
                model: MODEL_NAME,
                messages: [{ role: "user", content: detectionPrompt }],
                max_tokens: 10,
                temperature: 0.1, // Low temperature for consistent classification
                stream: false,
            });
            const response = (_c = (_b = (_a = completion.choices[0]) === null || _a === void 0 ? void 0 : _a.message) === null || _b === void 0 ? void 0 : _b.content) === null || _c === void 0 ? void 0 : _c.trim().toLowerCase();
            console.log(`[shouldUseWebSearch] LLM response for "${userMessage.substring(0, 50)}...": ${response}`);
            return response === 'true';
        }
        catch (error) {
            console.error("[shouldUseWebSearch] Error calling LLM:", error.message);
            return false; // Default to no web search on error
        }
    });
}
// --- Get chat history (Modified for Auth & Multiple Conversations) ---
router.get('/history', auth_1.protect, auth_1.requireAuth, (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const userId = req.user._id;
    console.log(`Fetching ALL conversations for authenticated user: ${userId}`);
    try {
        // Find ALL chat documents for this user, sort by last updated
        const userChats = yield Chat_1.default.find({ userId: userId }).sort({ updatedAt: -1 });
        if (!userChats || userChats.length === 0) {
            console.log(`No chat history found for user ${userId}.`);
            return res.json({ conversations: [] });
        }
        // Map the chat documents to the format expected by the frontend
        const formattedConversations = userChats.map(chat => {
            // Map messages within each chat
            const formattedMessages = chat.messages.map((m, index) => ({
                id: m.id || `${chat.conversationId}-${m.timestamp.getTime()}-${index}`, // Use stored ID or fallback
                text: m.text,
                isUser: m.isUser,
                timestamp: m.timestamp,
                imageUrl: m.imageUrl || null,
                imagePrompt: m.imagePrompt || null,
                sources: m.sources || null,
                reasoningContent: m.reasoningContent || null,
                attachedImageUri: m.attachedImageUri || null,
                attachedDocumentName: m.attachedDocumentName || null,
            }));
            // Return the conversation object for the frontend
            return {
                id: chat.conversationId, // Use conversationId as the ID for the frontend list
                title: chat.title || 'Chat',
                messages: formattedMessages,
                // Add updatedAt if useful for sorting on frontend?
                // updatedAt: chat.updatedAt 
            };
        });
        res.json({ conversations: formattedConversations }); // Send the array of conversations
    }
    catch (error) {
        console.error(`Error fetching all chat history for user ${userId}:`, error);
        res.status(500).json({ error: 'Internal server error fetching history' });
    }
}));
// --- Delete conversation ---
router.delete('/:conversationId', auth_1.protect, auth_1.requireAuth, (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const userId = req.user._id;
    const { conversationId } = req.params;
    console.log(`Deleting conversation ${conversationId} for user ${userId}`);
    try {
        // Find and delete the conversation
        const deletedChat = yield Chat_1.default.findOneAndDelete({
            userId: userId,
            conversationId: conversationId
        });
        if (!deletedChat) {
            console.log(`Conversation ${conversationId} not found for user ${userId}`);
            return res.status(404).json({ error: 'Conversation not found' });
        }
        console.log(`Successfully deleted conversation ${conversationId} for user ${userId}`);
        res.json({ success: true, message: 'Conversation deleted successfully' });
    }
    catch (error) {
        console.error(`Error deleting conversation ${conversationId} for user ${userId}:`, error);
        res.status(500).json({ error: 'Internal server error deleting conversation' });
    }
}));
exports.default = router;
