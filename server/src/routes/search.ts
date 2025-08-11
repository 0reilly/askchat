import express from 'express';
import puppeteer from 'puppeteer';
import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const SERPER_API_KEY = process.env.SERPER_API_KEY;

interface SerperSearchResult {
    title: string;
    snippet: string;
    link: string;
}

interface SerperApiResponse {
    organic: SerperSearchResult[];
}

const router = express.Router();

// Simple cache to avoid hitting search engine too often during testing
const searchCache = new Map<string, any>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

async function performSearch(query: string): Promise<any[]> {
    console.log(`Performing web search for: "${query}"`);
    
    // Use Serper API if available, otherwise fall back to DuckDuckGo scraping
    if (SERPER_API_KEY) {
        console.log(`[Search Route] Using Serper API for search`);
        return await performSerperSearch(query);
    } else {
        console.log(`[Search Route] SERPER_API_KEY not configured, falling back to DuckDuckGo scraping`);
        return await performDuckDuckGoSearch(query);
    }
}

// --- Serper API Search Function ---
async function performSerperSearch(query: string): Promise<any[]> {
    try {
        const response = await axios.post('https://google.serper.dev/search', {
            q: query,
            num: 10, // Get 10 results
            gl: 'us', // Country: United States
            hl: 'en'  // Language: English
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

        const data = response.data as SerperApiResponse;
        console.log(`[Serper Search] Received ${data.organic?.length || 0} organic results`);

        if (!data.organic || data.organic.length === 0) {
            return [];
        }

        // Convert Serper results to our format
        return data.organic.slice(0, 10).map((result: SerperSearchResult) => ({
            title: result.title || '',
            snippet: result.snippet || '',
            link: result.link || ''
        })).filter((result: any) => result.title && result.snippet && result.link);

    } catch (error: any) {
        console.error(`[Serper Search] Error:`, error.message);
        return []; // Return empty array on error
    }
}

// --- DuckDuckGo Search Function (Fallback) ---
async function performDuckDuckGoSearch(query: string): Promise<any[]> {
    let browser = null;
    try {
        // Launch Puppeteer
        browser = await puppeteer.launch({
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
        const page = await browser.newPage();

        // Use DuckDuckGo for simpler scraping
        await page.goto(`https://duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
            waitUntil: 'networkidle2', // Wait for network activity to settle
        });

        // Scrape results - **NOTE: Selectors are fragile and may break if DDG changes layout**
        const results = await page.evaluate(() => {
            const items: any[] = [];
            document.querySelectorAll('.result').forEach((el, index) => {
                if (index >= 5) return; // Limit to top 5 results

                const titleElement = el.querySelector('.result__a');
                const snippetElement = el.querySelector('.result__snippet');
                const linkElement = el.querySelector('.result__a');

                const title = titleElement?.textContent?.trim() || '';
                const snippet = snippetElement?.textContent?.trim() || '';
                const link = linkElement?.getAttribute('href') || '';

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
                     } catch (e) { /* ignore parsing errors */ }
                    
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
    } catch (error) {
        console.error('Puppeteer search failed:', error);
        return []; // Return empty array on error
    } finally {
        if (browser) {
            await browser.close(); // Ensure browser is closed
            console.log('Browser closed.');
        }
    }
}

router.get('/', async (req, res) => {
    const query = req.query.q as string;

    if (!query) {
        return res.status(400).json({ error: 'Search query (q) is required' });
    }

    const cached = searchCache.get(query);
    if (cached && (Date.now() - cached.timestamp < CACHE_TTL)) {
        console.log(`Returning cached search results for: "${query}"`);
        return res.json({ results: cached.data });
    }

    try {
        const searchResults = await performSearch(query);
        // Cache the results
        searchCache.set(query, { data: searchResults, timestamp: Date.now() });
        // Clean up old cache entries occasionally (simple implementation)
        if (searchCache.size > 100) {
            const oldestKey = searchCache.keys().next().value;
            searchCache.delete(oldestKey);
        }
        res.json({ results: searchResults });
    } catch (error) {
        console.error('Error in search route:', error);
        res.status(500).json({ error: 'Failed to perform web search' });
    }
});

export default router; 