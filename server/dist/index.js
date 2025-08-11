"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const dotenv_1 = __importDefault(require("dotenv"));
// Import the configured app instance from server.ts
// This will also execute server.ts, including the app.listen call at the end
require("./server");
// Import subscription reminder service to initialize cron jobs
require("./services/subscriptionReminderService");
// Import email automation service to initialize cron jobs
require("./services/emailAutomationService");
// Load environment variables (might be redundant if server.ts also loads it, but safe)
dotenv_1.default.config();
// Remove duplicate app creation, middleware, route mounting, and app.listen
/*
const app = express();
const PORT = process.env.PORT || 5000;
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use('/api/hello', helloRoute);
app.use('/api/chat', chatRoute);
*/
const MONGO_URI = process.env.MONGO_URI; // Keep MONGO_URI check
if (!MONGO_URI) {
    console.error("FATAL ERROR: MONGO_URI environment variable is not set in index.ts.");
    process.exit(1);
}
// MongoDB connection - Keep this here to ensure DB is connected before server fully starts
// Note: server.ts might try to connect too if not careful, ensure only one connection attempt
// Or handle connection within server.ts and import app after connection is established there.
// For simplicity now, we keep connection logic here and just import server.ts.
console.log("[index.ts] Connecting to MongoDB...");
mongoose_1.default.connect(MONGO_URI)
    .then(() => {
    console.log('[index.ts] Connected to MongoDB. Server should be starting via server.ts import.');
    // Server startup (app.listen) is handled within the imported ./server file
})
    .catch((error) => {
    console.error('[index.ts] MongoDB connection error:', error);
    process.exit(1); // Exit if DB connection fails
});
