# 前端构建阶段（始终在宿主机原生架构运行，产出架构无关的静态 dist/，避免 QEMU 模拟卡死）
FROM --platform=$BUILDPLATFORM node:24-alpine AS builder
WORKDIR /app

RUN corepack enable && corepack prepare pnpm@9.15.4 --activate

COPY package.json ./
RUN pnpm install --no-frozen-lockfile

COPY index.html tsconfig.json vite.config.ts ./
COPY public ./public
COPY src ./src

RUN pnpm build

# 生产依赖阶段（express / cors / multer 均为纯 JS，原生架构安装极快）
FROM --platform=$BUILDPLATFORM node:24-alpine AS prod-deps
WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

# 运行阶段（目标架构：linux/amd64 & linux/arm64）
FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3700

# 升级基础 Alpine 安全补丁，并移除运行时不需要的全局 npm/yarn/corepack（消除冗余依赖 CVE 并减小镜像体积）
RUN apk upgrade --no-cache \
 && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx \
           /usr/local/lib/node_modules/corepack /usr/local/bin/corepack \
           /opt/yarn* /usr/local/bin/yarn /usr/local/bin/yarnpkg

COPY --chown=node:node package.json ./
COPY --chown=node:node --from=prod-deps /app/node_modules ./node_modules
COPY --chown=node:node server ./server
COPY --chown=node:node --from=builder /app/dist ./dist

RUN mkdir -p /app/data /app/uploads && chown -R node:node /app/data /app/uploads

USER node

EXPOSE 3700

VOLUME ["/app/data", "/app/uploads"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3700/api/settings >/dev/null 2>&1 || exit 1

CMD ["node", "server/index.mjs"]
