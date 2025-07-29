# AskChat Production Deployment Guide

This guide will help you deploy AskChat to production using Docker.

## Prerequisites

- Docker and Docker Compose installed
- All required API keys and secrets
- Domain name (optional, for custom domain)

## Quick Deployment

### 1. Set up environment variables

Copy the environment template and fill in your values:

```bash
cp server/env.prod.template server/.env.prod
```

Edit `server/.env.prod` and fill in all the required values:

- `OPENROUTER_API_KEY`: Your OpenRouter API key
- `JWT_SECRET`: A secure random string (minimum 32 characters)
- `STRIPE_SECRET_KEY`: Your Stripe secret key
- `STRIPE_PUBLISHABLE_KEY`: Your Stripe publishable key
- `STRIPE_WEBHOOK_SECRET`: Your Stripe webhook secret
- `REPLICATE_API_TOKEN`: Your Replicate API token for image generation

### 2. Deploy

Run the deployment script:

```bash
./deploy.sh
```

Or manually:

```bash
docker-compose -f docker-compose.prod.yml up --build -d
```

### 3. Verify deployment

Check that all services are running:

```bash
docker-compose -f docker-compose.prod.yml ps
```

View logs:

```bash
docker-compose -f docker-compose.prod.yml logs -f
```

Your application should be available at `http://localhost` (or your domain).

## Production Architecture

The production setup includes:

- **Nginx**: Reverse proxy serving React build and routing API requests
- **React Client**: Optimized production build served as static files
- **Express Server**: Node.js API server running the built TypeScript code
- **MongoDB**: Database for storing conversations and user data

## Environment Variables

### Required Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `OPENROUTER_API_KEY` | OpenRouter API key for AI responses | `sk-or-...` |
| `JWT_SECRET` | Secret for JWT token signing | `your-secure-32-char-secret` |
| `STRIPE_SECRET_KEY` | Stripe secret key for payments | `sk_live_...` |
| `STRIPE_PUBLISHABLE_KEY` | Stripe publishable key for client-side | `pk_live_...` |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook endpoint secret | `whsec_...` |
| `REPLICATE_API_TOKEN` | Replicate API token for image generation | `r8_...` |

### Optional Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `MONGO_URI` | MongoDB connection string | `mongodb://mongo:27017/askchat` |
| `PORT` | Server port | `5000` |
| `CORS_ORIGINS` | Allowed CORS origins | `http://localhost` |

## Management Commands

### Deploy/Update
```bash
npm run deploy
# or
./deploy.sh
```

### Stop services
```bash
npm run stop:prod
```

### View logs
```bash
npm run logs:prod
```

### Restart specific service
```bash
docker-compose -f docker-compose.prod.yml restart server
```

## Troubleshooting

### Common Issues

1. **Services not starting**: Check logs for specific error messages
2. **Database connection issues**: Ensure MongoDB is running and accessible
3. **API key errors**: Verify all environment variables are set correctly
4. **Build failures**: Check for missing dependencies or build errors

### Useful Commands

```bash
# Check service status
docker-compose -f docker-compose.prod.yml ps

# View logs for specific service
docker-compose -f docker-compose.prod.yml logs server

# Execute command in running container
docker-compose -f docker-compose.prod.yml exec server sh

# Rebuild specific service
docker-compose -f docker-compose.prod.yml up --build -d server
```

## Security Considerations

1. **Environment Variables**: Never commit `.env.prod` to version control
2. **JWT Secret**: Use a strong, random secret for JWT signing
3. **HTTPS**: Configure SSL/TLS certificates for production domains
4. **Firewall**: Restrict access to necessary ports only
5. **Updates**: Regularly update dependencies and base images

## Scaling

For high-traffic scenarios, consider:

1. **Load Balancing**: Use multiple server instances behind a load balancer
2. **Database Scaling**: Use MongoDB replica sets or sharding
3. **Caching**: Implement Redis for session storage and caching
4. **CDN**: Use a CDN for static asset delivery

## Monitoring

Set up monitoring for:

- Application health checks
- Database performance
- API response times
- Error rates and logs
- Resource usage (CPU, memory, disk)

## Backup

Regular backups should include:

- MongoDB database dumps
- Environment configuration files
- Application logs
- SSL certificates (if applicable) 