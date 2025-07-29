import express from 'express';
import puppeteer from 'puppeteer';

const router = express.Router();

// Simple cache to avoid hitting search engine too often during testing
const searchCache = new Map<string, any>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

async function performSearch(query: string): Promise<any[]> {
    console.log(`Performing web search for: "${query}"`);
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