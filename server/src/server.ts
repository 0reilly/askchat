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

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5001;
const MONGO_URI = process.env.MONGO_URI;

// --- Middleware --- 
app.use(cors({ 
    origin: [
        'http://localhost:3000',  // Web client
        'http://localhost:5001',  // API server (for development)
        'http://localhost:8081',  // Expo dev server
        'http://192.168.1.41:8081', // Expo dev server on network
        'exp://192.168.1.41:8081', // Expo protocol
        'exp://localhost:8081'     // Expo protocol localhost
    ],
    credentials: true
}));
app.use(express.json({ limit: '50mb' })); 
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(cookieParser());

// Add timeout middleware for long-running requests (DeepSeek reasoning model)
app.use((req, res, next) => {
    // Set timeout to 30 minutes for all requests
    req.setTimeout(1800000); // 30 minutes in milliseconds
    res.setTimeout(1800000); // 30 minutes in milliseconds
    next();
});

// --- API Routes --- 
app.use('/api/chat', chatRoutes);

// --- Add tracer for /api/auth ---
app.use('/api/auth', (req, res, next) => {
    console.log(`[AUTH TRACER] Hit /api/auth middleware. Method: ${req.method}, Path: ${req.path}, Original URL: ${req.originalUrl}`);
    next();
});
console.log("Mounting /api/auth routes..."); // Log mounting
app.use('/api/auth', authRoutes);
app.use('/api/ads', adRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/agent', agentRoutes);

// Serve static files from the React app in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '..', '..', 'client', 'dist')));

  // The "catchall" handler: for any request that doesn't
  // match one above, send back React's index.html file.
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