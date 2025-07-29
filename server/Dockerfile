FROM node:18-alpine

WORKDIR /app

# Add Chromium dependencies for Puppeteer (Alpine example)
# IMPORTANT: Getting Puppeteer + Chromium working on Alpine can be tricky.
# This might require further tweaking or a different base image (like node:18-slim)
# See Puppeteer docs for troubleshooting: https://pptr.dev/troubleshooting
RUN apk add --no-cache \
    chromium \
    nss \
    freetype \
    harfbuzz \
    ca-certificates \
    ttf-freefont \
    udev \
    tslib

# Tell Puppeteer where to find Chromium
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser

COPY package*.json ./

RUN npm install

COPY . .

RUN npm run build

EXPOSE 5000

CMD ["npm", "run", "dev"] 