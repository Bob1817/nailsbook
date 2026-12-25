# ---- build stage ----
FROM node:20-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
# 使用相对路径，边缘 nginx 会将 /api/admin 反代到后端（同源，无需 CORS）
ARG VITE_API_URL=/api/admin
ENV VITE_API_URL=$VITE_API_URL
# 颜色闸门在仓库级 CI / 发布前检查执行；镜像上下文不包含仓库根目录脚本。
RUN npm exec tsc -- -b && npm exec vite -- build

# ---- production stage ----
FROM nginx:alpine AS runner
# 2GB ECS 静态容器单 worker 即可满足并发，降低常驻内存占用
RUN sed -i 's/worker_processes\s\+auto;/worker_processes 1;/' /etc/nginx/nginx.conf \
  && sed -i 's/worker_connections\s\+[0-9]\+;/worker_connections 256;/' /etc/nginx/nginx.conf
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
