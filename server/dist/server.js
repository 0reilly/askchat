"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const mongoose_1 = __importDefault(require("mongoose"));
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
const cors_1 = __importDefault(require("cors"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
// Import routes
const chat_1 = __importDefault(require("./routes/chat"));
const auth_1 = __importDefault(require("./routes/auth"));
const ads_1 = __importDefault(require("./routes/ads"));
const billing_1 = __importDefault(require("./routes/billing"));
const agent_1 = __importDefault(require("./routes/agent"));
const test_1 = __importDefault(require("./routes/test"));
dotenv_1.default.config();
const app = (0, express_1.default)();
const PORT = process.env.PORT || 5001;
const MONGO_URI = process.env.MONGO_URI;
// --- Middleware --- 
app.use((0, cors_1.default)({
    origin: [
        'http://localhost:3000', // Web client
        'http://localhost:5001', // API server (for development)
        'http://localhost:8081', // Expo dev server
        'http://192.168.1.41:8081', // Expo dev server on network
        'http://192.168.1.44:8081', // Expo dev server on your machine
        'exp://192.168.1.41:8081', // Expo protocol
        'exp://192.168.1.44:8081', // Expo protocol on your machine
        'exp://localhost:8081' // Expo protocol localhost
    ],
    credentials: true
}));
app.use(express_1.default.json({ limit: '50mb' }));
app.use(express_1.default.urlencoded({ limit: '50mb', extended: true }));
app.use((0, cookie_parser_1.default)());
// Add timeout middleware for long-running requests (DeepSeek reasoning model)
app.use((req, res, next) => {
    // Set timeout to 30 minutes for all requests
    req.setTimeout(1800000); // 30 minutes in milliseconds
    res.setTimeout(1800000); // 30 minutes in milliseconds
    next();
});
// --- API Routes --- 
app.use('/api/chat', chat_1.default);
// --- Add tracer for /api/auth ---
app.use('/api/auth', (req, res, next) => {
    console.log(`[AUTH TRACER] Hit /api/auth middleware. Method: ${req.method}, Path: ${req.path}, Original URL: ${req.originalUrl}`);
    next();
});
console.log("Mounting /api/auth routes..."); // Log mounting
app.use('/api/auth', auth_1.default);
app.use('/api/ads', ads_1.default);
app.use('/api/billing', billing_1.default);
app.use('/api/agent', agent_1.default);
app.use('/api/test', test_1.default);
// Serve static files from the React app in production
if (process.env.NODE_ENV === 'production') {
    app.use(express_1.default.static(path_1.default.join(__dirname, '..', '..', 'client', 'dist')));
    // The "catchall" handler: for any request that doesn't
    // match one above, send back React's index.html file.
    app.get('*', (req, res) => {
        res.sendFile(path_1.default.join(__dirname, '..', '..', 'client', 'dist', 'index.html'));
    });
}
// --- MongoDB Connection --- 
if (!MONGO_URI) {
    console.error("FATAL ERROR: MONGO_URI environment variable is not set.");
    process.exit(1);
}
mongoose_1.default.connect(MONGO_URI)
    .then(() => console.log('MongoDB Connected'))
    .catch(err => {
    console.error('MongoDB Connection Error:', err);
    process.exit(1);
});
// --- Start Server --- 
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
