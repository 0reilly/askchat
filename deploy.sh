#!/bin/bash

# AskChat Production Deployment Script

set -e  # Exit on any error

echo "🚀 Starting AskChat production deployment..."

# Check if .env.prod exists
if [ ! -f "./server/.env.prod" ]; then
    echo "❌ Error: ./server/.env.prod file not found!"
    echo "Please copy ./server/env.prod.template to ./server/.env.prod and fill in your values."
    exit 1
fi

# Stop existing containers
echo "🛑 Stopping existing containers..."
docker-compose -f docker-compose.prod.yml down

# Remove old images (optional - comment out if you want to keep them)
echo "🧹 Cleaning up old images..."
docker system prune -f

# Build and start production containers
echo "🔨 Building and starting production containers..."
docker-compose -f docker-compose.prod.yml up --build -d

# Wait a moment for services to start
echo "⏳ Waiting for services to start..."
sleep 10

# Check if services are running
echo "🔍 Checking service status..."
docker-compose -f docker-compose.prod.yml ps

# Show logs for debugging
echo "📋 Recent logs:"
docker-compose -f docker-compose.prod.yml logs --tail=20

echo "✅ Deployment complete!"
echo "🌐 Your application should be available at http://localhost"
echo "📊 To view logs: docker-compose -f docker-compose.prod.yml logs -f"
echo "🛑 To stop: docker-compose -f docker-compose.prod.yml down" 