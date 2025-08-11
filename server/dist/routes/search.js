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
const puppeteer_1 = __importDefault(require("puppeteer"));
const axios_1 = __importDefault(require("axios"));
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const SERPER_API_KEY = process.env.SERPER_API_KEY;
const router = express_1.default.Router();
// Simple cache to avoid hitting search engine too often during testing
const searchCache = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes
function performSearch(query) {
    return __awaiter(this, void 0, void 0, function* () {
        console.log(`Performing web search for: "${query}"`);
        // Use Serper API if available, otherwise fall back to DuckDuckGo scraping
        if (SERPER_API_KEY) {
            console.log(`[Search Route] Using Serper API for search`);
            return yield performSerperSearch(query);
        }
        else {
            console.log(`[Search Route] SERPER_API_KEY not configured, falling back to DuckDuckGo scraping`);
            return yield performDuckDuckGoSearch(query);
        }
    });
}
// --- Serper API Search Function ---
function performSerperSearch(query) {
    return __awaiter(this, void 0, void 0, function* () {
        var _a;
        try {
            const response = yield axios_1.default.post('https://google.serper.dev/search', {
                q: query,
                num: 10, // Get 10 results
                gl: 'us', // Country: United States
                hl: 'en' // Language: English
            }, {
                headers: {
                    'X-API-KEY': SERPER_API_KEY,
                    'Content-Type': 'application/json'
                },
                timeout: 10000 // 10 second timeout
            });
            if (response.status !== 200) {
                throw new Error(`Serper API returned status ${response.status}`);
            }
            const data = response.data;
            console.log(`[Serper Search] Received ${((_a = data.organic) === null || _a === void 0 ? void 0 : _a.length) || 0} organic results`);
            if (!data.organic || data.organic.length === 0) {
                return [];
            }
            // Convert Serper results to our format
            return data.organic.slice(0, 10).map((result) => ({
                title: result.title || '',
                snippet: result.snippet || '',
                link: result.link || ''
            })).filter((result) => result.title && result.snippet && result.link);
        }
        catch (error) {
            console.error(`[Serper Search] Error:`, error.message);
            return []; // Return empty array on error
        }
    });
}
// --- DuckDuckGo Search Function (Fallback) ---
function performDuckDuckGoSearch(query) {
    return __awaiter(this, void 0, void 0, function* () {
        let browser = null;
        try {
            // Launch Puppeteer
            browser = yield puppeteer_1.default.launch({
                headless: true, // Run headless (no visible browser window)
                args: [
                    '--no-sandbox', // Required for running in Docker/Linux without a user namespace
                    '--disable-setuid-sandbox',
                    '--disable-dev-shm-usage', // Prevent /dev/shm usage issues in some environments
                    '--disable-accelerated-2d-canvas',
                    '--no-first-run',
                    '--no-zygote',
                    //'--single-process', // Uncomment if experiencing issues, may impact performance
                    '--disable-gpu' // Disable GPU hardware acceleration
                ]
            });
            const page = yield browser.newPage();
            // Use DuckDuckGo for simpler scraping
            yield page.goto(`https://duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
                waitUntil: 'networkidle2', // Wait for network activity to settle
            });
            // Scrape results - **NOTE: Selectors are fragile and may break if DDG changes layout**
            const results = yield page.evaluate(() => {
                const items = [];
                document.querySelectorAll('.result').forEach((el, index) => {
                    var _a, _b;
                    if (index >= 5)
                        return; // Limit to top 5 results
                    const titleElement = el.querySelector('.result__a');
                    const snippetElement = el.querySelector('.result__snippet');
                    const linkElement = el.querySelector('.result__a');
                    const title = ((_a = titleElement === null || titleElement === void 0 ? void 0 : titleElement.textContent) === null || _a === void 0 ? void 0 : _a.trim()) || '';
                    const snippet = ((_b = snippetElement === null || snippetElement === void 0 ? void 0 : snippetElement.textContent) === null || _b === void 0 ? void 0 : _b.trim()) || '';
                    const link = (linkElement === null || linkElement === void 0 ? void 0 : linkElement.getAttribute('href')) || '';
                    // Basic filtering (ignore empty or clearly non-result items)
                    if (title && snippet && link) {
                        // Decode URL if needed (DDG links are often redirects)
                        let actualLink = link;
                        try {
                            const urlParams = new URLSearchParams(link.split('?')[1]);
                            const uddg = urlParams.get('uddg');
                            if (uddg) {
                                actualLink = decodeURIComponent(uddg);
                            }
                        }
                        catch (e) { /* ignore parsing errors */ }
                        items.push({
                            title,
                            snippet,
                            link: actualLink,
                        });
                    }
                });
                return items;
            });
            console.log(`Found ${results.length} search results.`);
            return results;
        }
        catch (error) {
            console.error('Puppeteer search failed:', error);
            return []; // Return empty array on error
        }
        finally {
            if (browser) {
                yield browser.close(); // Ensure browser is closed
                console.log('Browser closed.');
            }
        }
    });
}
router.get('/', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const query = req.query.q;
    if (!query) {
        return res.status(400).json({ error: 'Search query (q) is required' });
    }
    const cached = searchCache.get(query);
    if (cached && (Date.now() - cached.timestamp < CACHE_TTL)) {
        console.log(`Returning cached search results for: "${query}"`);
        return res.json({ results: cached.data });
    }
    try {
        const searchResults = yield performSearch(query);
        // Cache the results
        searchCache.set(query, { data: searchResults, timestamp: Date.now() });
        // Clean up old cache entries occasionally (simple implementation)
        if (searchCache.size > 100) {
            const oldestKey = searchCache.keys().next().value;
            searchCache.delete(oldestKey);
        }
        res.json({ results: searchResults });
    }
    catch (error) {
        console.error('Error in search route:', error);
        res.status(500).json({ error: 'Failed to perform web search' });
    }
}));
exports.default = router;
