#!/bin/bash

echo "🚀 Starting AskChat LOCAL deployment with test keys..."

# Load environment variables from .env file
if [ -f server/.env ]; then
    export $(grep -v '^#' server/.env | xargs)
    echo "📝 Loaded environment variables from server/.env"
else
    echo "❌ server/.env file not found!"
    exit 1
fi

# Stop existing containers
echo "🛑 Stopping existing containers..."
docker-compose -f docker-compose.local.yml down --remove-orphans

# Clean up old images
echo "🧹 Cleaning up old images..."
docker system prune -f

# Build and start production containers
echo "🔨 Building and starting LOCAL containers..."
docker-compose -f docker-compose.local.yml up --build -d

# Wait for services to start
echo "⏳ Waiting for services to start..."
sleep 5

# Check service status
echo "🔍 Checking service status..."
docker-compose -f docker-compose.local.yml ps

# Show recent logs
echo "📋 Recent logs:"
docker-compose -f docker-compose.local.yml logs --tail=20

echo ""
echo "✅ Local deployment complete!"
echo "🌐 Your application should be available at http://localhost"
echo "🧪 Using LOCAL .env file with TEST keys"
echo "📊 To view logs: docker-compose -f docker-compose.local.yml logs -f"
echo "🛑 To stop: docker-compose -f docker-compose.local.yml down" 