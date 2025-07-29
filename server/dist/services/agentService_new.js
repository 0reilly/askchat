"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __await = (this && this.__await) || function (v) { return this instanceof __await ? (this.v = v, this) : new __await(v); }
var __asyncGenerator = (this && this.__asyncGenerator) || function (thisArg, _arguments, generator) {
    if (!Symbol.asyncIterator) throw new TypeError("Symbol.asyncIterator is not defined.");
    var g = generator.apply(thisArg, _arguments || []), i, q = [];
    return i = Object.create((typeof AsyncIterator === "function" ? AsyncIterator : Object).prototype), verb("next"), verb("throw"), verb("return", awaitReturn), i[Symbol.asyncIterator] = function () { return this; }, i;
    function awaitReturn(f) { return function (v) { return Promise.resolve(v).then(f, reject); }; }
    function verb(n, f) { if (g[n]) { i[n] = function (v) { return new Promise(function (a, b) { q.push([n, v, a, b]) > 1 || resume(n, v); }); }; if (f) i[n] = f(i[n]); } }
    function resume(n, v) { try { step(g[n](v)); } catch (e) { settle(q[0][3], e); } }
    function step(r) { r.value instanceof __await ? Promise.resolve(r.value.v).then(fulfill, reject) : settle(q[0][2], r); }
    function fulfill(value) { resume("next", value); }
    function reject(value) { resume("throw", value); }
    function settle(f, v) { if (f(v), q.shift(), q.length) resume(q[0][0], q[0][1]); }
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AgentService = void 0;
const openai_1 = __importDefault(require("openai"));
const path = __importStar(require("path"));
class AgentService {
    constructor() {
        this.sessions = new Map();
        this.openai = new openai_1.default({
            apiKey: process.env.DEEPSEEK_API_KEY,
            baseURL: 'https://api.deepseek.com/v1'
        });
        this.baseWorkingDirectory = path.join(process.cwd(), 'agent-sessions');
    }
    // Token counting utility (rough estimation)
    countConversationTokens(messages) {
        let totalTokens = 0;
        for (const message of messages) {
            if (message.content) {
                // Rough estimation: 1 token ≈ 4 characters
                totalTokens += Math.ceil(message.content.length / 4);
            }
            if ('tool_calls' in message && message.tool_calls) {
                for (const toolCall of message.tool_calls) {
                    totalTokens += Math.ceil(toolCall.function.arguments.length / 4);
                }
            }
        }
        return totalTokens;
    }
    // Conversation condensation utility
    condenseConversation(messages) {
        return __awaiter(this, void 0, void 0, function* () {
            // Keep system message and last few messages, summarize the rest
            const systemMessage = messages.find(m => m.role === 'system');
            const recentMessages = messages.slice(-10); // Keep last 10 messages
            if (systemMessage) {
                return [systemMessage, ...recentMessages];
            }
            return recentMessages;
        });
    }
    getOrCreateSession(sessionId) {
        if (!this.sessions.has(sessionId)) {
            const session = {
                sessionId,
                createdAt: new Date(),
                projects: [],
                currentProject: null,
                conversationHistory: [],
                backgroundProcesses: new Map(),
                workingDirectory: path.join(this.baseWorkingDirectory, sessionId)
            };
            this.sessions.set(sessionId, session);
        }
        return this.sessions.get(sessionId);
    }
    // Main method to process agent messages following the Python pattern exactly
    processMessage(sessionId, userMessage, abortSignal) {
        return __asyncGenerator(this, arguments, function* processMessage_1() {
            var _a;
            const session = this.getOrCreateSession(sessionId);
            const functionMap = this.getFunctionMap();
            const tools = this.getTools();
            // Add user message to conversation
            session.conversationHistory.push({
                role: 'user',
                content: userMessage
            });
            // Check if conversation needs condensation (approaching 65k token limit)
            let currentTokens = this.countConversationTokens(session.conversationHistory);
            if (currentTokens > 55000) {
                yield yield __await(JSON.stringify({
                    type: 'new_message',
                    role: 'assistant',
                    content: `⚠️ Conversation length: ${currentTokens} tokens. Condensing to prevent context overflow...`
                }));
                session.conversationHistory = yield __await(this.condenseConversation(session.conversationHistory));
            }
            try {
                // Keep calling the model until no more function calls are needed
                const maxIterations = 200; // Prevent infinite loops
                let iteration = 0;
                while (iteration < maxIterations) {
                    iteration++;
                    // Check if conversation needs condensation before each API call
                    currentTokens = this.countConversationTokens(session.conversationHistory);
                    if (currentTokens > 55000) {
                        yield yield __await(JSON.stringify({
                            type: 'new_message',
                            role: 'assistant',
                            content: `⚠️ Conversation length: ${currentTokens} tokens. Condensing to prevent context overflow...`
                        }));
                        session.conversationHistory = yield __await(this.condenseConversation(session.conversationHistory));
                    }
                    // Send request to DeepSeek
                    const response = yield __await(this.openai.chat.completions.create({
                        model: 'deepseek-reasoner',
                        messages: session.conversationHistory,
                        tools: tools,
                        stream: false
                    }));
                    const responseMessage = response.choices[0].message;
                    // Display reasoning content if available (Chain of Thought)
                    if ('reasoning_content' in responseMessage && responseMessage.reasoning_content) {
                        yield yield __await(JSON.stringify({
                            type: 'reasoning',
                            content: responseMessage.reasoning_content
                        }));
                    }
                    // Check if the model wants to call functions
                    if (responseMessage.tool_calls && responseMessage.tool_calls.length > 0) {
                        // Add the assistant's response to conversation
                        session.conversationHistory.push({
                            role: 'assistant',
                            content: responseMessage.content,
                            tool_calls: responseMessage.tool_calls.map(toolCall => ({
                                id: toolCall.id,
                                type: 'function',
                                function: {
                                    name: toolCall.function.name,
                                    arguments: toolCall.function.arguments
                                }
                            }))
                        });
                        // Process each function call
                        for (const toolCall of responseMessage.tool_calls) {
                            const functionName = toolCall.function.name;
                            let functionArgs;
                            try {
                                functionArgs = JSON.parse(toolCall.function.arguments);
                            }
                            catch (e) {
                                yield yield __await(JSON.stringify({
                                    type: 'new_message',
                                    role: 'assistant',
                                    content: `❌ Error parsing function arguments: ${e}`
                                }));
                                const functionResult = JSON.stringify({
                                    success: false,
                                    message: `Invalid function arguments: ${e}`
                                });
                                session.conversationHistory.push({
                                    role: 'tool',
                                    tool_call_id: toolCall.id,
                                    content: functionResult
                                });
                                continue;
                            }
                            yield yield __await(JSON.stringify({
                                type: 'new_message',
                                role: 'assistant',
                                content: `🔧 Calling function: ${functionName}`
                            }));
                            // Call the function
                            let functionResult;
                            if (functionName in functionMap) {
                                try {
                                    functionResult = yield __await(functionMap[functionName](session, functionArgs));
                                    // Handle special console output for write_multiple_files
                                    if (functionName === 'write_multiple_files') {
                                        try {
                                            const resultData = JSON.parse(functionResult);
                                            if (resultData.success) {
                                                yield yield __await(JSON.stringify({
                                                    type: 'new_message',
                                                    role: 'assistant',
                                                    content: `✅ Successfully created ${((_a = resultData.results) === null || _a === void 0 ? void 0 : _a.filter((r) => r.success).length) || 0} files`
                                                }));
                                                for (const result of resultData.results || []) {
                                                    if (result.success) {
                                                        yield yield __await(JSON.stringify({
                                                            type: 'new_message',
                                                            role: 'assistant',
                                                            content: `  • ${result.file_path} (+${result.lineCount} lines)`
                                                        }));
                                                    }
                                                }
                                            }
                                        }
                                        catch (e) {
                                            // Fall back to showing the raw result
                                            yield yield __await(JSON.stringify({
                                                type: 'new_message',
                                                role: 'assistant',
                                                content: `✅ Function result: ${functionResult}`
                                            }));
                                        }
                                    }
                                    else {
                                        yield yield __await(JSON.stringify({
                                            type: 'new_message',
                                            role: 'assistant',
                                            content: `✅ Function result: ${functionResult}`
                                        }));
                                    }
                                }
                                catch (e) {
                                    functionResult = JSON.stringify({
                                        success: false,
                                        message: `Error: ${e}`
                                    });
                                    yield yield __await(JSON.stringify({
                                        type: 'new_message',
                                        role: 'assistant',
                                        content: `❌ Function error: ${e}`
                                    }));
                                }
                            }
                            else {
                                functionResult = JSON.stringify({
                                    success: false,
                                    message: `Unknown function: ${functionName}`
                                });
                                yield yield __await(JSON.stringify({
                                    type: 'new_message',
                                    role: 'assistant',
                                    content: `❌ Unknown function: ${functionName}`
                                }));
                            }
                            // Add function result to conversation
                            try {
                                // Try to parse and re-serialize to ensure valid JSON
                                if (functionResult && functionResult.trim()) {
                                    JSON.parse(functionResult); // Validate JSON
                                    session.conversationHistory.push({
                                        role: 'tool',
                                        tool_call_id: toolCall.id,
                                        content: functionResult
                                    });
                                }
                            }
                            catch (e) {
                                // If the result is not valid JSON, wrap it in a JSON structure
                                const wrappedResult = JSON.stringify({
                                    success: false,
                                    message: 'Function returned invalid JSON',
                                    raw_result: functionResult ? functionResult.substring(0, 1000) : '' // Truncate if too long
                                });
                                session.conversationHistory.push({
                                    role: 'tool',
                                    tool_call_id: toolCall.id,
                                    content: wrappedResult
                                });
                            }
                        }
                        // Check if conversation needs condensation after adding function results
                        currentTokens = this.countConversationTokens(session.conversationHistory);
                        if (currentTokens > 55000) {
                            yield yield __await(JSON.stringify({
                                type: 'new_message',
                                role: 'assistant',
                                content: `⚠️ Conversation length: ${currentTokens} tokens. Condensing to prevent context overflow...`
                            }));
                            session.conversationHistory = yield __await(this.condenseConversation(session.conversationHistory));
                        }
                        // Continue the loop to let the model make more function calls
                        continue;
                    }
                    else {
                        // No more function calls, return the final response
                        session.conversationHistory.push({
                            role: 'assistant',
                            content: responseMessage.content
                        });
                        yield yield __await(JSON.stringify({
                            type: 'new_message',
                            role: 'assistant',
                            content: responseMessage.content || 'Task completed successfully.'
                        }));
                        return yield __await(void 0);
                    }
                }
                // If we hit max iterations, return the last response
                yield yield __await(JSON.stringify({
                    type: 'new_message',
                    role: 'assistant',
                    content: 'Maximum function call iterations reached. Project may be partially complete.'
                }));
            }
            catch (error) {
                yield yield __await(JSON.stringify({
                    type: 'new_message',
                    role: 'assistant',
                    content: `❌ Error: ${error.message}`
                }));
            }
        });
    }
    // Placeholder for function map - you'll need to implement the actual functions
    getFunctionMap() {
        return {
            create_file: this.createFile.bind(this),
            modify_file: this.modifyFile.bind(this),
            write_multiple_files: this.writeMultipleFiles.bind(this),
            // Add other functions as needed
        };
    }
    // Placeholder for tools - you'll need to implement the actual tools
    getTools() {
        return [
            {
                type: 'function',
                function: {
                    name: 'create_file',
                    description: 'Create a file with specified content',
                    parameters: {
                        type: 'object',
                        properties: {
                            file_path: { type: 'string' },
                            content: { type: 'string' }
                        },
                        required: ['file_path', 'content']
                    }
                }
            }
            // Add other tools as needed
        ];
    }
    // Placeholder functions - implement these based on your existing code
    createFile(session, args) {
        return __awaiter(this, void 0, void 0, function* () {
            // Implement file creation logic
            return JSON.stringify({ success: true, message: 'File created' });
        });
    }
    modifyFile(session, args) {
        return __awaiter(this, void 0, void 0, function* () {
            // Implement file modification logic
            return JSON.stringify({ success: true, message: 'File modified' });
        });
    }
    writeMultipleFiles(session, args) {
        return __awaiter(this, void 0, void 0, function* () {
            // Implement multiple file creation logic
            return JSON.stringify({ success: true, message: 'Files created' });
        });
    }
}
exports.AgentService = AgentService;
