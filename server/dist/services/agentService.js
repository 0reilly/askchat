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
var __await = (this && this.__await) || function (v) { return this instanceof __await ? (this.v = v, this) : new __await(v); }
var __asyncValues = (this && this.__asyncValues) || function (o) {
    if (!Symbol.asyncIterator) throw new TypeError("Symbol.asyncIterator is not defined.");
    var m = o[Symbol.asyncIterator], i;
    return m ? m.call(o) : (o = typeof __values === "function" ? __values(o) : o[Symbol.iterator](), i = {}, verb("next"), verb("throw"), verb("return"), i[Symbol.asyncIterator] = function () { return this; }, i);
    function verb(n) { i[n] = o[n] && function (v) { return new Promise(function (resolve, reject) { v = o[n](v), settle(resolve, reject, v.done, v.value); }); }; }
    function settle(resolve, reject, d, v) { Promise.resolve(v).then(function(v) { resolve({ value: v, done: d }); }, reject); }
};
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
exports.agentService = exports.AgentService = void 0;
const openai_1 = __importDefault(require("openai"));
const promises_1 = __importDefault(require("fs/promises"));
const path_1 = __importDefault(require("path"));
const child_process_1 = require("child_process");
const util_1 = require("util");
const Todo_1 = __importDefault(require("../models/Todo"));
const chat_1 = require("../routes/chat");
const execAsync = (0, util_1.promisify)(child_process_1.exec);
class AgentService {
    constructor() {
        this.sessions = new Map();
        this.openai = new openai_1.default({
            apiKey: process.env.DEEPSEEK_API_KEY,
            baseURL: 'https://api.deepseek.com'
        });
        this.baseWorkingDirectory = process.env.AGENT_WORKING_DIR || path_1.default.resolve(process.cwd(), 'agent-sessions');
        // Ensure base working directory exists
        this.ensureDirectoryExists(this.baseWorkingDirectory);
    }
    ensureDirectoryExists(dirPath) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                yield promises_1.default.access(dirPath);
            }
            catch (_a) {
                yield promises_1.default.mkdir(dirPath, { recursive: true });
            }
        });
    }
    // Helper function to generate diff format
    generateDiff(filePath, content, isNewFile = true) {
        const lines = content.split('\n');
        const lineCount = lines.length;
        if (isNewFile) {
            // For new files, show all lines as additions
            const diffLines = lines.map((line, index) => `+${line}`);
            return `${filePath} +${lineCount}\n${diffLines.join('\n')}`;
        }
        else {
            // For modified files, we'd need to compare with existing content
            // For now, treat as new content
            const diffLines = lines.map((line, index) => `+${line}`);
            return `${filePath} +${lineCount}\n${diffLines.join('\n')}`;
        }
    }
    // Helper function to create collapsible code snippet message
    createCollapsibleSnippet(filePath, content, lineCount) {
        const escapedContent = content.replace(/`/g, '\\`').replace(/\$/g, '\\$');
        return `\`${filePath} +${lineCount}\`\n\n<details>\n<summary>Click to expand code</summary>\n\n\`\`\`\n${escapedContent}\n\`\`\`\n\n</details>`;
    }
    // Helper function to create a simpler file summary format
    createFileSummary(filePath, content, lineCount) {
        return `📄 **${filePath}** (+${lineCount} lines)\n\n\`\`\`\n${content}\n\`\`\``;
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
    // Helper function to safely parse tool call arguments
    parseToolCallArguments(argsString, functionName) {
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
            }
            else {
                return {};
            }
        }
        catch (e) {
            console.error(`[Agent Service] JSON parsing error for function ${functionName}:`, e);
            console.error(`[Agent Service] Raw arguments:`, argsString);
            // Try to extract arguments manually for common patterns
            try {
                // For create_todo, try to extract title
                if (functionName === 'create_todo') {
                    const titleMatch = argsString.match(/"title"\s*:\s*"([^"]+)"/);
                    if (titleMatch) {
                        return { title: titleMatch[1] };
                    }
                    else {
                        // Try to extract any string as title
                        const stringMatch = argsString.match(/"([^"]+)"/);
                        if (stringMatch) {
                            return { title: stringMatch[1] };
                        }
                        else {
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
                    }
                    else {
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
                        }
                        catch (_a) {
                            return { files: [] };
                        }
                    }
                    else {
                        return { files: [] };
                    }
                }
                // Default fallback
                else {
                    return { error: "Could not parse arguments" };
                }
            }
            catch (manualError) {
                console.error(`[Agent Service] Manual extraction also failed:`, manualError);
                return { error: "Failed to parse arguments" };
            }
        }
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
            const workingDir = path_1.default.join(this.baseWorkingDirectory, sessionId);
            console.log(`[Agent Service] Creating new session: ${sessionId}`);
            console.log(`[Agent Service] Working directory: ${workingDir}`);
            console.log(`[Agent Service] Base working directory: ${this.baseWorkingDirectory}`);
            const session = {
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
        return this.sessions.get(sessionId);
    }
    // Core tool implementations
    createTodo(session, args) {
        return __awaiter(this, void 0, void 0, function* () {
            const { title, description = '', priority = 'medium', due_date } = args;
            try {
                const todo = new Todo_1.default({
                    sessionId: session.sessionId,
                    title,
                    description,
                    status: 'pending',
                    priority,
                    dueDate: due_date ? new Date(due_date) : undefined
                });
                yield todo.save();
                return JSON.stringify({
                    success: true,
                    message: `Todo '${title}' created successfully`,
                    todo_id: todo._id.toString()
                });
            }
            catch (error) {
                console.error(`[Agent Service] Failed to create todo: ${error.message}`);
                return JSON.stringify({
                    success: false,
                    message: `Failed to create todo: ${error.message}`
                });
            }
        });
    }
    updateTodo(session, args) {
        return __awaiter(this, void 0, void 0, function* () {
            const { todo_id, title, description, status, priority, due_date, completion_notes, progress_notes } = args;
            try {
                const todo = yield Todo_1.default.findOne({ _id: todo_id, sessionId: session.sessionId });
                if (!todo) {
                    return JSON.stringify({
                        success: false,
                        message: `Todo with ID ${todo_id} not found`
                    });
                }
                if (title !== undefined)
                    todo.title = title;
                if (description !== undefined)
                    todo.description = description;
                if (status !== undefined)
                    todo.status = status;
                if (priority !== undefined)
                    todo.priority = priority;
                if (due_date !== undefined)
                    todo.dueDate = new Date(due_date);
                if (completion_notes !== undefined)
                    todo.completionNotes = completion_notes;
                if (progress_notes !== undefined)
                    todo.progressNotes = progress_notes;
                yield todo.save();
                return JSON.stringify({
                    success: true,
                    message: `Todo '${todo.title}' updated successfully`
                });
            }
            catch (error) {
                console.error(`[Agent Service] Failed to update todo: ${error.message}`);
                return JSON.stringify({
                    success: false,
                    message: `Failed to update todo: ${error.message}`
                });
            }
        });
    }
    listTodos(session, args) {
        return __awaiter(this, void 0, void 0, function* () {
            const { status_filter } = args;
            try {
                let query = { sessionId: session.sessionId };
                if (status_filter) {
                    query = Object.assign(Object.assign({}, query), { status: status_filter });
                }
                const todos = yield Todo_1.default.find(query).sort({ createdAt: -1 });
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
            }
            catch (error) {
                console.error(`[Agent Service] Failed to list todos: ${error.message}`);
                return JSON.stringify({
                    success: false,
                    message: `Failed to list todos: ${error.message}`,
                    todos: []
                });
            }
        });
    }
    deleteTodo(session, args) {
        return __awaiter(this, void 0, void 0, function* () {
            const { todo_id } = args;
            try {
                const todo = yield Todo_1.default.findOne({ _id: todo_id, sessionId: session.sessionId });
                if (!todo) {
                    return JSON.stringify({
                        success: false,
                        message: `Todo with ID ${todo_id} not found`
                    });
                }
                const title = todo.title;
                yield Todo_1.default.deleteOne({ _id: todo_id, sessionId: session.sessionId });
                return JSON.stringify({
                    success: true,
                    message: `Todo '${title}' deleted successfully`
                });
            }
            catch (error) {
                console.error(`[Agent Service] Failed to delete todo: ${error.message}`);
                return JSON.stringify({
                    success: false,
                    message: `Failed to delete todo: ${error.message}`
                });
            }
        });
    }
    createFile(session, args) {
        return __awaiter(this, void 0, void 0, function* () {
            const { file_path, content } = args;
            try {
                const fullPath = path_1.default.resolve(session.workingDirectory, file_path);
                const dirPath = path_1.default.dirname(fullPath);
                console.log(`[Agent Service] Creating file: ${file_path}`);
                console.log(`[Agent Service] Full path: ${fullPath}`);
                console.log(`[Agent Service] Working directory: ${session.workingDirectory}`);
                console.log(`[Agent Service] Base working directory: ${this.baseWorkingDirectory}`);
                // Ensure directory exists
                yield this.ensureDirectoryExists(dirPath);
                yield promises_1.default.writeFile(fullPath, content, 'utf8');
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
            }
            catch (error) {
                console.error(`[Agent Service] Failed to create file: ${error.message}`);
                return JSON.stringify({
                    success: false,
                    message: `Failed to create file: ${error.message}`
                });
            }
        });
    }
    modifyFile(session, args) {
        return __awaiter(this, void 0, void 0, function* () {
            const { file_path, new_content } = args;
            try {
                const fullPath = path_1.default.resolve(session.workingDirectory, file_path);
                // Read existing content for diff comparison
                let existingContent = '';
                try {
                    existingContent = yield promises_1.default.readFile(fullPath, 'utf8');
                }
                catch (_a) {
                    // File doesn't exist, treat as new file
                }
                yield promises_1.default.writeFile(fullPath, new_content, 'utf8');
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
            }
            catch (error) {
                return JSON.stringify({
                    success: false,
                    message: `Failed to modify file: ${error.message}`
                });
            }
        });
    }
    readFile(session, args) {
        return __awaiter(this, void 0, void 0, function* () {
            const { file_path } = args;
            try {
                const fullPath = path_1.default.resolve(session.workingDirectory, file_path);
                const content = yield promises_1.default.readFile(fullPath, 'utf8');
                return JSON.stringify({
                    success: true,
                    content: content,
                    path: fullPath
                });
            }
            catch (error) {
                return JSON.stringify({
                    success: false,
                    message: `Failed to read file: ${error.message}`
                });
            }
        });
    }
    createDirectory(session, args) {
        return __awaiter(this, void 0, void 0, function* () {
            const { dir_path } = args;
            try {
                const fullPath = path_1.default.resolve(session.workingDirectory, dir_path);
                yield this.ensureDirectoryExists(fullPath);
                return JSON.stringify({
                    success: true,
                    message: `Directory created successfully: ${dir_path}`,
                    path: fullPath
                });
            }
            catch (error) {
                return JSON.stringify({
                    success: false,
                    message: `Failed to create directory: ${error.message}`
                });
            }
        });
    }
    runCommand(session, args) {
        return __awaiter(this, void 0, void 0, function* () {
            const { command, cwd, timeout = 60, background = false, process_name } = args;
            try {
                const workingDir = cwd ? path_1.default.resolve(session.workingDirectory, cwd) : session.workingDirectory;
                if (background) {
                    const child = (0, child_process_1.spawn)('sh', ['-c', command], {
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
                }
                else {
                    const { stdout, stderr } = yield execAsync(command, {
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
            }
            catch (error) {
                return JSON.stringify({
                    success: false,
                    message: `Command failed: ${error.message}`,
                    stdout: error.stdout || '',
                    stderr: error.stderr || '',
                    command: command
                });
            }
        });
    }
    webSearch(args) {
        return __awaiter(this, void 0, void 0, function* () {
            const { query, max_results = 5 } = args;
            try {
                const searchResult = yield (0, chat_1.performWebSearch)(query, query);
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
                    first_page_content: (firstPageContent === null || firstPageContent === void 0 ? void 0 : firstPageContent.substring(0, 2000)) || null,
                    total_results: limitedResults.length
                });
            }
            catch (error) {
                return JSON.stringify({
                    success: false,
                    message: `Web search failed: ${error.message}`
                });
            }
        });
    }
    // GitHub and Git tools
    createGithubRepo(session, args) {
        return __awaiter(this, void 0, void 0, function* () {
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
                const response = yield fetch("https://api.github.com/user/repos", {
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
                    const repoData = yield response.json();
                    return JSON.stringify({
                        success: true,
                        message: `GitHub repository '${repo_name}' created successfully`,
                        repo_name,
                        repo_url: repoData.html_url,
                        clone_url: repoData.clone_url,
                        ssh_url: repoData.ssh_url,
                        private: isPrivate
                    });
                }
                else {
                    const errorText = yield response.text();
                    return JSON.stringify({
                        success: false,
                        message: `Failed to create GitHub repository: ${response.status} - ${errorText}`,
                        repo_name,
                        status_code: response.status
                    });
                }
            }
            catch (error) {
                console.error(`[Agent Service] Failed to create GitHub repo: ${error.message}`);
                return JSON.stringify({
                    success: false,
                    message: `Error creating GitHub repository: ${error.message}`,
                    repo_name
                });
            }
        });
    }
    initGitRepo(session, args) {
        return __awaiter(this, void 0, void 0, function* () {
            const { project_path = ".", github_url } = args;
            try {
                const fullPath = path_1.default.resolve(session.workingDirectory, project_path);
                // Initialize git repository
                yield execAsync("git init", { cwd: fullPath });
                let result = {
                    success: true,
                    message: `Git repository initialized successfully in ${fullPath}`,
                    project_path: fullPath,
                    github_url
                };
                // Add remote if GitHub URL provided
                if (github_url) {
                    try {
                        yield execAsync(`git remote add origin ${github_url}`, { cwd: fullPath });
                    }
                    catch (remoteError) {
                        return JSON.stringify({
                            success: false,
                            message: `Failed to add GitHub remote: ${remoteError.message}`,
                            project_path: fullPath,
                            github_url
                        });
                    }
                }
                return JSON.stringify(result);
            }
            catch (error) {
                console.error(`[Agent Service] Failed to initialize git repo: ${error.message}`);
                return JSON.stringify({
                    success: false,
                    message: `Error initializing git repository: ${error.message}`,
                    project_path
                });
            }
        });
    }
    gitCommitAndPush(session, args) {
        return __awaiter(this, void 0, void 0, function* () {
            const { commit_message, project_path = ".", push = true } = args;
            try {
                const fullPath = path_1.default.resolve(session.workingDirectory, project_path);
                // Add all files
                yield execAsync("git add .", { cwd: fullPath });
                // Commit changes
                yield execAsync(`git commit -m "${commit_message}"`, { cwd: fullPath });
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
                        yield execAsync("git push -u origin main", { cwd: fullPath });
                        result.pushed = true;
                        result.message = "Changes committed and pushed successfully";
                    }
                    catch (pushError) {
                        // Try 'master' branch if 'main' fails
                        try {
                            yield execAsync("git push -u origin master", { cwd: fullPath });
                            result.pushed = true;
                            result.message = "Changes committed and pushed successfully";
                        }
                        catch (masterError) {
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
            }
            catch (error) {
                console.error(`[Agent Service] Failed to commit and push: ${error.message}`);
                return JSON.stringify({
                    success: false,
                    message: `Error committing and pushing changes: ${error.message}`,
                    project_path
                });
            }
        });
    }
    checkGithubStatus(session, args) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a, _b, _c;
            const { project_path = "." } = args;
            try {
                const fullPath = path_1.default.resolve(session.workingDirectory, project_path);
                // Check if git repository exists
                const gitPath = path_1.default.join(fullPath, ".git");
                if (!(yield promises_1.default.stat(gitPath).catch(() => false))) {
                    return JSON.stringify({
                        success: false,
                        message: "No git repository found in the project directory",
                        project_path: fullPath
                    });
                }
                // Get git status
                const statusResult = yield execAsync("git status --porcelain", { cwd: fullPath });
                // Get remote URL
                const remoteResult = yield execAsync("git remote get-url origin", { cwd: fullPath }).catch(() => ({ stdout: null }));
                // Get last commit info
                const commitResult = yield execAsync("git log -1 --oneline", { cwd: fullPath }).catch(() => ({ stdout: "No commits yet" }));
                // Get branch info
                const branchResult = yield execAsync("git branch --show-current", { cwd: fullPath }).catch(() => ({ stdout: "unknown" }));
                return JSON.stringify({
                    success: true,
                    project_path: fullPath,
                    has_git_repo: true,
                    remote_url: ((_a = remoteResult.stdout) === null || _a === void 0 ? void 0 : _a.trim()) || null,
                    current_branch: ((_b = branchResult.stdout) === null || _b === void 0 ? void 0 : _b.trim()) || "unknown",
                    last_commit: ((_c = commitResult.stdout) === null || _c === void 0 ? void 0 : _c.trim()) || "No commits yet",
                    has_uncommitted_changes: !!statusResult.stdout.trim(),
                    uncommitted_files: statusResult.stdout.trim().split('\n').filter(Boolean)
                });
            }
            catch (error) {
                console.error(`[Agent Service] Failed to check GitHub status: ${error.message}`);
                return JSON.stringify({
                    success: false,
                    message: `Error checking GitHub status: ${error.message}`,
                    project_path
                });
            }
        });
    }
    // Jira tools
    createJiraEpic(session, args) {
        return __awaiter(this, void 0, void 0, function* () {
            const { epic_id, title, description = "" } = args;
            try {
                const epicsDir = path_1.default.join(session.workingDirectory, "jira_epics");
                yield this.ensureDirectoryExists(epicsDir);
                const epicFilename = path_1.default.join(epicsDir, `${epic_id}.md`);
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
                yield promises_1.default.writeFile(epicFilename, epicContent, 'utf8');
                return JSON.stringify({
                    success: true,
                    message: `Jira epic ${epic_id} created successfully`,
                    epic_id,
                    filename: epicFilename,
                    status: "planning",
                    title,
                    description
                });
            }
            catch (error) {
                console.error(`[Agent Service] Failed to create Jira epic: ${error.message}`);
                return JSON.stringify({
                    success: false,
                    message: `Error creating Jira epic: ${error.message}`,
                    epic_id
                });
            }
        });
    }
    createJiraTicket(session, args) {
        return __awaiter(this, void 0, void 0, function* () {
            const { ticket_id, title, description = "", priority = "medium", assignee = "agent", epic } = args;
            try {
                const ticketsDir = path_1.default.join(session.workingDirectory, "jira_tickets");
                yield this.ensureDirectoryExists(ticketsDir);
                const ticketFilename = path_1.default.join(ticketsDir, `${ticket_id}.md`);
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
                yield promises_1.default.writeFile(ticketFilename, ticketContent, 'utf8');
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
            }
            catch (error) {
                console.error(`[Agent Service] Failed to create Jira ticket: ${error.message}`);
                return JSON.stringify({
                    success: false,
                    message: `Error creating Jira ticket: ${error.message}`,
                    ticket_id
                });
            }
        });
    }
    updateJiraTicket(session, args) {
        return __awaiter(this, void 0, void 0, function* () {
            const { ticket_id, status, progress_notes, completion_notes } = args;
            try {
                const ticketFilename = path_1.default.join(session.workingDirectory, "jira_tickets", `${ticket_id}.md`);
                if (!(yield promises_1.default.stat(ticketFilename).catch(() => false))) {
                    return JSON.stringify({
                        success: false,
                        message: `Jira ticket ${ticket_id} not found`,
                        ticket_id
                    });
                }
                let content = yield promises_1.default.readFile(ticketFilename, 'utf8');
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
                    content = content.replace(/\*\*Status:\*\* .*/, `**Status:** ${statusEmoji} ${status.replace("_", " ").replace(/\b\w/g, l => l.toUpperCase())}`);
                }
                // Update the "Updated" timestamp
                content = content.replace(/\*\*Updated:\*\* .*/, `**Updated:** ${updatedAt}`);
                // Add progress notes if provided
                if (progress_notes) {
                    if (content.includes("## Progress Log")) {
                        const newEntry = `- ${updatedAt}: ${progress_notes}`;
                        content = content.replace("## Progress Log", `## Progress Log\n${newEntry}`);
                    }
                    else {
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
                yield promises_1.default.writeFile(ticketFilename, content, 'utf8');
                return JSON.stringify({
                    success: true,
                    message: `Jira ticket ${ticket_id} updated successfully`,
                    ticket_id,
                    status,
                    updated_at: updatedAt,
                    progress_notes,
                    completion_notes
                });
            }
            catch (error) {
                console.error(`[Agent Service] Failed to update Jira ticket: ${error.message}`);
                return JSON.stringify({
                    success: false,
                    message: `Error updating Jira ticket: ${error.message}`,
                    ticket_id
                });
            }
        });
    }
    listJiraTickets(session, args) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const ticketsDir = path_1.default.join(session.workingDirectory, "jira_tickets");
                if (!(yield promises_1.default.stat(ticketsDir).catch(() => false))) {
                    return JSON.stringify({
                        success: true,
                        tickets: [],
                        message: "No Jira tickets found"
                    });
                }
                const files = yield promises_1.default.readdir(ticketsDir);
                const tickets = [];
                for (const filename of files) {
                    if (filename.endsWith('.md')) {
                        const ticketId = filename.replace('.md', '');
                        const ticketPath = path_1.default.join(ticketsDir, filename);
                        try {
                            const content = yield promises_1.default.readFile(ticketPath, 'utf8');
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
                        }
                        catch (error) {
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
            }
            catch (error) {
                console.error(`[Agent Service] Failed to list Jira tickets: ${error.message}`);
                return JSON.stringify({
                    success: false,
                    message: `Error listing Jira tickets: ${error.message}`,
                    tickets: []
                });
            }
        });
    }
    // Project management
    addProject(session, args) {
        return __awaiter(this, void 0, void 0, function* () {
            const { project_name, project_type = 'web', description = '' } = args;
            const project = {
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
        });
    }
    setCurrentProject(session, args) {
        return __awaiter(this, void 0, void 0, function* () {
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
        });
    }
    listProjects(session, args) {
        return __awaiter(this, void 0, void 0, function* () {
            return JSON.stringify({
                success: true,
                projects: session.projects,
                current_project: session.currentProject
            });
        });
    }
    // Function mapping
    getFunctionMap() {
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
    getTools() {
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
    processMessage(sessionId, userMessage, abortSignal) {
        return __asyncGenerator(this, arguments, function* processMessage_1() {
            var _a, e_1, _b, _c;
            var _d, _e, _f, _g, _h, _j, _k;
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
                    // Send request to DeepSeek with streaming enabled
                    const response = yield __await(this.openai.chat.completions.create({
                        model: 'deepseek-reasoner',
                        messages: session.conversationHistory,
                        tools: tools,
                        stream: true
                    }));
                    let accumulatedContent = '';
                    let accumulatedReasoning = '';
                    let responseMessage = {};
                    try {
                        // Process the streaming response
                        for (var _l = true, response_1 = (e_1 = void 0, __asyncValues(response)), response_1_1; response_1_1 = yield __await(response_1.next()), _a = response_1_1.done, !_a; _l = true) {
                            _c = response_1_1.value;
                            _l = false;
                            const chunk = _c;
                            const delta = (_d = chunk.choices[0]) === null || _d === void 0 ? void 0 : _d.delta;
                            if (!delta)
                                continue;
                            // Handle reasoning content streaming
                            if (delta.reasoning_content) {
                                const reasoningContent = delta.reasoning_content;
                                accumulatedReasoning += reasoningContent;
                                yield yield __await(JSON.stringify({
                                    reasoning: {
                                        content: reasoningContent,
                                        status: 'streaming'
                                    }
                                }));
                            }
                            // Handle regular content streaming
                            if (delta.content) {
                                accumulatedContent += delta.content;
                                yield yield __await(JSON.stringify({
                                    content: delta.content
                                }));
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
                                        if ((_e = deltaToolCall.function) === null || _e === void 0 ? void 0 : _e.name) {
                                            existing.function = existing.function || {};
                                            existing.function.name = deltaToolCall.function.name;
                                        }
                                        if ((_f = deltaToolCall.function) === null || _f === void 0 ? void 0 : _f.arguments) {
                                            existing.function = existing.function || {};
                                            // Ensure we don't duplicate arguments
                                            if (!existing.function.arguments.includes(deltaToolCall.function.arguments)) {
                                                existing.function.arguments = (existing.function.arguments || '') + deltaToolCall.function.arguments;
                                            }
                                        }
                                    }
                                    else {
                                        // Add new tool call
                                        responseMessage.tool_calls.push({
                                            id: deltaToolCall.id,
                                            type: 'function',
                                            function: {
                                                name: ((_g = deltaToolCall.function) === null || _g === void 0 ? void 0 : _g.name) || '',
                                                arguments: ((_h = deltaToolCall.function) === null || _h === void 0 ? void 0 : _h.arguments) || ''
                                            }
                                        });
                                    }
                                }
                            }
                        }
                    }
                    catch (e_1_1) { e_1 = { error: e_1_1 }; }
                    finally {
                        try {
                            if (!_l && !_a && (_b = response_1.return)) yield __await(_b.call(response_1));
                        }
                        finally { if (e_1) throw e_1.error; }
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
                                type: 'function',
                                function: {
                                    name: toolCall.function.name,
                                    arguments: toolCall.function.arguments
                                }
                            }))
                        });
                        // Process each function call
                        for (const toolCall of responseMessage.tool_calls) {
                            // Ensure we have a valid tool call with required fields
                            if (!toolCall.id || !((_j = toolCall.function) === null || _j === void 0 ? void 0 : _j.name)) {
                                console.warn(`[Agent Service] Skipping invalid tool call:`, toolCall);
                                continue;
                            }
                            const functionName = toolCall.function.name;
                            // Use the helper function to safely parse arguments
                            const functionArgs = this.parseToolCallArguments(toolCall.function.arguments, functionName);
                            // If we had to use fallback parsing, notify the user
                            if (functionArgs.error) {
                                yield yield __await(JSON.stringify({
                                    type: 'new_message',
                                    role: 'assistant',
                                    content: `⚠️ Warning: Had trouble parsing function arguments for ${functionName}, using fallback parsing.`
                                }));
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
                                                    content: `✅ Successfully created ${((_k = resultData.results) === null || _k === void 0 ? void 0 : _k.filter((r) => r.success).length) || 0} files`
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
                                    // Validate JSON by parsing it
                                    const parsed = JSON.parse(functionResult);
                                    // Re-serialize to ensure it's clean
                                    const cleanResult = JSON.stringify(parsed);
                                    session.conversationHistory.push({
                                        role: 'tool',
                                        tool_call_id: toolCall.id,
                                        content: cleanResult
                                    });
                                }
                                else {
                                    // Empty result
                                    session.conversationHistory.push({
                                        role: 'tool',
                                        tool_call_id: toolCall.id,
                                        content: JSON.stringify({ success: false, message: 'Empty function result' })
                                    });
                                }
                            }
                            catch (e) {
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
                        // No more function calls, add the final response to conversation history
                        session.conversationHistory.push({
                            role: 'assistant',
                            content: responseMessage.content
                        });
                        // Send reasoning completion signal if we had any reasoning content
                        if (session.conversationHistory.some(msg => msg.role === 'assistant' && 'reasoning_content' in msg)) {
                            yield yield __await(JSON.stringify({
                                reasoning: {
                                    content: '',
                                    status: 'complete'
                                }
                            }));
                        }
                        return yield __await(void 0);
                    }
                }
                // If we hit max iterations, just send reasoning completion signal if needed
                if (session.conversationHistory.some(msg => msg.role === 'assistant' && 'reasoning_content' in msg)) {
                    yield yield __await(JSON.stringify({
                        reasoning: {
                            content: '',
                            status: 'complete'
                        }
                    }));
                }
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
    getSessionInfo(sessionId) {
        return __awaiter(this, void 0, void 0, function* () {
            const session = this.sessions.get(sessionId);
            if (!session) {
                return null;
            }
            try {
                const todoCount = yield Todo_1.default.countDocuments({ sessionId: session.sessionId });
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
            }
            catch (error) {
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
        });
    }
    listSessions() {
        return __awaiter(this, void 0, void 0, function* () {
            const sessionInfos = [];
            for (const sessionId of this.sessions.keys()) {
                const info = yield this.getSessionInfo(sessionId);
                if (info) {
                    sessionInfos.push(info);
                }
            }
            return sessionInfos;
        });
    }
    deleteSession(sessionId) {
        const session = this.sessions.get(sessionId);
        if (!session) {
            return false;
        }
        // Clean up background processes
        for (const process of session.backgroundProcesses.values()) {
            try {
                process.kill();
            }
            catch (error) {
                console.error('Failed to kill background process:', error);
            }
        }
        this.sessions.delete(sessionId);
        return true;
    }
    writeMultipleFiles(session, args) {
        return __awaiter(this, void 0, void 0, function* () {
            const { files } = args;
            console.log(`[Agent Service] writeMultipleFiles called with ${(files === null || files === void 0 ? void 0 : files.length) || 0} files`);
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
                    const fullPath = path_1.default.resolve(session.workingDirectory, file.file_path);
                    const dirPath = path_1.default.dirname(fullPath);
                    console.log(`[Agent Service] Creating file: ${file.file_path}`);
                    console.log(`[Agent Service] Full path: ${fullPath}`);
                    // Ensure directory exists
                    yield this.ensureDirectoryExists(dirPath);
                    yield promises_1.default.writeFile(fullPath, file.content, 'utf8');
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
                }
                catch (error) {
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
        });
    }
    extractFunctionCallsFromText(text) {
        const functionCalls = [];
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
                const startIndex = match.index + match[0].length;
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
                        if (char === '(')
                            parenCount++;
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
                        }
                        else {
                            // Handle simple string arguments
                            args = { title: argsString.replace(/^["']|["']$/g, '') };
                        }
                        functionCalls.push({ name: functionName, args });
                    }
                    catch (e) {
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
exports.AgentService = AgentService;
exports.agentService = new AgentService();
