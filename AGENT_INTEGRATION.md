# Claude Agent Service Integration

## Overview

AskChat now includes an integrated Claude Agent Service running as part of the Docker stack for handling long-horizon tasks and software development projects. When users request complex tasks like creating applications, building systems, or multi-step projects, AskChat delegates these tasks to a specialized agent with comprehensive tool access.

## How It Works

The integration uses the `delegate_to_agent` tool that is automatically triggered when the LLM detects that a user's request involves:

- Creating software applications
- Building complex systems  
- Developing websites or web applications
- Setting up projects or configurations
- Any long-horizon task requiring multiple steps
- Tasks that need file operations or command execution

## Conversation Workspaces

Each conversation gets its own **isolated, persistent workspace** directory:

### Key Benefits
- **🔒 Complete Isolation**: Each conversation ID gets its own workspace (`/workspace/conv_{conversation_id}`)
- **💾 Full Persistence**: Files, projects, and all work persist across chat sessions
- **📁 Project Development**: Users can build entire applications within a single conversation
- **🔐 Privacy**: No interference between different users or conversations

### Practical Impact
This means users can:
1. Start building an application in one conversation
2. Close their browser and come back later
3. Continue exactly where they left off with all files intact
4. Build complex projects incrementally over multiple sessions

### Example Workspace Structure
```
/workspace/
├── conv_user123_chat456/    # Specific conversation workspace
│   ├── todo-app/           # Full React application
│   │   ├── src/components/
│   │   ├── package.json
│   │   └── node_modules/
│   └── deployment-scripts/
├── conv_user789_chat101/    # Different conversation = different space
│   └── python-analytics/   # Completely separate project
```

## Agent Service Architecture

The Claude Agent Service runs as a containerized FastAPI application with the following capabilities:

### Available Tools
- **list_directory**: List files and directories in the workspace
- **read_file**: Read file contents
- **write_file**: Write content to files
- **search_files**: Search for files using glob patterns
- **run_command**: Execute shell commands safely

### Internal Communication
- Service runs on `http://agent-service:8000` within the Docker network
- Uses Claude 3.5 Sonnet via OpenRouter API
- Maintains session state for multi-step tasks
- Isolated workspace volume for file operations

## Service Configuration

### Docker Compose Service
```yaml
agent-service:
  build:
    context: ./agent-service
    dockerfile: Dockerfile
  env_file:
    - ./server/.env  # Shares OPENROUTER_API_KEY
  volumes:
    - agent-workspace:/workspace
    - ./:/shared  # Access to project codebase
  networks:
    - app-network
```

### Environment Variables
- **OPENROUTER_API_KEY**: Required for Claude API access
- **WORKSPACE_DIR**: Agent working directory (default: /workspace)
- **AGENT_MODEL**: Claude model to use (default: anthropic/claude-3.5-sonnet)

## API Endpoints

### POST /query
Process a development request with Claude Agent:

**Request:**
```json
{
  "query": "Create a React web application for managing todo lists",
  "context": "Additional context or background information",
  "session_id": "optional_session_identifier",
  "conversation_id": "automatically_passed_from_chat_system"
}
```

**Response:**
```json
{
  "response": "Detailed response from the agent including work performed",
  "session_id": "session_identifier", 
  "status": "success"
}
```

### GET /health
Health check endpoint for service monitoring.

## Tool Definition

The `delegate_to_agent` tool is automatically available in the chat service:

```typescript
{
  type: "function",
  function: {
    name: "delegate_to_agent",
    description: "Use this tool when the user requests creating a software application, building a complex system, managing multi-step projects, or any other long-horizon task that requires extended planning and execution.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "The complete user request describing the software application or long-horizon task"
        },
        context: {
          type: "string", 
          description: "Additional context about the user's situation or preferences"
        }
      },
      required: ["query"]
    }
  }
}
```

## Example Usage

When a user asks:
> "Create a React web application for managing todo lists with a Node.js backend and SQLite database"

The system will:
1. Recognize this as a software development task
2. Call the `delegate_to_agent` tool automatically
3. Send the request to the internal agent service
4. Agent breaks down the task into steps
5. Agent executes each step using available tools
6. Agent creates files, runs commands, and builds the application
7. Returns a comprehensive response with all work performed

## Error Handling

- **Service Unavailable**: Shows message that agent service is not running
- **Timeout**: Indicates task is taking longer than expected (5-minute timeout)
- **API Errors**: Displays specific error messages from the Claude API
- **Tool Errors**: Individual tool failures are handled gracefully

## Security & Isolation

- **Isolated Workspace**: Agent operates in `/workspace` volume
- **Command Timeouts**: Shell commands have 60-second timeouts
- **Safe Execution**: Commands run in containerized environment
- **Network Isolation**: Service only accessible within Docker network

## Benefits

- **Integrated Architecture**: No external dependencies or manual setup
- **Conversation Workspaces**: Isolated, persistent workspaces per conversation
- **True Project Development**: Build entire applications within chat conversations
- **Specialized Capabilities**: Full file operations and command execution
- **Long-Horizon Tasks**: Can handle complex multi-step projects
- **Session Persistence**: Maintains context and files across multiple interactions
- **Scalable Design**: Containerized service can be scaled independently
- **Comprehensive Responses**: Agent performs actual work and provides detailed reports

## Development & Debugging

### Local Development
```bash
# Build and start all services
docker-compose up --build

# View agent service logs
docker-compose logs -f agent-service

# Access agent service directly (for debugging)
curl -X POST http://localhost:8000/query \
  -H "Content-Type: application/json" \
  -d '{"query": "test query"}'
```

### Service Health
Check service status at: `http://localhost:8000/health`

The agent service is designed to be a robust, integrated solution for complex development tasks within the AskChat ecosystem. 