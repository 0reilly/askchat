import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import cors from 'cors';
import cookieParser from 'cookie-parser';

// Import routes
import chatRoutes from './routes/chat';
import authRoutes from './routes/auth';
import adRoutes from './routes/ads';
import billingRoutes from './routes/billing';
import agentRoutes from './routes/agent';
import testRoutes from './routes/test';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5001;
const MONGO_URI = process.env.MONGO_URI;

// --- Middleware --- 
// CORS: use ALLOWED_ORIGINS in production, dev list otherwise
const devOrigins = [
  'http://localhost:3000',
  'http://localhost:5001',
  'http://localhost:8081',
  'http://192.168.1.41:8081',
  'http://192.168.1.44:8081',
  'exp://192.168.1.41:8081',
  'exp://192.168.1.44:8081',
  'exp://localhost:8081',
];
const prodOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map(o => o.trim())
  .filter(Boolean);

app.use(cors({
  origin: process.env.NODE_ENV === 'production' && prodOrigins.length > 0 ? prodOrigins : devOrigins,
  credentials: true,
}));
app.use(express.json({ limit: '50mb' })); 
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(cookieParser());

// Add timeout middleware for long-running requests (DeepSeek reasoning model)
app.use((req, res, next) => {
  req.setTimeout(1800000);
  res.setTimeout(1800000);
  next();
});

// --- API Routes --- 
app.use('/api/chat', chatRoutes);

// --- Add tracer for /api/auth ---
app.use('/api/auth', (req, res, next) => {
  console.log(`[AUTH TRACER] Hit /api/auth middleware. Method: ${req.method}, Path: ${req.path}, Original URL: ${req.originalUrl}`);
  next();
});
console.log("Mounting /api/auth routes...");
app.use('/api/auth', authRoutes);
app.use('/api/ads', adRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/agent', agentRoutes);
app.use('/api/test', testRoutes);

// Serve static files from the React app in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '..', '..', 'client', 'dist')));

  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '..', '..', 'client', 'dist', 'index.html'));
  });
}

// --- MongoDB Connection --- 
if (!MONGO_URI) {
  console.error("FATAL ERROR: MONGO_URI environment variable is not set.");
  process.exit(1);
}

mongoose.connect(MONGO_URI)
  .then(() => console.log('MongoDB Connected'))
  .catch(err => {
    console.error('MongoDB Connection Error:', err);
    process.exit(1);
  });

// --- Start Server --- 
app.listen(PORT, () => console.log(`Server running on port ${PORT}`)); 