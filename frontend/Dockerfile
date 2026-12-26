# ===== 前端多阶段构建 Dockerfile =====
# Stage 1: 构建 Vue 应用

# ----- Builder 阶段 -----
FROM node:24-alpine AS builder

WORKDIR /app

# 安装依赖（利用层缓存）
COPY package.json package-lock.json ./
RUN npm ci --production=false

# 复制源码
COPY . .

# 生产构建（VITE_API_BASE_URL 通过 build-arg 注入）
ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}

RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /srv
COPY nginx.conf /etc/nginx/nginx.conf
USER nginx
HEALTHCHECK --interval=15s --timeout=3s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:8080/health || exit 1
ENTRYPOINT ["nginx", "-g", "daemon off; master_process off;"]
