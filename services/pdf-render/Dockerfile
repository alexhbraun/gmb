FROM ghcr.io/puppeteer/puppeteer:22

# Root user to install dependencies
USER root
WORKDIR /usr/src/app

# Copy ONLY dependencies first
COPY package*.json ./

# Install ONLY production dependencies (no typescript, no @types)
RUN npm install --omit=dev

# Copy already-built artifacts from Windows 'dist' folder
COPY dist ./dist

# Switch back to secure user
USER pptruser

ENV PORT=8080
CMD ["node", "dist/index.js"]
