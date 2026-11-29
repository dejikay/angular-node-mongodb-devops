# ---------- Build stage ----------
FROM node:24-alpine AS build

WORKDIR /app

COPY client/package*.json ./
RUN npm ci

COPY client/ ./
RUN npm run build

# ---------- Runtime stage ----------
FROM nginxinc/nginx-unprivileged:alpine

ENV DNS_RESOLVER=127.0.0.11
ENV NGINX_ENVSUBST_FILTER="^DNS_RESOLVER$"

COPY client/default.conf.template /etc/nginx/templates/default.conf.template

COPY --from=build /app/dist/task-manager/browser/ /usr/share/nginx/html/

EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]
