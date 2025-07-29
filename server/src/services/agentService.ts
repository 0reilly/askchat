import OpenAI from 'openai';
import { randomUUID } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { exec, spawn, ChildProcess } from 'child_process';
import { promisify } from 'util';
import TodoModel, { ITodo } from '../models/Todo';
import { performWebSearch } from '../routes/chat';

const execAsync = promisify(exec);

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
            baseURL: 'https://api.deepseek.com'
        });
        this.baseWorkingDirectory = process.env.AGENT_WORKING_DIR || path.resolve(process.cwd(), 'agent-sessions');
        
        // Ensure base working directory exists
        this.ensureDirectoryExists(this.baseWorkingDirectory);
    }

    private async ensureDirectoryExists(dirPath: string): Promise<void> {
        try {
            await fs.access(dirPath);
        } catch {
            await fs.mkdir(dirPath, { recursive: true });
        }
    }

    // Helper function to generate diff format
    private generateDiff(filePath: string, content: string, isNewFile: boolean = true): string {
        const lines = content.split('\n');
        const lineCount = lines.length;
        
        if (isNewFile) {
            // For new files, show all lines as additions
            const diffLines = lines.map((line, index) => `+${line}`);
            return `${filePath} +${lineCount}\n${diffLines.join('\n')}`;
        } else {
            // For modified files, we'd need to compare with existing content
            // For now, treat as new content
            const diffLines = lines.map((line, index) => `+${line}`);
            return `${filePath} +${lineCount}\n${diffLines.join('\n')}`;
        }
    }

    // Helper function to create collapsible code snippet message
    private createCollapsibleSnippet(filePath: string, content: string, lineCount: number): string {
        const escapedContent = content.replace(/`/g, '\\`').replace(/\$/g, '\\$');
        return `\`${filePath} +${lineCount}\`\n\n<details>\n<summary>Click to expand code</summary>\n\n\`\`\`\n${escapedContent}\n\`\`\`\n\n</details>`;
    }

    // Helper function to create a simpler file summary format
    private createFileSummary(filePath: string, content: string, lineCount: number): string {
        return `📄 **${filePath}** (+${lineCount} lines)\n\n\`\`\`\n${content}\n\`\`\``;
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

    // Helper function to safely parse tool call arguments
    private parseToolCallArguments(argsString: string, functionName: string): any {
        try {
            // First, try to clean up the arguments string
            let cleanedArgs = argsString || '';
            
            // Remove any trailing commas that might cause JSON parsing issues
            cleanedArgs = cleanedArgs.replace(/,(\s*[}\]])/g, '$1');
            
            // Try to fix common JSON issues
            if (cleanedArgs.trim()) {
                // Handle cases where the JSON might be incomplete
                if (!cleanedArgs.trim().startsWith('{') && !cleanedArgs.trim().startsWith('[')) {
                    // If it doesn't look like JSON, try to wrap it
                    cleanedArgs = `{"raw_args": ${JSON.stringify(cleanedArgs)}}`;
                }
                
                return JSON.parse(cleanedArgs);
            } else {
                return {};
            }
        } catch (e) {
            console.error(`[Agent Service] JSON parsing error for function ${functionName}:`, e);
            console.error(`[Agent Service] Raw arguments:`, argsString);
            
            // Try to extract arguments manually for common patterns
            try {
                // For create_todo, try to extract title
                if (functionName === 'create_todo') {
                    const titleMatch = argsString.match(/"title"\s*:\s*"([^"]+)"/);
                    if (titleMatch) {
                        return { title: titleMatch[1] };
                    } else {
                        // Try to extract any string as title
                        const stringMatch = argsString.match(/"([^"]+)"/);
                        if (stringMatch) {
                            return { title: stringMatch[1] };
                        } else {
                            return { title: "Untitled todo" };
                        }
                    }
                }
                // For create_file, try to extract file_path and content
                else if (functionName === 'create_file') {
                    const filePathMatch = argsString.match(/"file_path"\s*:\s*"([^"]+)"/);
                    const contentMatch = argsString.match(/"content"\s*:\s*"([^"]+)"/);
                    if (filePathMatch && contentMatch) {
                        return { 
                            file_path: filePathMatch[1], 
                            content: contentMatch[1] 
                        };
                    } else {
                        return { 
                            file_path: "untitled.txt", 
                            content: "Content could not be parsed" 
                        };
                    }
                }
                // For write_multiple_files, try to extract files array
                else if (functionName === 'write_multiple_files') {
                    const filesMatch = argsString.match(/"files"\s*:\s*\[([\s\S]*)\]/);
                    if (filesMatch) {
                        // Try to parse the files array
                        try {
                            const filesArray = JSON.parse(`[${filesMatch[1]}]`);
                            return { files: filesArray };
                        } catch {
                            return { files: [] };
                        }
                    } else {
                        return { files: [] };
                    }
                }
                // Default fallback
                else {
                    return { error: "Could not parse arguments" };
                }
            } catch (manualError) {
                console.error(`[Agent Service] Manual extraction also failed:`, manualError);
                return { error: "Failed to parse arguments" };
            }
        }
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
            const workingDir = path.join(this.baseWorkingDirectory, sessionId);
            console.log(`[Agent Service] Creating new session: ${sessionId}`);
            console.log(`[Agent Service] Working directory: ${workingDir}`);
            console.log(`[Agent Service] Base working directory: ${this.baseWorkingDirectory}`);
            
            const session: AgentSession = {
                sessionId,
                createdAt: new Date(),
                projects: [],
                currentProject: null,
                conversationHistory: [],
                backgroundProcesses: new Map(),
                workingDirectory: workingDir
            };
            this.sessions.set(sessionId, session);
            this.ensureDirectoryExists(workingDir);
            console.log(`[Agent Service] Session created and directory ensured: ${workingDir}`);
        }
        return this.sessions.get(sessionId)!;
    }

    // Core tool implementations
    private async createTodo(session: AgentSession, args: any): Promise<string> {
        const { title, description = '', priority = 'medium', due_date } = args;
        
        try {
            const todo = new TodoModel({
                sessionId: session.sessionId,
            title,
            description,
            status: 'pending',
            priority,
                dueDate: due_date ? new Date(due_date) : undefined
            });
            
            await todo.save();
        
        return JSON.stringify({
            success: true,
            message: `Todo '${title}' created successfully`,
                todo_id: todo._id.toString()
            });
        } catch (error: any) {
            console.error(`[Agent Service] Failed to create todo: ${error.message}`);
            return JSON.stringify({
                success: false,
                message: `Failed to create todo: ${error.message}`
            });
        }
    }

    private async updateTodo(session: AgentSession, args: any): Promise<string> {
        const { todo_id, title, description, status, priority, due_date, completion_notes, progress_notes } = args;
        
        try {
            const todo = await TodoModel.findOne({ _id: todo_id, sessionId: session.sessionId });
        if (!todo) {
            return JSON.stringify({
                success: false,
                message: `Todo with ID ${todo_id} not found`
            });
        }
        
        if (title !== undefined) todo.title = title;
        if (description !== undefined) todo.description = description;
        if (status !== undefined) todo.status = status;
        if (priority !== undefined) todo.priority = priority;
            if (due_date !== undefined) todo.dueDate = new Date(due_date);
        if (completion_notes !== undefined) todo.completionNotes = completion_notes;
        if (progress_notes !== undefined) todo.progressNotes = progress_notes;
        
            await todo.save();
        
        return JSON.stringify({
            success: true,
            message: `Todo '${todo.title}' updated successfully`
        });
        } catch (error: any) {
            console.error(`[Agent Service] Failed to update todo: ${error.message}`);
            return JSON.stringify({
                success: false,
                message: `Failed to update todo: ${error.message}`
            });
        }
    }

    public async listTodos(session: AgentSession, args: any): Promise<string> {
        const { status_filter } = args;
        
        try {
            let query: any = { sessionId: session.sessionId };
        if (status_filter) {
                query = { ...query, status: status_filter };
        }
            
            const todos = await TodoModel.find(query).sort({ createdAt: -1 });
        
        return JSON.stringify({
            success: true,
            todos: todos.map(todo => ({
                    id: todo._id.toString(),
                title: todo.title,
                description: todo.description,
                status: todo.status,
                priority: todo.priority,
                due_date: todo.dueDate,
                created_at: todo.createdAt,
                updated_at: todo.updatedAt,
                completion_notes: todo.completionNotes,
                progress_notes: todo.progressNotes
            }))
        });
        } catch (error: any) {
            console.error(`[Agent Service] Failed to list todos: ${error.message}`);
            return JSON.stringify({
                success: false,
                message: `Failed to list todos: ${error.message}`,
                todos: []
            });
        }
    }

    private async deleteTodo(session: AgentSession, args: any): Promise<string> {
        const { todo_id } = args;
        
        try {
            const todo = await TodoModel.findOne({ _id: todo_id, sessionId: session.sessionId });
        if (!todo) {
            return JSON.stringify({
                success: false,
                message: `Todo with ID ${todo_id} not found`
            });
        }
        
            const title = todo.title;
            await TodoModel.deleteOne({ _id: todo_id, sessionId: session.sessionId });
        
        return JSON.stringify({
            success: true,
                message: `Todo '${title}' deleted successfully`
            });
        } catch (error: any) {
            console.error(`[Agent Service] Failed to delete todo: ${error.message}`);
            return JSON.stringify({
                success: false,
                message: `Failed to delete todo: ${error.message}`
            });
        }
    }

    private async createFile(session: AgentSession, args: any): Promise<string> {
        const { file_path, content } = args;
        
        try {
            const fullPath = path.resolve(session.workingDirectory, file_path);
            const dirPath = path.dirname(fullPath);
            
            console.log(`[Agent Service] Creating file: ${file_path}`);
            console.log(`[Agent Service] Full path: ${fullPath}`);
            console.log(`[Agent Service] Working directory: ${session.workingDirectory}`);
            console.log(`[Agent Service] Base working directory: ${this.baseWorkingDirectory}`);
            
            // Ensure directory exists
            await this.ensureDirectoryExists(dirPath);
            
            await fs.writeFile(fullPath, content, 'utf8');
            
            console.log(`[Agent Service] File created successfully: ${fullPath}`);
            
            const lineCount = content.split('\n').length;
            const collapsibleSnippet = this.createCollapsibleSnippet(file_path, content, lineCount);
            
            return JSON.stringify({
                success: true,
                message: `File created successfully: ${file_path}`,
                path: fullPath,
                content: content,
                diff: this.generateDiff(file_path, content, true),
                collapsibleSnippet: collapsibleSnippet,
                lineCount: lineCount
            });
        } catch (error: any) {
            console.error(`[Agent Service] Failed to create file: ${error.message}`);
            return JSON.stringify({
                success: false,
                message: `Failed to create file: ${error.message}`
            });
        }
    }

    private async modifyFile(session: AgentSession, args: any): Promise<string> {
        const { file_path, new_content } = args;
        
        try {
            const fullPath = path.resolve(session.workingDirectory, file_path);
            
            // Read existing content for diff comparison
            let existingContent = '';
            try {
                existingContent = await fs.readFile(fullPath, 'utf8');
            } catch {
                // File doesn't exist, treat as new file
            }
            
            await fs.writeFile(fullPath, new_content, 'utf8');
            
            const lineCount = new_content.split('\n').length;
            const collapsibleSnippet = this.createCollapsibleSnippet(file_path, new_content, lineCount);
            
            return JSON.stringify({
                success: true,
                message: `File modified successfully: ${file_path}`,
                path: fullPath,
                content: new_content,
                diff: this.generateDiff(file_path, new_content, existingContent === ''),
                collapsibleSnippet: collapsibleSnippet,
                lineCount: lineCount
            });
        } catch (error: any) {
            return JSON.stringify({
                success: false,
                message: `Failed to modify file: ${error.message}`
            });
        }
    }

    private async readFile(session: AgentSession, args: any): Promise<string> {
        const { file_path } = args;
        
        try {
            const fullPath = path.resolve(session.workingDirectory, file_path);
            const content = await fs.readFile(fullPath, 'utf8');
            
            return JSON.stringify({
                success: true,
                content: content,
                path: fullPath
            });
        } catch (error: any) {
            return JSON.stringify({
                success: false,
                message: `Failed to read file: ${error.message}`
            });
        }
    }

    private async createDirectory(session: AgentSession, args: any): Promise<string> {
        const { dir_path } = args;
        
        try {
            const fullPath = path.resolve(session.workingDirectory, dir_path);
            await this.ensureDirectoryExists(fullPath);
            
            return JSON.stringify({
                success: true,
                message: `Directory created successfully: ${dir_path}`,
                path: fullPath
            });
        } catch (error: any) {
            return JSON.stringify({
                success: false,
                message: `Failed to create directory: ${error.message}`
            });
        }
    }

    private async runCommand(session: AgentSession, args: any): Promise<string> {
        const { command, cwd, timeout = 60, background = false, process_name } = args;
        
        try {
            const workingDir = cwd ? path.resolve(session.workingDirectory, cwd) : session.workingDirectory;
            
            if (background) {
                const child = spawn('sh', ['-c', command], {
                    cwd: workingDir,
                    detached: true,
                    stdio: 'pipe'
                });
                
                const processName = process_name || `bg_${Date.now()}`;
                session.backgroundProcesses.set(processName, child);
                
                return JSON.stringify({
                    success: true,
                    message: `Command started in background: ${processName}`,
                    process_name: processName,
                    pid: child.pid
                });
            } else {
                const { stdout, stderr } = await execAsync(command, {
                    cwd: workingDir,
                    timeout: timeout * 1000
                });
                
                return JSON.stringify({
                    success: true,
                    stdout: stdout,
                    stderr: stderr,
                    command: command,
                    cwd: workingDir
                });
            }
        } catch (error: any) {
            return JSON.stringify({
                success: false,
                message: `Command failed: ${error.message}`,
                stdout: error.stdout || '',
                stderr: error.stderr || '',
                command: command
            });
        }
    }

    private async webSearch(args: any): Promise<string> {
        const { query, max_results = 5 } = args;
        
        try {
            const searchResult = await performWebSearch(query, query);
            
            if (typeof searchResult === 'string') {
                return JSON.stringify({
                    success: false,
                    message: searchResult
                });
            }
            
            const { firstPageContent, allResults } = searchResult;
            const limitedResults = allResults.slice(0, max_results);
            
            return JSON.stringify({
                success: true,
                query: query,
                results: limitedResults,
                first_page_content: firstPageContent?.substring(0, 2000) || null,
                total_results: limitedResults.length
            });
        } catch (error: any) {
            return JSON.stringify({
                success: false,
                message: `Web search failed: ${error.message}`
            });
        }
    }

    // GitHub and Git tools
    private async createGithubRepo(session: AgentSession, args: any): Promise<string> {
        const { repo_name, description = "", private: isPrivate = false, github_token } = args;
        
        try {
            const token = github_token || process.env.GITHUB_TOKEN;
            if (!token) {
                return JSON.stringify({
                    success: false,
                    message: "GitHub token not provided. Set GITHUB_TOKEN environment variable or pass github_token parameter",
                    repo_name
                });
            }

            const response = await fetch("https://api.github.com/user/repos", {
                method: "POST",
                headers: {
                    "Authorization": `token ${token}`,
                    "Accept": "application/vnd.github.v3+json",
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    name: repo_name,
                    description,
                    private: isPrivate,
                    auto_init: true,
                    gitignore_template: "Node"
                })
            });

            if (response.status === 201) {
                const repoData = await response.json();
                return JSON.stringify({
                    success: true,
                    message: `GitHub repository '${repo_name}' created successfully`,
                    repo_name,
                    repo_url: repoData.html_url,
                    clone_url: repoData.clone_url,
                    ssh_url: repoData.ssh_url,
                    private: isPrivate
                });
            } else {
                const errorText = await response.text();
                return JSON.stringify({
                    success: false,
                    message: `Failed to create GitHub repository: ${response.status} - ${errorText}`,
                    repo_name,
                    status_code: response.status
                });
            }
        } catch (error: any) {
            console.error(`[Agent Service] Failed to create GitHub repo: ${error.message}`);
            return JSON.stringify({
                success: false,
                message: `Error creating GitHub repository: ${error.message}`,
                repo_name
            });
        }
    }

    private async initGitRepo(session: AgentSession, args: any): Promise<string> {
        const { project_path = ".", github_url } = args;
        
        try {
            const fullPath = path.resolve(session.workingDirectory, project_path);
            
            // Initialize git repository
            await execAsync("git init", { cwd: fullPath });
            
            let result = {
                success: true,
                message: `Git repository initialized successfully in ${fullPath}`,
                project_path: fullPath,
                github_url
            };

            // Add remote if GitHub URL provided
            if (github_url) {
                try {
                    await execAsync(`git remote add origin ${github_url}`, { cwd: fullPath });
                } catch (remoteError: any) {
                    return JSON.stringify({
                        success: false,
                        message: `Failed to add GitHub remote: ${remoteError.message}`,
                        project_path: fullPath,
                        github_url
                    });
                }
            }

            return JSON.stringify(result);
        } catch (error: any) {
            console.error(`[Agent Service] Failed to initialize git repo: ${error.message}`);
            return JSON.stringify({
                success: false,
                message: `Error initializing git repository: ${error.message}`,
                project_path
            });
        }
    }

    private async gitCommitAndPush(session: AgentSession, args: any): Promise<string> {
        const { commit_message, project_path = ".", push = true } = args;
        
        try {
            const fullPath = path.resolve(session.workingDirectory, project_path);
            
            // Add all files
            await execAsync("git add .", { cwd: fullPath });
            
            // Commit changes
            await execAsync(`git commit -m "${commit_message}"`, { cwd: fullPath });
            
            let result = {
                success: true,
                message: "Changes committed successfully",
                project_path: fullPath,
                commit_message,
                pushed: false
            };

            // Push to GitHub if requested
            if (push) {
                try {
                    await execAsync("git push -u origin main", { cwd: fullPath });
                    result.pushed = true;
                    result.message = "Changes committed and pushed successfully";
                } catch (pushError: any) {
                    // Try 'master' branch if 'main' fails
                    try {
                        await execAsync("git push -u origin master", { cwd: fullPath });
                        result.pushed = true;
                        result.message = "Changes committed and pushed successfully";
                    } catch (masterError: any) {
                        return JSON.stringify({
                            success: false,
                            message: `Failed to push to GitHub: ${masterError.message}`,
                            project_path: fullPath,
                            commit_message
                        });
                    }
                }
            }

            return JSON.stringify(result);
        } catch (error: any) {
            console.error(`[Agent Service] Failed to commit and push: ${error.message}`);
            return JSON.stringify({
                success: false,
                message: `Error committing and pushing changes: ${error.message}`,
                project_path
            });
        }
    }

    private async checkGithubStatus(session: AgentSession, args: any): Promise<string> {
        const { project_path = "." } = args;
        
        try {
            const fullPath = path.resolve(session.workingDirectory, project_path);
            
            // Check if git repository exists
            const gitPath = path.join(fullPath, ".git");
            if (!(await fs.stat(gitPath).catch(() => false))) {
                return JSON.stringify({
                    success: false,
                    message: "No git repository found in the project directory",
                    project_path: fullPath
                });
            }

            // Get git status
            const statusResult = await execAsync("git status --porcelain", { cwd: fullPath });
            
            // Get remote URL
            const remoteResult = await execAsync("git remote get-url origin", { cwd: fullPath }).catch(() => ({ stdout: null }));
            
            // Get last commit info
            const commitResult = await execAsync("git log -1 --oneline", { cwd: fullPath }).catch(() => ({ stdout: "No commits yet" }));
            
            // Get branch info
            const branchResult = await execAsync("git branch --show-current", { cwd: fullPath }).catch(() => ({ stdout: "unknown" }));

            return JSON.stringify({
                success: true,
                project_path: fullPath,
                has_git_repo: true,
                remote_url: remoteResult.stdout?.trim() || null,
                current_branch: branchResult.stdout?.trim() || "unknown",
                last_commit: commitResult.stdout?.trim() || "No commits yet",
                has_uncommitted_changes: !!statusResult.stdout.trim(),
                uncommitted_files: statusResult.stdout.trim().split('\n').filter(Boolean)
            });
        } catch (error: any) {
            console.error(`[Agent Service] Failed to check GitHub status: ${error.message}`);
            return JSON.stringify({
                success: false,
                message: `Error checking GitHub status: ${error.message}`,
                project_path
            });
        }
    }

    // Jira tools
    private async createJiraEpic(session: AgentSession, args: any): Promise<string> {
        const { epic_id, title, description = "" } = args;
        
        try {
            const epicsDir = path.join(session.workingDirectory, "jira_epics");
            await this.ensureDirectoryExists(epicsDir);
            
            const epicFilename = path.join(epicsDir, `${epic_id}.md`);
            const createdAt = new Date().toISOString().replace('T', ' ').substring(0, 19);
            
            const epicContent = `# Epic: ${epic_id} - ${title}

**Status:** 🎯 Planning  
**Created:** ${createdAt}  
**Updated:** ${createdAt}  
**Epic ID:** ${epic_id}

## Description
${description}

## Epic Goals
- [ ] Complete project planning
- [ ] Implement core functionality
- [ ] Test and validate
- [ ] Deploy and document

## Related Tickets
*No tickets created yet*

## Epic Progress
- ${createdAt}: Epic created and planning started

---
*This epic was automatically generated by the AI Agent*
`;
            
            await fs.writeFile(epicFilename, epicContent, 'utf8');
            
            return JSON.stringify({
                success: true,
                message: `Jira epic ${epic_id} created successfully`,
                epic_id,
                filename: epicFilename,
                status: "planning",
                title,
                description
            });
        } catch (error: any) {
            console.error(`[Agent Service] Failed to create Jira epic: ${error.message}`);
            return JSON.stringify({
                success: false,
                message: `Error creating Jira epic: ${error.message}`,
                epic_id
            });
        }
    }

    private async createJiraTicket(session: AgentSession, args: any): Promise<string> {
        const { ticket_id, title, description = "", priority = "medium", assignee = "agent", epic } = args;
        
        try {
            const ticketsDir = path.join(session.workingDirectory, "jira_tickets");
            await this.ensureDirectoryExists(ticketsDir);
            
            const ticketFilename = path.join(ticketsDir, `${ticket_id}.md`);
            const createdAt = new Date().toISOString().replace('T', ' ').substring(0, 19);
            
            const ticketContent = `# ${ticket_id}: ${title}

**Status:** 🔄 In Progress  
**Priority:** ${priority.toUpperCase()}  
**Assignee:** ${assignee}  
**Created:** ${createdAt}  
**Updated:** ${createdAt}  
**Epic:** ${epic || "Main Implementation"}

## Description
${description}

## Acceptance Criteria
- [ ] Task completed successfully
- [ ] All tests pass
- [ ] No errors in implementation

## Implementation Notes
- Implementation started at: ${createdAt}
- Dependencies: None

## Progress Log
- ${createdAt}: Ticket created and assigned to ${assignee}

---
*This ticket was automatically generated by the AI Agent*
`;
            
            await fs.writeFile(ticketFilename, ticketContent, 'utf8');
            
            return JSON.stringify({
                success: true,
                message: `Jira ticket ${ticket_id} created successfully`,
                ticket_id,
                filename: ticketFilename,
                status: "in_progress",
                priority,
                assignee,
                epic
            });
        } catch (error: any) {
            console.error(`[Agent Service] Failed to create Jira ticket: ${error.message}`);
            return JSON.stringify({
                success: false,
                message: `Error creating Jira ticket: ${error.message}`,
                ticket_id
            });
        }
    }

    private async updateJiraTicket(session: AgentSession, args: any): Promise<string> {
        const { ticket_id, status, progress_notes, completion_notes } = args;
        
        try {
            const ticketFilename = path.join(session.workingDirectory, "jira_tickets", `${ticket_id}.md`);
            
            if (!(await fs.stat(ticketFilename).catch(() => false))) {
                return JSON.stringify({
                    success: false,
                    message: `Jira ticket ${ticket_id} not found`,
                    ticket_id
                });
            }
            
            let content = await fs.readFile(ticketFilename, 'utf8');
            const updatedAt = new Date().toISOString().replace('T', ' ').substring(0, 19);
            
            // Update status if provided
            if (status) {
                const statusEmoji = {
                    "in_progress": "🔄",
                    "completed": "✅",
                    "blocked": "🚫",
                    "testing": "🧪",
                    "failed": "❌"
                }[status] || "🔄";
                
                content = content.replace(
                    /\*\*Status:\*\* .*/,
                    `**Status:** ${statusEmoji} ${status.replace("_", " ").replace(/\b\w/g, l => l.toUpperCase())}`
                );
            }
            
            // Update the "Updated" timestamp
            content = content.replace(/\*\*Updated:\*\* .*/, `**Updated:** ${updatedAt}`);
            
            // Add progress notes if provided
            if (progress_notes) {
                if (content.includes("## Progress Log")) {
                    const newEntry = `- ${updatedAt}: ${progress_notes}`;
                    content = content.replace("## Progress Log", `## Progress Log\n${newEntry}`);
                } else {
                    content = content.replace("## Implementation Notes", `## Implementation Notes\n\n## Progress Log\n- ${updatedAt}: ${progress_notes}`);
                }
            }
            
            // Add completion notes if provided
            if (completion_notes) {
                if (content.includes("## Progress Log")) {
                    const completionEntry = `- ${updatedAt}: ✅ COMPLETED - ${completion_notes}`;
                    content = content.replace("## Progress Log", `## Progress Log\n${completionEntry}`);
                }
            }
            
            // Update acceptance criteria if completed
            if (status === "completed") {
                content = content.replace("- [ ] Task completed successfully", "- [x] Task completed successfully");
                content = content.replace("- [ ] All tests pass", "- [x] All tests pass");
                content = content.replace("- [ ] No errors in implementation", "- [x] No errors in implementation");
            }
            
            await fs.writeFile(ticketFilename, content, 'utf8');
            
            return JSON.stringify({
                success: true,
                message: `Jira ticket ${ticket_id} updated successfully`,
                ticket_id,
                status,
                updated_at: updatedAt,
                progress_notes,
                completion_notes
            });
        } catch (error: any) {
            console.error(`[Agent Service] Failed to update Jira ticket: ${error.message}`);
            return JSON.stringify({
                success: false,
                message: `Error updating Jira ticket: ${error.message}`,
                ticket_id
            });
        }
    }

    private async listJiraTickets(session: AgentSession, args: any): Promise<string> {
        try {
            const ticketsDir = path.join(session.workingDirectory, "jira_tickets");
            
            if (!(await fs.stat(ticketsDir).catch(() => false))) {
                return JSON.stringify({
                    success: true,
                    tickets: [],
                    message: "No Jira tickets found"
                });
            }
            
            const files = await fs.readdir(ticketsDir);
            const tickets = [];
            
            for (const filename of files) {
                if (filename.endsWith('.md')) {
                    const ticketId = filename.replace('.md', '');
                    const ticketPath = path.join(ticketsDir, filename);
                    
                    try {
                        const content = await fs.readFile(ticketPath, 'utf8');
                        
                        // Extract status from content
                        const statusMatch = content.match(/\*\*Status:\*\* (.*)/);
                        const status = statusMatch ? statusMatch[1] : "Unknown";
                        
                        // Extract title from first line
                        const titleMatch = content.match(/# .*: (.+)/);
                        const title = titleMatch ? titleMatch[1] : "Unknown Title";
                        
                        tickets.push({
                            ticket_id: ticketId,
                            title,
                            status,
                            filename: ticketPath
                        });
                    } catch (error) {
                        console.error(`[Agent Service] Error reading ticket ${filename}: ${error}`);
                    }
                }
            }
            
            // Sort tickets by ID
            tickets.sort((a, b) => a.ticket_id.localeCompare(b.ticket_id));
            
            return JSON.stringify({
                success: true,
                tickets,
                total_tickets: tickets.length
            });
        } catch (error: any) {
            console.error(`[Agent Service] Failed to list Jira tickets: ${error.message}`);
            return JSON.stringify({
                success: false,
                message: `Error listing Jira tickets: ${error.message}`,
                tickets: []
            });
        }
    }

    // Project management
    private async addProject(session: AgentSession, args: any): Promise<string> {
        const { project_name, project_type = 'web', description = '' } = args;
        
        const project: Project = {
            name: project_name,
            type: project_type,
            description,
            createdAt: new Date()
        };
        
        session.projects.push(project);
        
        return JSON.stringify({
            success: true,
            message: `Project '${project_name}' added successfully`,
            project: project
        });
    }

    private async setCurrentProject(session: AgentSession, args: any): Promise<string> {
        const { project_name } = args;
        
        const project = session.projects.find(p => p.name === project_name);
        if (!project) {
            return JSON.stringify({
                success: false,
                message: `Project '${project_name}' not found`
            });
        }
        
        session.currentProject = project_name;
        
        return JSON.stringify({
            success: true,
            message: `Current project set to '${project_name}'`
        });
    }

    private async listProjects(session: AgentSession, args: any): Promise<string> {
        return JSON.stringify({
            success: true,
            projects: session.projects,
            current_project: session.currentProject
        });
    }

    // Function mapping
    private getFunctionMap() {
        return {
            create_todo: this.createTodo.bind(this),
            update_todo: this.updateTodo.bind(this),
            list_todos: this.listTodos.bind(this),
            delete_todo: this.deleteTodo.bind(this),
            create_file: this.createFile.bind(this),
            modify_file: this.modifyFile.bind(this),
            read_file: this.readFile.bind(this),
            create_directory: this.createDirectory.bind(this),
            run_command: this.runCommand.bind(this),
            web_search: this.webSearch.bind(this),
            add_project: this.addProject.bind(this),
            set_current_project: this.setCurrentProject.bind(this),
            list_projects: this.listProjects.bind(this),
            write_multiple_files: this.writeMultipleFiles.bind(this),
            // GitHub and Git tools
            create_github_repo: this.createGithubRepo.bind(this),
            init_git_repo: this.initGitRepo.bind(this),
            git_commit_and_push: this.gitCommitAndPush.bind(this),
            check_github_status: this.checkGithubStatus.bind(this),
            // Jira tools
            create_jira_epic: this.createJiraEpic.bind(this),
            create_jira_ticket: this.createJiraTicket.bind(this),
            update_jira_ticket: this.updateJiraTicket.bind(this),
            list_jira_tickets: this.listJiraTickets.bind(this)
        };
    }

    // Tool definitions for OpenAI API
    private getTools(): OpenAI.Chat.Completions.ChatCompletionTool[] {
        return [
            {
                type: "function",
                function: {
                    name: "create_todo",
                    description: "Create a new todo item for task management. This helps break down complex goals into manageable tasks.",
                    parameters: {
                        type: "object",
                        properties: {
                            title: {
                                type: "string",
                                description: "The title/summary of the todo item"
                            },
                            description: {
                                type: "string",
                                description: "Detailed description of the todo item (optional)"
                            },
                            priority: {
                                type: "string",
                                description: "Priority level: low, medium, high, urgent",
                                enum: ["low", "medium", "high", "urgent"]
                            },
                            due_date: {
                                type: "string",
                                description: "Due date in ISO format (optional): YYYY-MM-DD"
                            }
                        },
                        required: ["title"]
                    }
                }
            },
            {
                type: "function",
                function: {
                    name: "update_todo",
                    description: "Update an existing todo item (title, description, status, priority, due_date)",
                    parameters: {
                        type: "object",
                        properties: {
                            todo_id: {
                                type: "string",
                                description: "The ID of the todo item to update"
                            },
                            title: {
                                type: "string",
                                description: "New title for the todo item (optional)"
                            },
                            description: {
                                type: "string",
                                description: "New description for the todo item (optional)"
                            },
                            status: {
                                type: "string",
                                description: "New status: pending, in_progress, completed, cancelled",
                                enum: ["pending", "in_progress", "completed", "cancelled"]
                            },
                            priority: {
                                type: "string",
                                description: "New priority: low, medium, high, urgent",
                                enum: ["low", "medium", "high", "urgent"]
                            },
                            due_date: {
                                type: "string",
                                description: "New due date in ISO format (optional): YYYY-MM-DD"
                            },
                            completion_notes: {
                                type: "string",
                                description: "Notes to add when marking a todo as completed (optional)"
                            },
                            progress_notes: {
                                type: "string",
                                description: "Notes to add when updating progress on a todo (optional)"
                            }
                        },
                        required: ["todo_id"]
                    }
                }
            },
            {
                type: "function",
                function: {
                    name: "list_todos",
                    description: "List all todo items or filter by status to see current tasks",
                    parameters: {
                        type: "object",
                        properties: {
                            status_filter: {
                                type: "string",
                                description: "Filter todos by status: pending, in_progress, completed, cancelled (optional)",
                                enum: ["pending", "in_progress", "completed", "cancelled"]
                            }
                        },
                        required: []
                    }
                }
            },
            {
                type: "function",
                function: {
                    name: "delete_todo",
                    description: "Delete a todo item by its ID",
                    parameters: {
                        type: "object",
                        properties: {
                            todo_id: {
                                type: "string",
                                description: "The ID of the todo item to delete"
                            }
                        },
                        required: ["todo_id"]
                    }
                }
            },
            {
                type: "function",
                function: {
                    name: "create_file",
                    description: "Create a file with specified content. The response will show the file name with line count and the full code content. Use this to implement code files, configuration files, etc.",
                    parameters: {
                        type: "object",
                        properties: {
                            file_path: {
                                type: "string",
                                description: "The path where to create the file (can include directories)"
                            },
                            content: {
                                type: "string",
                                description: "The content to write to the file"
                            }
                        },
                        required: ["file_path", "content"]
                    }
                }
            },
            {
                type: "function",
                function: {
                    name: "modify_file",
                    description: "Modify an existing file with new content. The response will show the file name with line count and the full code content. Use this to update existing code files.",
                    parameters: {
                        type: "object",
                        properties: {
                            file_path: {
                                type: "string",
                                description: "The path of the file to modify"
                            },
                            new_content: {
                                type: "string",
                                description: "The new content to write to the file"
                            }
                        },
                        required: ["file_path", "new_content"]
                    }
                }
            },
            {
                type: "function",
                function: {
                    name: "read_file",
                    description: "Read the contents of an existing file",
                    parameters: {
                        type: "object",
                        properties: {
                            file_path: {
                                type: "string",
                                description: "The path of the file to read"
                            }
                        },
                        required: ["file_path"]
                    }
                }
            },
            {
                type: "function",
                function: {
                    name: "create_directory",
                    description: "Create a directory structure",
                    parameters: {
                        type: "object",
                        properties: {
                            dir_path: {
                                type: "string",
                                description: "The directory path to create"
                            }
                        },
                        required: ["dir_path"]
                    }
                }
            },
            {
                type: "function",
                function: {
                    name: "run_command",
                    description: "Execute shell commands and return full output. Agent decides next action based on the output.",
                    parameters: {
                        type: "object",
                        properties: {
                            command: {
                                type: "string",
                                description: "The shell command to execute"
                            },
                            cwd: {
                                type: "string",
                                description: "Working directory for the command (optional)"
                            },
                            timeout: {
                                type: "integer",
                                description: "Timeout in seconds (optional, default 60)"
                            },
                            background: {
                                type: "boolean",
                                description: "Run the command in the background (optional, default False)"
                            },
                            process_name: {
                                type: "string",
                                description: "Name to register the background process (optional)"
                            }
                        },
                        required: ["command"]
                    }
                }
            },
            {
                type: "function",
                function: {
                    name: "web_search",
                    description: "Perform a web search to get current information on any topic.",
                    parameters: {
                        type: "object",
                        properties: {
                            query: {
                                type: "string",
                                description: "The search query to look up"
                            },
                            max_results: {
                                type: "integer",
                                description: "Maximum number of results to return (optional, default 5)"
                            }
                        },
                        required: ["query"]
                    }
                }
            },
            {
                type: "function",
                function: {
                    name: "add_project",
                    description: "Add a new project to the current session for better organization",
                    parameters: {
                        type: "object",
                        properties: {
                            project_name: {
                                type: "string",
                                description: "Name of the project to add"
                            },
                            project_type: {
                                type: "string",
                                description: "Type of project (web, mobile, api, etc.)"
                            },
                            description: {
                                type: "string",
                                description: "Description of the project"
                            }
                        },
                        required: ["project_name"]
                    }
                }
            },
            {
                type: "function",
                function: {
                    name: "set_current_project",
                    description: "Set the current active project in the session",
                    parameters: {
                        type: "object",
                        properties: {
                            project_name: {
                                type: "string",
                                description: "Name of the project to set as current"
                            }
                        },
                        required: ["project_name"]
                    }
                }
            },
            {
                type: "function",
                function: {
                    name: "list_projects",
                    description: "List all projects in the current session",
                    parameters: {
                        type: "object",
                        properties: {}
                    }
                }
            },
            {
                type: "function",
                function: {
                    name: "write_multiple_files",
                    description: "Create multiple files at once. The response will show file names with line counts and full code content for each file. Use this to implement code files, configuration files, etc.",
                    parameters: {
                        type: "object",
                        properties: {
                            files: {
                                type: "array",
                                description: "Array of file objects",
                                items: {
                                    type: "object",
                                    properties: {
                                        file_path: {
                                            type: "string",
                                            description: "The path where to create the file (can include directories)"
                                        },
                                        content: {
                                            type: "string",
                                            description: "The content to write to the file"
                                        }
                                    },
                                    required: ["file_path", "content"]
                                }
                            }
                        },
                        required: ["files"]
                    }
                }
            },
            // GitHub and Git tools
            {
                type: "function",
                function: {
                    name: "create_github_repo",
                    description: "Create a new GitHub repository for the project",
                    parameters: {
                        type: "object",
                        properties: {
                            repo_name: {
                                type: "string",
                                description: "Name of the repository to create"
                            },
                            description: {
                                type: "string",
                                description: "Description of the repository (optional)"
                            },
                            private: {
                                type: "boolean",
                                description: "Whether the repository should be private (default: false)"
                            },
                            github_token: {
                                type: "string",
                                description: "GitHub API token (optional, will use GITHUB_TOKEN env var if not provided)"
                            }
                        },
                        required: ["repo_name"]
                    }
                }
            },
            {
                type: "function",
                function: {
                    name: "init_git_repo",
                    description: "Initialize git repository and optionally connect to GitHub",
                    parameters: {
                        type: "object",
                        properties: {
                            project_path: {
                                type: "string",
                                description: "Path to the project directory (default: current directory)"
                            },
                            github_url: {
                                type: "string",
                                description: "GitHub repository URL to add as remote origin (optional)"
                            }
                        },
                        required: []
                    }
                }
            },
            {
                type: "function",
                function: {
                    name: "git_commit_and_push",
                    description: "Commit changes and optionally push to GitHub",
                    parameters: {
                        type: "object",
                        properties: {
                            commit_message: {
                                type: "string",
                                description: "Commit message for the changes"
                            },
                            project_path: {
                                type: "string",
                                description: "Path to the project directory (default: current directory)"
                            },
                            push: {
                                type: "boolean",
                                description: "Whether to push to GitHub after commit (default: true)"
                            }
                        },
                        required: ["commit_message"]
                    }
                }
            },
            {
                type: "function",
                function: {
                    name: "check_github_status",
                    description: "Check the status of the GitHub repository and git state",
                    parameters: {
                        type: "object",
                        properties: {
                            project_path: {
                                type: "string",
                                description: "Path to the project directory (default: current directory)"
                            }
                        },
                        required: []
                    }
                }
            },
            // Jira tools
            {
                type: "function",
                function: {
                    name: "create_jira_epic",
                    description: "Create a markdown-based Jira epic for project planning",
                    parameters: {
                        type: "object",
                        properties: {
                            epic_id: {
                                type: "string",
                                description: "Unique identifier for the epic (e.g., 'EPIC-001')"
                            },
                            title: {
                                type: "string",
                                description: "Title of the epic"
                            },
                            description: {
                                type: "string",
                                description: "Detailed description of the project (optional)"
                            }
                        },
                        required: ["epic_id", "title"]
                    }
                }
            },
            {
                type: "function",
                function: {
                    name: "create_jira_ticket",
                    description: "Create a markdown-based Jira ticket for implementation steps",
                    parameters: {
                        type: "object",
                        properties: {
                            ticket_id: {
                                type: "string",
                                description: "Unique identifier for the ticket (e.g., 'TASK-001')"
                            },
                            title: {
                                type: "string",
                                description: "Title of the ticket"
                            },
                            description: {
                                type: "string",
                                description: "Detailed description of the task (optional)"
                            },
                            priority: {
                                type: "string",
                                description: "Priority level: low, medium, high, urgent",
                                enum: ["low", "medium", "high", "urgent"]
                            },
                            assignee: {
                                type: "string",
                                description: "Person assigned to the ticket (default: 'agent')"
                            },
                            epic: {
                                type: "string",
                                description: "Epic this ticket belongs to (optional)"
                            }
                        },
                        required: ["ticket_id", "title"]
                    }
                }
            },
            {
                type: "function",
                function: {
                    name: "update_jira_ticket",
                    description: "Update a markdown-based Jira ticket status and add progress notes",
                    parameters: {
                        type: "object",
                        properties: {
                            ticket_id: {
                                type: "string",
                                description: "ID of the ticket to update"
                            },
                            status: {
                                type: "string",
                                description: "New status: in_progress, completed, blocked, testing, failed",
                                enum: ["in_progress", "completed", "blocked", "testing", "failed"]
                            },
                            progress_notes: {
                                type: "string",
                                description: "Notes to add about progress made (optional)"
                            },
                            completion_notes: {
                                type: "string",
                                description: "Notes to add when completing the ticket (optional)"
                            }
                        },
                        required: ["ticket_id"]
                    }
                }
            },
            {
                type: "function",
                function: {
                    name: "list_jira_tickets",
                    description: "List all markdown-based Jira tickets with their current status",
                    parameters: {
                        type: "object",
                        properties: {}
                    }
                }
            }
        ];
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
                
                // Send request to DeepSeek with streaming enabled
                const response = await this.openai.chat.completions.create({
                    model: 'deepseek-reasoner',
                    messages: session.conversationHistory,
                    tools: tools,
                    stream: true
                });
                
                let accumulatedContent = '';
                let accumulatedReasoning = '';
                let responseMessage: any = {};
                
                // Process the streaming response
                for await (const chunk of response) {
                    const delta = chunk.choices[0]?.delta;
                    if (!delta) continue;
                    
                    // Handle reasoning content streaming
                    if ((delta as any).reasoning_content) {
                        const reasoningContent = (delta as any).reasoning_content;
                        accumulatedReasoning += reasoningContent;
                        yield JSON.stringify({
                            reasoning: {
                                content: reasoningContent,
                                status: 'streaming'
                            }
                        });
                    }
                    
                    // Handle regular content streaming
                    if (delta.content) {
                        accumulatedContent += delta.content;
                        yield JSON.stringify({
                            content: delta.content
                        });
                    }
                    
                    // Handle tool calls with proper merging for streaming
                    if (delta.tool_calls) {
                        if (!responseMessage.tool_calls) {
                            responseMessage.tool_calls = [];
                        }
                        
                        // Merge tool calls properly for streaming
                        for (const deltaToolCall of delta.tool_calls) {
                            const existingIndex = responseMessage.tool_calls.findIndex(tc => tc.id === deltaToolCall.id);
                            
                            if (existingIndex >= 0) {
                                // Update existing tool call
                                const existing = responseMessage.tool_calls[existingIndex];
                                if (deltaToolCall.function?.name) {
                                    existing.function = existing.function || {};
                                    existing.function.name = deltaToolCall.function.name;
                                }
                                if (deltaToolCall.function?.arguments) {
                                    existing.function = existing.function || {};
                                    // Ensure we don't duplicate arguments
                                    if (!existing.function.arguments.includes(deltaToolCall.function.arguments)) {
                                        existing.function.arguments = (existing.function.arguments || '') + deltaToolCall.function.arguments;
                                    }
                                }
                            } else {
                                // Add new tool call
                                responseMessage.tool_calls.push({
                                    id: deltaToolCall.id,
                                    type: 'function',
                                    function: {
                                        name: deltaToolCall.function?.name || '',
                                        arguments: deltaToolCall.function?.arguments || ''
                                    }
                                });
                            }
                        }
                    }
                }
                
                // Set the final response message
                responseMessage.content = accumulatedContent;
                if (accumulatedReasoning) {
                    responseMessage.reasoning_content = accumulatedReasoning;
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
                        // Ensure we have a valid tool call with required fields
                        if (!toolCall.id || !toolCall.function?.name) {
                            console.warn(`[Agent Service] Skipping invalid tool call:`, toolCall);
                            continue;
                        }
                        
                        const functionName = toolCall.function.name;
                        
                        // Use the helper function to safely parse arguments
                        const functionArgs = this.parseToolCallArguments(toolCall.function.arguments, functionName);
                        
                        // If we had to use fallback parsing, notify the user
                        if (functionArgs.error) {
                            yield JSON.stringify({
                                type: 'new_message',
                                role: 'assistant',
                                content: `⚠️ Warning: Had trouble parsing function arguments for ${functionName}, using fallback parsing.`
                            });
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
                                // Validate JSON by parsing it
                                const parsed = JSON.parse(functionResult);
                                // Re-serialize to ensure it's clean
                                const cleanResult = JSON.stringify(parsed);
                                session.conversationHistory.push({
                                    role: 'tool',
                                    tool_call_id: toolCall.id,
                                    content: cleanResult
                                });
                            } else {
                                // Empty result
                                session.conversationHistory.push({
                                    role: 'tool',
                                    tool_call_id: toolCall.id,
                                    content: JSON.stringify({ success: false, message: 'Empty function result' })
                                });
                            }
                        } catch (e) {
                            console.error(`[Agent Service] Function result JSON validation failed for ${functionName}:`, e);
                            // If the result is not valid JSON, wrap it in a JSON structure
                            const wrappedResult = JSON.stringify({
                                success: false,
                                message: 'Function returned invalid JSON',
                                raw_result: functionResult ? functionResult.substring(0, 1000) : '', // Truncate if too long
                                error: e.message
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
                    // No more function calls, add the final response to conversation history
                    session.conversationHistory.push({
                        role: 'assistant',
                        content: responseMessage.content
                    });
                    
                    // Send reasoning completion signal if we had any reasoning content
                    if (session.conversationHistory.some(msg => msg.role === 'assistant' && 'reasoning_content' in msg)) {
                        yield JSON.stringify({
                            reasoning: {
                                content: '',
                                status: 'complete'
                            }
                        });
                    }
                    
                    return;
                }
            }
            
            // If we hit max iterations, just send reasoning completion signal if needed
            if (session.conversationHistory.some(msg => msg.role === 'assistant' && 'reasoning_content' in msg)) {
                yield JSON.stringify({
                    reasoning: {
                        content: '',
                        status: 'complete'
                    }
                });
            }
            
        } catch (error: any) {
            yield JSON.stringify({
                type: 'new_message',
                role: 'assistant',
                content: `❌ Error: ${error.message}`
            });
        }
    }

    public async getSessionInfo(sessionId: string) {
        const session = this.sessions.get(sessionId);
        if (!session) {
            return null;
        }

        try {
            const todoCount = await TodoModel.countDocuments({ sessionId: session.sessionId });

        return {
            sessionId: session.sessionId,
            createdAt: session.createdAt,
            projects: session.projects,
            currentProject: session.currentProject,
                todoCount: todoCount,
                backgroundProcesses: Array.from(session.backgroundProcesses.keys()),
                conversationLength: session.conversationHistory.length,
                workingDirectory: session.workingDirectory
            };
        } catch (error) {
            console.error(`[Agent Service] Failed to get session info: ${error}`);
            return {
                sessionId: session.sessionId,
                createdAt: session.createdAt,
                projects: session.projects,
                currentProject: session.currentProject,
                todoCount: 0,
            backgroundProcesses: Array.from(session.backgroundProcesses.keys()),
            conversationLength: session.conversationHistory.length,
            workingDirectory: session.workingDirectory
        };
        }
    }

    public async listSessions() {
        const sessionInfos = [];
        for (const sessionId of this.sessions.keys()) {
            const info = await this.getSessionInfo(sessionId);
            if (info) {
                sessionInfos.push(info);
            }
        }
        return sessionInfos;
    }

    public deleteSession(sessionId: string): boolean {
        const session = this.sessions.get(sessionId);
        if (!session) {
            return false;
        }

        // Clean up background processes
        for (const process of session.backgroundProcesses.values()) {
            try {
                process.kill();
            } catch (error) {
                console.error('Failed to kill background process:', error);
            }
        }

        this.sessions.delete(sessionId);
        return true;
    }

    private async writeMultipleFiles(session: AgentSession, args: any): Promise<string> {
        const { files } = args;
        
        console.log(`[Agent Service] writeMultipleFiles called with ${files?.length || 0} files`);
        console.log(`[Agent Service] Working directory: ${session.workingDirectory}`);
        console.log(`[Agent Service] Base working directory: ${this.baseWorkingDirectory}`);
        
        if (!Array.isArray(files)) {
            return JSON.stringify({
                success: false,
                message: "Files must be an array"
            });
        }
        
        const results = [];
        
        for (const file of files) {
            if (!file.file_path || !file.content) {
                results.push({
                    file_path: file.file_path || 'unknown',
                    success: false,
                    message: "Each file must have file_path and content"
                });
                continue;
            }
            
            try {
                const fullPath = path.resolve(session.workingDirectory, file.file_path);
                const dirPath = path.dirname(fullPath);
                
                console.log(`[Agent Service] Creating file: ${file.file_path}`);
                console.log(`[Agent Service] Full path: ${fullPath}`);
                
                // Ensure directory exists
                await this.ensureDirectoryExists(dirPath);
                
                await fs.writeFile(fullPath, file.content, 'utf8');
                
                console.log(`[Agent Service] File created successfully: ${fullPath}`);
                
                const lineCount = file.content.split('\n').length;
                const collapsibleSnippet = this.createCollapsibleSnippet(file.file_path, file.content, lineCount);
                
                results.push({
                    file_path: file.file_path,
                    success: true,
                    message: `File created successfully: ${file.file_path}`,
                    content: file.content,
                    diff: this.generateDiff(file.file_path, file.content, true),
                    collapsibleSnippet: collapsibleSnippet,
                    lineCount: lineCount
                });
            } catch (error: any) {
                console.error(`[Agent Service] Failed to create file: ${error.message}`);
                results.push({
                    file_path: file.file_path,
                    success: false,
                    message: `Failed to create file: ${error.message}`
                });
            }
        }
        
        return JSON.stringify({
            success: true,
            message: `Created ${results.filter(r => r.success).length} out of ${files.length} files`,
            results: results
        });
    }

    private extractFunctionCallsFromText(text: string): { name: string; args: any }[] {
        const functionCalls: { name: string; args: any }[] = [];
        
        // More comprehensive function call patterns
        const functionCallPatterns = [
            /create_todo\s*\(/gi,
            /update_todo\s*\(/gi,
            /list_todos\s*\(/gi,
            /delete_todo\s*\(/gi,
            /create_file\s*\(/gi,
            /modify_file\s*\(/gi,
            /read_file\s*\(/gi,
            /create_directory\s*\(/gi,
            /run_command\s*\(/gi,
            /web_search\s*\(/gi,
            /add_project\s*\(/gi,
            /set_current_project\s*\(/gi,
            /list_projects\s*\(/gi,
            /write_multiple_files\s*\(/gi
        ];

        // Find all function calls in the text
        for (const pattern of functionCallPatterns) {
            const matches = text.matchAll(pattern);
            for (const match of matches) {
                const functionName = match[0].replace(/\s*\(/, '').trim();
                const startIndex = match.index! + match[0].length;
                
                // Find the closing parenthesis
                let parenCount = 1;
                let endIndex = startIndex;
                let inString = false;
                let escapeNext = false;
                
                for (let i = startIndex; i < text.length; i++) {
                    const char = text[i];
                    
                    if (escapeNext) {
                        escapeNext = false;
                        continue;
                    }
                    
                    if (char === '\\') {
                        escapeNext = true;
                        continue;
                    }
                    
                    if (char === '"' || char === "'") {
                        inString = !inString;
                        continue;
                    }
                    
                    if (!inString) {
                        if (char === '(') parenCount++;
                        else if (char === ')') {
                            parenCount--;
                            if (parenCount === 0) {
                                endIndex = i;
                                break;
                            }
                        }
                    }
                }
                
                if (parenCount === 0) {
                    const argsString = text.substring(startIndex, endIndex).trim();
                    try {
                        // Try to parse as JSON first
                        let args;
                        if (argsString.startsWith('{') || argsString.startsWith('[')) {
                            args = JSON.parse(argsString);
                        } else {
                            // Handle simple string arguments
                            args = { title: argsString.replace(/^["']|["']$/g, '') };
                        }
                        functionCalls.push({ name: functionName, args });
                    } catch (e) {
                        console.warn(`[Agent Service] Could not parse arguments for function call: ${functionName} with args: ${argsString}`);
                        // Try to create a simple object with the raw string
                        functionCalls.push({ 
                            name: functionName, 
                            args: { raw_args: argsString } 
                        });
                    }
                }
            }
        }

        return functionCalls;
    }
}

export const agentService = new AgentService(); 