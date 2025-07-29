# AskChat - ChatGPT Clone

A full-stack ChatGPT-style chat application built with:

- React with TypeScript
- Express.js backend API (using OpenRouter/Llama 3.1 70B)
- MongoDB for data storage
- Nginx as reverse proxy
- Docker for containerization

## Features

- Chat-like interface similar to ChatGPT
- Connects to OpenRouter API (Llama 3.1 70B model) for responses
- Messages are stored in MongoDB
- Basic CSS styling (Tailwind removed for simplicity)
- Fully containerized with Docker and Docker Compose
- Scalable architecture with separate frontend and backend

## Getting Started

### Prerequisites

- Docker and Docker Compose installed on your machine
- An OpenRouter API key (get one from [https://openrouter.ai/](https://openrouter.ai/))

### Running the Application

1. Clone this repository
2. Navigate to the project directory (`askchat-app`)
3. **Configure API Key:**
   - Open the file `askchat-app/server/.env`.
   - Replace `"YOUR_OPENROUTER_API_KEY"` with your actual OpenRouter API key.
4. Run the application with Docker Compose:

```bash
docker-compose up --build
```

5. Access the application at `http://localhost`

## Environment Variables

The backend server requires the following environment variables (set in `server/.env` and passed via `docker-compose.yml`):

- `MONGO_URI`: MongoDB connection string (defaults to `mongodb://mongo:27017/askchat` for Docker setup)
- `OPENROUTER_API_KEY`: Your API key for OpenRouter.

## Project Structure

```
askchat-app/
├── client/               # React frontend
│   ├── src/              # React source code
│   ├── public/           # Static files
│   ├── Dockerfile        # Client Docker configuration
│   └── ...
├── server/               # Express backend
│   ├── src/              # TypeScript source code
│   │   ├── models/       # MongoDB models (Chat)
│   │   └── routes/       # API routes (chat, hello)
│   ├── .env              # Environment variables (Needs API key!)
│   ├── Dockerfile        # Server Docker configuration
│   └── ...
├── nginx/                # Nginx configuration
│   └── default.conf      # Nginx routing config
├── .dockerignore         # Files to ignore for Docker context
├── docker-compose.yml    # Docker Compose configuration
└── README.md
```

## Development (Outside Docker)

### Client

The client is a React application with TypeScript and Tailwind CSS.

```bash
cd client
npm install
npm start
```

### Server

Remember to set the `OPENROUTER_API_KEY` and `MONGO_URI` environment variables if running locally.

```bash
cd server
npm install
npm run dev
```

## Production

To build for production:

```bash
# Build client
cd client
npm run build

# Build server
cd server
npm run build
```

Then run with Docker Compose:

```bash
docker-compose up -d
``` 