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
exports.executeAgentTask = executeAgentTask;
exports.formatAgentResponse = formatAgentResponse;
const openai_1 = __importDefault(require("openai"));
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const openrouter = new openai_1.default({
    baseURL: "https://openrouter.ai/api/v1",
    apiKey: OPENROUTER_API_KEY,
});
// Advanced Claude model for agent tasks
const AGENT_MODEL = "anthropic/claude-3.5-sonnet";
function executeAgentTask(request) {
    return __awaiter(this, void 0, void 0, function* () {
        var _a, _b;
        console.log(`[InternalAgent] Processing task: ${request.query.substring(0, 100)}...`);
        if (!OPENROUTER_API_KEY) {
            return {
                success: false,
                response: "",
                error: "OpenRouter API key not configured"
            };
        }
        try {
            const systemPrompt = `You are Claude, a helpful AI assistant specialized in software development and complex project management.

CAPABILITIES:
- You can create comprehensive software applications
- You understand modern development practices and frameworks
- You can provide complete, working code solutions
- You can break down complex projects into manageable steps
- You excel at full-stack development (frontend, backend, databases)

INSTRUCTIONS:
1. When asked to create software applications, provide complete, production-ready code
2. Include proper error handling, security considerations, and best practices
3. Provide clear setup instructions and documentation
4. Structure your response with clear sections
5. If the task requires multiple files, organize them clearly
6. Always include package.json, dependencies, and setup instructions
7. Make applications modern, responsive, and user-friendly

RESPONSE FORMAT:
Structure your response as follows:
- **Overview**: Brief description of what you're building
- **Architecture**: High-level technical approach
- **Implementation**: Complete code organized by files
- **Setup Instructions**: How to run the application
- **Features**: What the application can do

Be comprehensive, practical, and provide working solutions that can be immediately used.`;
            const userPrompt = request.context ?
                `Context: ${request.context}\n\nTask: ${request.query}` :
                request.query;
            const completion = yield openrouter.chat.completions.create({
                model: AGENT_MODEL,
                messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: userPrompt }
                ],
                max_tokens: 4000,
                temperature: 0.1,
                stream: false,
            });
            const response = (_b = (_a = completion.choices[0]) === null || _a === void 0 ? void 0 : _a.message) === null || _b === void 0 ? void 0 : _b.content;
            if (!response) {
                return {
                    success: false,
                    response: "",
                    error: "No response received from agent model"
                };
            }
            console.log(`[InternalAgent] Task completed successfully. Response length: ${response.length} characters`);
            return {
                success: true,
                response: response,
            };
        }
        catch (error) {
            console.error(`[InternalAgent] Error processing task:`, error.message);
            return {
                success: false,
                response: "",
                error: error.message || "Unknown error occurred"
            };
        }
    });
}
// Helper function to format agent responses for chat
function formatAgentResponse(agentResponse) {
    if (!agentResponse.success) {
        return `**Agent Error**: ${agentResponse.error}\n\nI encountered an issue while processing your request. Please try again or provide more specific details.`;
    }
    // Add a header to indicate this is from the internal agent
    return `🤖 **Agent Response**\n\n${agentResponse.response}`;
}
