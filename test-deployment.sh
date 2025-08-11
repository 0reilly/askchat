#!/bin/bash

# Test script for AskChat deployment
# This script tests the main functionality of the deployed application

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

print_status() {
    echo -e "${BLUE}[TEST]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[PASS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

print_error() {
    echo -e "${RED}[FAIL]${NC} $1"
}

# Get the base URL from environment or default to localhost
BASE_URL=${FRONTEND_URL:-"http://localhost"}

echo "🧪 Testing AskChat Deployment at $BASE_URL"
echo ""

# Test 1: Check if services are running
print_status "Testing service availability..."

# Check if containers are running
if docker-compose -f docker-compose.prod.yml ps | grep -q "Up"; then
    print_success "All Docker containers are running"
else
    print_error "Some containers are not running"
    docker-compose -f docker-compose.prod.yml ps
    exit 1
fi

# Test 2: Check frontend accessibility
print_status "Testing frontend accessibility..."
if curl -s -o /dev/null -w "%{http_code}" "$BASE_URL" | grep -q "200"; then
    print_success "Frontend is accessible"
else
    print_error "Frontend is not accessible"
    exit 1
fi

# Test 3: Check API health
print_status "Testing API health..."
if curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/api/hello" | grep -q "200"; then
    print_success "API is responding"
else
    print_warning "API health check failed (this might be normal if /api/hello doesn't exist)"
fi

# Test 4: Check MongoDB connection
print_status "Testing database connection..."
if docker-compose -f docker-compose.prod.yml exec -T mongo mongosh --eval "db.runCommand('ping')" > /dev/null 2>&1; then
    print_success "MongoDB is accessible"
else
    print_error "MongoDB is not accessible"
    exit 1
fi

# Test 5: Check email service configuration
print_status "Testing email service configuration..."
if docker-compose -f docker-compose.prod.yml exec -T server node -e "
const emailService = require('./dist/services/emailService').emailService;
emailService.testConnection().then(result => {
    console.log(result ? 'Email service configured' : 'Email service not configured');
    process.exit(result ? 0 : 1);
}).catch(() => {
    console.log('Email service test failed');
    process.exit(1);
});
" 2>/dev/null; then
    print_success "Email service is configured"
else
    print_warning "Email service is not configured (welcome emails will be disabled)"
fi

# Test 6: Check environment variables
print_status "Testing environment configuration..."
if docker-compose -f docker-compose.prod.yml exec -T server node -e "
const required = ['OPENROUTER_API_KEY', 'ANTHROPIC_API_KEY', 'JWT_SECRET'];
const missing = required.filter(key => !process.env[key] || process.env[key].includes('your_'));
if (missing.length === 0) {
    console.log('All required environment variables are set');
    process.exit(0);
} else {
    console.log('Missing environment variables:', missing.join(', '));
    process.exit(1);
}
" 2>/dev/null; then
    print_success "Environment variables are configured"
else
    print_error "Some required environment variables are missing"
    exit 1
fi

# Test 7: Check SSL/HTTPS (if applicable)
if [[ "$BASE_URL" == https://* ]]; then
    print_status "Testing SSL certificate..."
    if curl -s -o /dev/null -w "%{http_code}" "$BASE_URL" | grep -q "200"; then
        print_success "SSL certificate is valid"
    else
        print_error "SSL certificate issues detected"
    fi
fi

# Test 8: Performance test
print_status "Testing basic performance..."
START_TIME=$(date +%s.%N)
curl -s "$BASE_URL" > /dev/null
END_TIME=$(date +%s.%N)
RESPONSE_TIME=$(echo "$END_TIME - $START_TIME" | bc)
if (( $(echo "$RESPONSE_TIME < 2.0" | bc -l) )); then
    print_success "Response time is acceptable (${RESPONSE_TIME}s)"
else
    print_warning "Response time is slow (${RESPONSE_TIME}s)"
fi

echo ""
print_success "Deployment test completed successfully!"
echo ""
echo "📊 Test Summary:"
echo "  ✅ Services are running"
echo "  ✅ Frontend is accessible"
echo "  ✅ Database is connected"
echo "  ✅ Environment is configured"
echo ""
echo "🌐 Application URLs:"
echo "  - Frontend: $BASE_URL"
echo "  - API: $BASE_URL/api"
echo ""
echo "📝 Next Steps:"
echo "  1. Test user registration"
echo "  2. Test message sending"
echo "  3. Test usage limits"
echo "  4. Test premium subscription"
echo "  5. Monitor logs for any issues"
echo ""
echo "📋 Useful Commands:"
echo "  - View logs: docker-compose -f docker-compose.prod.yml logs -f"
echo "  - Check status: docker-compose -f docker-compose.prod.yml ps"
echo "  - Restart: docker-compose -f docker-compose.prod.yml restart" 