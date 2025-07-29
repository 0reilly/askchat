import OpenAI from 'openai';
import { spawn, ChildProcess } from 'child_process';
import * as fs from 'fs/promises';
import * as path from 'path';

interface AgentSession {
    sessionId: string;
    createdAt: Date;
    projects: Project[];
    currentProject: string | null;
    conversationHistory: OpenAI.Chat.Completions.ChatCompletionMessageParam[];
    backgroundProcesses: Map<string, ChildProcess>;
    workingDirectory: string;
}

interface Project {
    name: string;
    type: string;
    description: string;
    createdAt: Date;
}

interface Todo {
    id: string;
    title: string;
    description?: string;
    status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
    priority: 'low' | 'medium' | 'high' | 'urgent';
    dueDate?: string;
    createdAt: Date;
    updatedAt: Date;
    completionNotes?: string;
    progressNotes?: string;
}

export class AgentService {
    private sessions: Map<string, AgentSession> = new Map();
    private openai: OpenAI;
    private baseWorkingDirectory: string;

    constructor() {
        this.openai = new OpenAI({
            apiKey: process.env.DEEPSEEK_API_KEY,
            baseURL: 'https://api.deepseek.com/v1'
        });
        this.baseWorkingDirectory = path.join(process.cwd(), 'agent-sessions');
    }

