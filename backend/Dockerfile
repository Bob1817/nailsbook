# ---- build stage ----
FROM node:22-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npx prisma generate
RUN npm run build

# ---- production stage ----
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production

# 仅安装 CJK 字体（报价/邀请图 SVG 仅使用 Noto Sans CJK SC），避免拉取上百 MB 无关字库
RUN sed -i "s|dl-cdn.alpinelinux.org|mirrors.aliyun.com|g" /etc/apk/repositories \
  && apk add --no-cache dumb-init openssl fontconfig font-noto-cjk \
  && fc-cache -fv

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# 直接复用 builder 阶段锁定版本的 Prisma CLI，在已装 OpenSSL 3 的 runner 内离线 generate，
# 避免容器启动时 npx 联网/多占内存，同时保证 query-engine 匹配 Alpine OpenSSL 3
COPY --from=builder /app/node_modules/prisma ./node_modules/prisma
COPY --from=builder /app/node_modules/@prisma/engines ./node_modules/@prisma/engines
COPY --from=builder /app/dist ./dist
COPY assets ./assets
COPY prisma ./prisma
RUN node ./node_modules/prisma/build/index.js generate

RUN mkdir -p data uploads

EXPOSE 3000

ENTRYPOINT ["dumb-init", "--"]
# ⚠️ DATABASE_URL 必须用绝对路径 /app/data/prod.db（卷挂载点）。
# 相对路径 file:./data/prod.db 会被 Prisma 解析到 schema 目录 /app/prisma/data/prod.db（镜像内临时库），
# 导致每次重建容器都用空库、丢失生产数据。切勿改回相对路径。
CMD ["sh", "-c", "export DATABASE_URL=${DATABASE_URL:-file:/app/data/prod.db} && node --max-old-space-size=256 ./node_modules/prisma/build/index.js migrate deploy && exec node --max-old-space-size=384 dist/src/main"]
