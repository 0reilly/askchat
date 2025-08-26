import express from 'express';
import axios from 'axios';
import { URL } from 'url';

const router = express.Router();

const ALLOWED_HOSTS = new Set([
  'replicate.delivery',
  'replicate.com',
  'askchat.app',
  'cdn.askchat.app',
]);

router.get('/proxy', async (req, res) => {
  try {
    const rawUrl = (req.query.url as string) || '';
    if (!rawUrl) {
      return res.status(400).json({ error: 'Missing url parameter' });
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return res.status(400).json({ error: 'Invalid URL' });
    }

    if (parsed.protocol !== 'https:') {
      return res.status(400).json({ error: 'Only HTTPS URLs are allowed' });
    }

    if (!ALLOWED_HOSTS.has(parsed.hostname)) {
      return res.status(403).json({ error: 'Host not allowed' });
    }

    // Instead of proxying the bytes (which can lead to 404s on expiring URLs),
    // send a temporary redirect so clients fetch directly from the source.
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.redirect(302, rawUrl);
  } catch (err: any) {
    const msg = err?.message || 'Proxy error';
    console.error('[Image Proxy] Error:', msg);
    if (err?.response?.status) {
      res.status(err.response.status).end();
    } else {
      res.status(502).json({ error: 'Bad gateway' });
    }
  }
});

export default router;


