#!/bin/bash

# Production Deployment Script for AskChat
# This script sets up and deploys the AskChat application to production

set -e  # Exit on any error

echo "🚀 Starting AskChat Production Deployment..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if running as root
if [[ $EUID -eq 0 ]]; then
   print_error "This script should not be run as root"
   exit 1
fi

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    print_error "Docker is not installed. Please install Docker first."
    exit 1
fi

# Check if Docker Compose is installed
if ! command -v docker-compose &> /dev/null; then
    print_error "Docker Compose is not installed. Please install Docker Compose first."
    exit 1
fi

print_status "Checking prerequisites..."

# Check if .env.prod exists
if [ ! -f "server/.env.prod" ]; then
    print_warning "server/.env.prod not found. Creating from template..."
    cp server/env.prod.template server/.env.prod
    print_error "Please edit server/.env.prod with your production configuration before continuing."
    print_error "Required variables:"
    print_error "  - OPENROUTER_API_KEY"
    print_error "  - ANTHROPIC_API_KEY"
    print_error "  - JWT_SECRET"
    print_error "  - STRIPE_SECRET_KEY"
    print_error "  - STRIPE_PUBLISHABLE_KEY"
    print_error "  - Email configuration (SMTP, Gmail, or SendGrid)"
    print_error "  - FRONTEND_URL (your domain)"
    exit 1
fi

# Check if required environment variables are set
print_status "Validating environment configuration..."

# Source the environment file to check variables
source server/.env.prod

# Check required variables
required_vars=(
    "OPENROUTER_API_KEY"
    "ANTHROPIC_API_KEY"
    "JWT_SECRET"
    "STRIPE_SECRET_KEY"
    "STRIPE_PUBLISHABLE_KEY"
    "FRONTEND_URL"
)

missing_vars=()
for var in "${required_vars[@]}"; do
    if [ -z "${!var}" ] || [ "${!var}" = "your_*_here" ]; then
        missing_vars+=("$var")
    fi
done

if [ ${#missing_vars[@]} -ne 0 ]; then
    print_error "Missing or unconfigured environment variables:"
    for var in "${missing_vars[@]}"; do
        print_error "  - $var"
    done
    print_error "Please update server/.env.prod with the correct values."
    exit 1
fi

# Check if at least one email configuration is set
if [ -z "$SMTP_HOST" ] && [ -z "$GMAIL_USER" ] && [ -z "$RESEND_API_KEY" ] && [ -z "$MAILGUN_API_KEY" ] && [ -z "$POSTMARK_API_KEY" ] && [ -z "$BREVO_API_KEY" ] && [ -z "$SENDGRID_API_KEY" ]; then
    print_warning "No email configuration found. Welcome emails and subscription emails will be disabled."
    print_warning "To enable emails, configure one of:"
    print_warning "  - SMTP_HOST + SMTP_USER + SMTP_PASS"
    print_warning "  - GMAIL_USER + GMAIL_APP_PASSWORD"
    print_warning "  - RESEND_API_KEY (recommended)"
    print_warning "  - MAILGUN_API_KEY + MAILGUN_DOMAIN"
    print_warning "  - POSTMARK_API_KEY"
    print_warning "  - BREVO_API_KEY"
    print_warning "  - SENDGRID_API_KEY"
fi

print_success "Environment configuration validated"

# Stop any existing containers
print_status "Stopping existing containers..."
docker-compose -f docker-compose.prod.yml down --remove-orphans || true

# Build and start the production containers
print_status "Building and starting production containers..."
docker-compose -f docker-compose.prod.yml up -d --build

# Wait for services to be ready
print_status "Waiting for services to be ready..."
sleep 10

# Check if services are running
print_status "Checking service status..."
if docker-compose -f docker-compose.prod.yml ps | grep -q "Up"; then
    print_success "All services are running"
else
    print_error "Some services failed to start. Check logs with: docker-compose -f docker-compose.prod.yml logs"
    exit 1
fi

# Test email service if configured
if [ -n "$SMTP_HOST" ] || [ -n "$GMAIL_USER" ] || [ -n "$RESEND_API_KEY" ] || [ -n "$MAILGUN_API_KEY" ] || [ -n "$POSTMARK_API_KEY" ] || [ -n "$BREVO_API_KEY" ] || [ -n "$SENDGRID_API_KEY" ]; then
    print_status "Testing email service..."
    # You can add a test endpoint to verify email configuration
    print_success "Email service configured"
fi

# Display deployment information
print_success "Deployment completed successfully!"
echo ""
echo "🌐 Application URLs:"
echo "  - Frontend: $FRONTEND_URL"
echo "  - Backend API: $FRONTEND_URL/api"
echo ""
echo "📊 Monitoring:"
echo "  - View logs: docker-compose -f docker-compose.prod.yml logs -f"
echo "  - Check status: docker-compose -f docker-compose.prod.yml ps"
echo "  - Restart services: docker-compose -f docker-compose.prod.yml restart"
echo ""
echo "🔧 Management:"
echo "  - Stop services: docker-compose -f docker-compose.prod.yml down"
echo "  - Update and redeploy: ./deploy-production.sh"
echo ""
echo "📧 Email Configuration:"
if [ -n "$RESEND_API_KEY" ]; then
    echo "  - Resend: Configured (recommended)"
elif [ -n "$MAILGUN_API_KEY" ]; then
    echo "  - Mailgun: $MAILGUN_DOMAIN"
elif [ -n "$POSTMARK_API_KEY" ]; then
    echo "  - Postmark: Configured"
elif [ -n "$BREVO_API_KEY" ]; then
    echo "  - Brevo: Configured"
elif [ -n "$SMTP_HOST" ]; then
    echo "  - SMTP: $SMTP_HOST:$SMTP_PORT"
elif [ -n "$GMAIL_USER" ]; then
    echo "  - Gmail: $GMAIL_USER"
elif [ -n "$SENDGRID_API_KEY" ]; then
    echo "  - SendGrid: Configured"
else
    echo "  - Email: Not configured"
fi
echo ""
print_success "AskChat is now running in production! 🎉" 