    // Token counting utility (rough estimation)
    private countConversationTokens(messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[]): number {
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
    private async condenseConversation(messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[]): Promise<OpenAI.Chat.Completions.ChatCompletionMessageParam[]> {
        // Keep system message and last few messages, summarize the rest
        const systemMessage = messages.find(m => m.role === 'system');
        const recentMessages = messages.slice(-10); // Keep last 10 messages
        
        if (systemMessage) {
            return [systemMessage, ...recentMessages];
        }
        return recentMessages;
    }

    public getOrCreateSession(sessionId: string): AgentSession {
        if (!this.sessions.has(sessionId)) {
            const session: AgentSession = {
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
        return this.sessions.get(sessionId)!;
    }

    // Main method to process agent messages following the Python pattern exactly
    public async* processMessage(sessionId: string, userMessage: string, abortSignal?: AbortSignal): AsyncGenerator<string, void, unknown> {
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
            yield JSON.stringify({
                type: 'new_message',
                role: 'assistant',
                content: `⚠️ Conversation length: ${currentTokens} tokens. Condensing to prevent context overflow...`
            });
            session.conversationHistory = await this.condenseConversation(session.conversationHistory);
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
                    yield JSON.stringify({
                        type: 'new_message',
                        role: 'assistant',
                        content: `⚠️ Conversation length: ${currentTokens} tokens. Condensing to prevent context overflow...`
                    });
                    session.conversationHistory = await this.condenseConversation(session.conversationHistory);
                }
                
                // Send request to DeepSeek
                const response = await this.openai.chat.completions.create({
                    model: 'deepseek-reasoner',
                    messages: session.conversationHistory,
                    tools: tools,
                    stream: false
                });
                
                const responseMessage = response.choices[0].message;
                
                // Display reasoning content if available (Chain of Thought)
                if ('reasoning_content' in responseMessage && responseMessage.reasoning_content) {
                    yield JSON.stringify({
                        type: 'reasoning',
                        content: responseMessage.reasoning_content
                    });
                }
                
                // Check if the model wants to call functions
                if (responseMessage.tool_calls && responseMessage.tool_calls.length > 0) {
                    // Add the assistant's response to conversation
                    session.conversationHistory.push({
                        role: 'assistant',
                        content: responseMessage.content,
                        tool_calls: responseMessage.tool_calls.map(toolCall => ({
                            id: toolCall.id,
                            type: 'function' as const,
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
                        } catch (e) {
                            yield JSON.stringify({
                                type: 'new_message',
                                role: 'assistant',
                                content: `❌ Error parsing function arguments: ${e}`
                            });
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
                        
                        yield JSON.stringify({
                            type: 'new_message',
                            role: 'assistant',
                            content: `🔧 Calling function: ${functionName}`
                        });
                        
                        // Call the function
                        let functionResult: string;
                        if (functionName in functionMap) {
                            try {
                                functionResult = await functionMap[functionName as keyof typeof functionMap](session, functionArgs);
                                
                                // Handle special console output for write_multiple_files
                                if (functionName === 'write_multiple_files') {
                                    try {
                                        const resultData = JSON.parse(functionResult);
                                        if (resultData.success) {
                                            yield JSON.stringify({
                                                type: 'new_message',
                                                role: 'assistant',
                                                content: `✅ Successfully created ${resultData.results?.filter((r: any) => r.success).length || 0} files`
                                            });
                                            for (const result of resultData.results || []) {
                                                if (result.success) {
                                                    yield JSON.stringify({
                                                        type: 'new_message',
                                                        role: 'assistant',
                                                        content: `  • ${result.file_path} (+${result.lineCount} lines)`
                                                    });
                                                }
                                            }
                                        }
                                    } catch (e) {
                                        // Fall back to showing the raw result
                                        yield JSON.stringify({
                                            type: 'new_message',
                                            role: 'assistant',
                                            content: `✅ Function result: ${functionResult}`
                                        });
                                    }
                                } else {
                                    yield JSON.stringify({
                                        type: 'new_message',
                                        role: 'assistant',
                                        content: `✅ Function result: ${functionResult}`
                                    });
                                }
                            } catch (e) {
                                functionResult = JSON.stringify({
                                    success: false,
                                    message: `Error: ${e}`
                                });
                                yield JSON.stringify({
                                    type: 'new_message',
                                    role: 'assistant',
                                    content: `❌ Function error: ${e}`
                                });
                            }
                        } else {
                            functionResult = JSON.stringify({
                                success: false,
                                message: `Unknown function: ${functionName}`
                            });
                            yield JSON.stringify({
                                type: 'new_message',
                                role: 'assistant',
                                content: `❌ Unknown function: ${functionName}`
                            });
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
                        } catch (e) {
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
                        yield JSON.stringify({
                            type: 'new_message',
                            role: 'assistant',
                            content: `⚠️ Conversation length: ${currentTokens} tokens. Condensing to prevent context overflow...`
                        });
                        session.conversationHistory = await this.condenseConversation(session.conversationHistory);
                    }
                    
                    // Continue the loop to let the model make more function calls
                    continue;
                    
                } else {
                    // No more function calls, return the final response
                    session.conversationHistory.push({
                        role: 'assistant',
                        content: responseMessage.content
                    });
                    
                    yield JSON.stringify({
                        type: 'new_message',
                        role: 'assistant',
                        content: responseMessage.content || 'Task completed successfully.'
                    });
                    return;
                }
            }
            
            // If we hit max iterations, return the last response
            yield JSON.stringify({
                type: 'new_message',
                role: 'assistant',
                content: 'Maximum function call iterations reached. Project may be partially complete.'
            });
            
        } catch (error: any) {
            yield JSON.stringify({
                type: 'new_message',
                role: 'assistant',
                content: `❌ Error: ${error.message}`
            });
        }
    }

    // Placeholder for function map - you'll need to implement the actual functions
    private getFunctionMap() {
        return {
            create_file: this.createFile.bind(this),
            modify_file: this.modifyFile.bind(this),
            write_multiple_files: this.writeMultipleFiles.bind(this),
            // Add other functions as needed
        };
    }

    // Placeholder for tools - you'll need to implement the actual tools
    private getTools(): OpenAI.Chat.Completions.ChatCompletionTool[] {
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
    private async createFile(session: AgentSession, args: any): Promise<string> {
        // Implement file creation logic
        return JSON.stringify({ success: true, message: 'File created' });
    }

    private async modifyFile(session: AgentSession, args: any): Promise<string> {
        // Implement file modification logic
        return JSON.stringify({ success: true, message: 'File modified' });
    }

    private async writeMultipleFiles(session: AgentSession, args: any): Promise<string> {
        // Implement multiple file creation logic
        return JSON.stringify({ success: true, message: 'Files created' });
    }
} 