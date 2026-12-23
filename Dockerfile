# 前端构建阶段（始终在宿主机原生架构运行，产出架构无关的静态 dist/，避免 QEMU 模拟卡死）
FROM --platform=$BUILDPLATFORM node:20-alpine AS builder
WORKDIR /app

RUN corepack enable && corepack prepare pnpm@9.15.4 --activate

COPY package.json ./
RUN pnpm install --no-frozen-lockfile

COPY index.html tsconfig.json vite.config.ts ./
COPY public ./public
COPY src ./src

RUN pnpm build

# 生产依赖阶段（express / cors / multer 均为纯 JS，原生架构安装极快）
FROM --platform=$BUILDPLATFORM node:20-alpine AS prod-deps
WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

# 运行阶段（目标架构：linux/amd64 & linux/arm64）
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3700

COPY package.json ./
COPY --from=prod-deps /app/node_modules ./node_modules
COPY server ./server
COPY --from=builder /app/dist ./dist

RUN mkdir -p /app/data /app/uploads

EXPOSE 3700

VOLUME ["/app/data", "/app/uploads"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3700/api/settings >/dev/null 2>&1 || exit 1

CMD ["node", "server/index.mjs"]
