
# Use Node.js 24 Alpine as a lightweight production base
FROM node:24-alpine

# Application working directory
WORKDIR /app

# Copy dependency definitions first for Docker layer caching
COPY nodeapi/package*.json ./

# Install production dependencies only
RUN npm ci --omit=dev

# Copy backend application source
COPY --chown=node:node nodeapi/src ./src

# Production configuration
ENV NODE_ENV=production
ENV PORT=5000

# Run as the non-root Node.js user
USER node

# Backend listening port
EXPOSE 5000

# Start the Express application
CMD ["node", "src/server.js"]

