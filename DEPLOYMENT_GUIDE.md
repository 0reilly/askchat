# AskChat Deployment Guide

## Overview
This guide will help you deploy AskChat to production using a VPS (Virtual Private Server) with Docker.

## Prerequisites
- GitHub account
- VPS provider (DigitalOcean, Linode, Vultr, AWS EC2, etc.)
- Domain name (askchat.app)
- SSH access to your VPS

## Step 1: Create GitHub Repository

### 1.1 Initialize Git Repository
```bash
# In your local askchat-app directory
git init
git add .
git commit -m "Initial commit"
```

### 1.2 Create GitHub Repository
1. Go to [GitHub](https://github.com) and create a new repository
2. Name it `askchat-app` (or your preferred name)
3. Make it private (recommended for production code)
4. Don't initialize with README (you already have one)

### 1.3 Push to GitHub
```bash
git remote add origin https://github.com/YOUR_USERNAME/askchat-app.git
git branch -M main
git push -u origin main
```

## Step 2: VPS Setup

### 2.1 Choose VPS Provider
Recommended providers:
- **DigitalOcean**: $6-12/month (Droplets)
- **Linode**: $5-10/month (Nanodes)
- **Vultr**: $6-12/month (Cloud Compute)
- **AWS EC2**: Pay-as-you-go (t2.micro free tier available)

### 2.2 VPS Specifications
Minimum requirements:
- **CPU**: 1-2 cores
- **RAM**: 2-4 GB
- **Storage**: 20-40 GB SSD
- **OS**: Ubuntu 22.04 LTS (recommended)

### 2.3 Create VPS Instance
1. Sign up for your chosen VPS provider
2. Create a new instance/server
3. Choose Ubuntu 22.04 LTS
4. Select your preferred plan (2GB RAM minimum)
5. Choose a datacenter close to your target users
6. Add your SSH key or create a password
7. Note down your server's IP address

## Step 3: Server Setup

### 3.1 Connect to Your VPS
```bash
ssh root@YOUR_SERVER_IP
```

### 3.2 Update System
```bash
apt update && apt upgrade -y
```

### 3.3 Install Required Software
```bash
# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sh get-docker.sh

# Install Docker Compose
apt-get install docker-compose-plugin -y

# Install Git
apt-get install git -y

# Install Nginx (for SSL termination and domain routing)
apt-get install nginx -y

# Install Certbot for SSL
apt-get install certbot python3-certbot-nginx -y
```

### 3.4 Create Application User
```bash
# Create user for the application
adduser askchat
usermod -aG docker askchat
usermod -aG sudo askchat

# Switch to the new user
su - askchat
```

## Step 4: Deploy Application

### 4.1 Clone Repository
```bash
# Clone your repository
git clone https://github.com/YOUR_USERNAME/askchat-app.git
cd askchat-app

# Create production environment file
cp server/env.prod.template server/.env.prod
```

### 4.2 Configure Environment Variables
Edit `server/.env.prod` with your production values:
```bash
nano server/.env.prod
```

Required variables to set:
```env
# Database
MONGO_URI=mongodb://mongo:27017/askchat

# JWT
JWT_SECRET=your-super-secure-jwt-secret-here

# Stripe
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...

# Replicate
REPLICATE_API_TOKEN=r8_...

# Apple Sign-In
APPLE_SIGNIN_SERVICE_ID=com.askchat.web
APPLE_SIGNIN_TEAM_ID=your-team-id
APPLE_SIGNIN_KEY_ID=your-key-id
APPLE_SIGNIN_PRIVATE_KEY=your-private-key

# RevenueCat
REVENUECAT_IOS_API_KEY=app_...
REVENUECAT_ANDROID_API_KEY=goog_...

# URLs
FRONTEND_URL=https://askchat.app
CLIENT_URL=https://askchat.app
API_BASE_URL=https://api.askchat.app
SERVER_URL=https://api.askchat.app
ALLOWED_ORIGINS=https://askchat.app

# Apple Redirect
APPLE_REDIRECT_URI=https://askchat.app/auth/apple/callback

# Limits
FREE_MESSAGES_LIMIT=10
FREE_PERIOD_HOURS=12
```

### 4.3 Set Up Domain and DNS
1. Point your domain `askchat.app` to your VPS IP address
2. Create A record: `askchat.app` → `YOUR_SERVER_IP`
3. Create A record: `api.askchat.app` → `YOUR_SERVER_IP`

### 4.4 Configure Nginx for SSL and Domain Routing
Create Nginx configuration:
```bash
sudo nano /etc/nginx/sites-available/askchat
```

Add this configuration:
```nginx
# Frontend (askchat.app)
server {
    listen 80;
    server_name askchat.app;
    
    location / {
        proxy_pass http://localhost:80;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}

# API (api.askchat.app)
server {
    listen 80;
    server_name api.askchat.app;
    
    location / {
        proxy_pass http://localhost:5001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

Enable the site:
```bash
sudo ln -s /etc/nginx/sites-available/askchat /etc/nginx/sites-enabled/
sudo rm /etc/nginx/sites-enabled/default  # Remove default site
sudo nginx -t
sudo systemctl restart nginx
```

### 4.5 Set Up SSL Certificates
```bash
# Get SSL certificates
sudo certbot --nginx -d askchat.app -d api.askchat.app

# Set up auto-renewal
sudo crontab -e
# Add this line:
# 0 12 * * * /usr/bin/certbot renew --quiet
```

### 4.6 Build and Deploy with Docker
```bash
# Build and start all services with Docker Compose
docker-compose -f docker-compose.prod.yml up -d --build

# Check if services are running
docker-compose -f docker-compose.prod.yml ps

# View logs
docker-compose -f docker-compose.prod.yml logs -f
```

## Step 5: Update Frontend Configuration

### 5.1 Update Production API URL
The frontend is already configured to use `https://api.askchat.app` in production. No changes needed.

### 5.2 Update Mobile App API URL
The mobile app is already configured to use `https://api.askchat.app` in production. No changes needed.

## Step 6: Test Deployment

### 6.1 Test Frontend
Visit: `https://askchat.app`

### 6.2 Test API
Visit: `https://api.askchat.app/health`

### 6.3 Test Mobile App
1. Build a new mobile app version with production API
2. Test on physical device

## Step 7: Monitoring and Maintenance

### 7.1 View Logs
```bash
# View all container logs
docker-compose -f docker-compose.prod.yml logs -f

# View specific service logs
docker-compose -f docker-compose.prod.yml logs -f server
docker-compose -f docker-compose.prod.yml logs -f client
```

### 7.2 Set Up Backups
```bash
# Create backup script
nano /home/askchat/backup.sh
```

Add this content:
```bash
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/home/askchat/backups"

mkdir -p $BACKUP_DIR

# Backup MongoDB data
docker exec askchat-app_mongo_1 mongodump --out /data/db/backup_$DATE
docker cp askchat-app_mongo_1:/data/db/backup_$DATE $BACKUP_DIR/

# Backup application files
tar -czf $BACKUP_DIR/app_$DATE.tar.gz /home/askchat/askchat-app

# Keep only last 7 days of backups
find $BACKUP_DIR -name "*.tar.gz" -mtime +7 -delete
find $BACKUP_DIR -name "backup_*" -mtime +7 -exec rm -rf {} \;
```

Make it executable:
```bash
chmod +x /home/askchat/backup.sh

# Add to crontab for daily backups
crontab -e
# Add: 0 2 * * * /home/askchat/backup.sh
```

### 7.3 Update Application
```bash
# Pull latest changes
git pull

# Rebuild and restart services
docker-compose -f docker-compose.prod.yml down
docker-compose -f docker-compose.prod.yml up -d --build
```

## Troubleshooting

### Common Issues

1. **Port already in use**
   ```bash
   sudo netstat -tulpn | grep :80
   sudo netstat -tulpn | grep :5001
   ```

2. **Docker permission issues**
   ```bash
   sudo usermod -aG docker $USER
   # Log out and back in
   ```

3. **SSL certificate issues**
   ```bash
   sudo certbot renew --dry-run
   ```

4. **Container not starting**
   ```bash
   docker-compose -f docker-compose.prod.yml logs server
   docker-compose -f docker-compose.prod.yml logs client
   ```

### Useful Commands
```bash
# Restart services
docker-compose -f docker-compose.prod.yml restart

# View service status
docker-compose -f docker-compose.prod.yml ps

# Update application
cd /home/askchat/askchat-app
git pull
docker-compose -f docker-compose.prod.yml up -d --build

# View real-time logs
docker-compose -f docker-compose.prod.yml logs -f --tail=100
```

## Security Checklist

- [ ] Firewall configured (UFW)
- [ ] SSH key authentication only
- [ ] Regular security updates
- [ ] SSL certificates installed
- [ ] Environment variables secured
- [ ] Database access restricted
- [ ] Backup system in place
- [ ] Docker containers running as non-root

## Cost Estimation

- VPS: $6-12/month
- Domain: $10-15/year
- SSL: Free (Let's Encrypt)
- Total: ~$80-150/year

## Next Steps

1. Set up monitoring and alerting
2. Configure CDN for static assets
3. Set up automated deployments
4. Implement database clustering
5. Add load balancing for high traffic
