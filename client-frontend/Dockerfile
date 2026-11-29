# ---- build stage ----
FROM node:20-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
# VITE_API_URL is intentionally left unset: the app falls back to the relative
# "/api/client" path, which the edge nginx proxies to the backend (same-origin,
# no CORS). Override with a build arg only if serving the API cross-origin.
ARG VITE_API_URL
# prebuild 钩子依赖仓库根 scripts/，不在镜像构建上下文中；跳过它，颜色门禁在 CI/本地执行。
RUN npm run build --ignore-scripts

# ---- production stage ----
FROM nginx:alpine AS runner
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
