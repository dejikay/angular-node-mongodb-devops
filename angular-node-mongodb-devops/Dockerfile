# Stage 1: Angular build
FROM node:24-alpine AS ui-build
WORKDIR /workspace/client
COPY client/package*.json ./
RUN npm install
COPY client/ ./
RUN npm run build

# Stage 2: Backend production dependencies
FROM node:24-alpine AS api-deps
WORKDIR /workspace/nodeapi
COPY nodeapi/package*.json ./
RUN npm install --omit=dev

# Stage 3: Runtime
FROM node:24-alpine AS runtime
ENV NODE_ENV=production
ENV PORT=5000
WORKDIR /app

COPY --from=api-deps --chown=node:node /workspace/nodeapi/node_modules ./node_modules
COPY --chown=node:node nodeapi/package.json ./package.json
COPY --chown=node:node nodeapi/src ./src
COPY --from=ui-build --chown=node:node /workspace/client/dist/task-manager/browser ./client/dist

USER node
EXPOSE 5000
CMD ["node", "src/server.js"]
