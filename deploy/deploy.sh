#!/bin/bash
# ============================================================
# OnlyNail 一键部署脚本（在 ECS 服务器上运行）
#
# 用法:
#   ./deploy/deploy.sh              # 自动检测变更，按需更新
#   ./deploy/deploy.sh all          # 更新全部线上服务 (backend / admin-web / website)
#   ./deploy/deploy.sh backend      # 仅更新后端
#   ./deploy/deploy.sh admin-web    # 仅更新管理后台
#   ./deploy/deploy.sh website      # 仅更新官网
#   ./deploy/deploy.sh nginx        # 仅平滑重载 nginx（配置变更）
# ============================================================
set -e

cd "$(dirname "$0")/.."

BRANCH=${DEPLOY_BRANCH:-feature/booking-flow-optimization}
TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S')

# 颜色
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

log()  { echo -e "${GREEN}[DEPLOY]${NC} $1"; }
warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
err()  { echo -e "${RED}[ERROR]${NC} $1"; exit 1; }

# ---------- 1. 拉取最新代码 ----------
if [ "${SKIP_GIT_PULL:-0}" = "1" ]; then
    log "已设置 SKIP_GIT_PULL=1，跳过 git pull，直接执行镜像更新"
    BEFORE=$(git rev-parse HEAD 2>/dev/null || echo "none")
    AFTER="$BEFORE"
else
    log "拉取最新代码 (branch: $BRANCH) ..."
    BEFORE=$(git rev-parse HEAD 2>/dev/null || echo "none")
    git pull origin "$BRANCH" 2>&1 || err "git pull 失败，请检查网络或分支（若仅需拉取最新镜像可加 SKIP_GIT_PULL=1）"
    AFTER=$(git rev-parse HEAD)

    if [ "$BEFORE" = "$AFTER" ] && [ -z "$1" ]; then
        log "代码无变更，无需部署 ✓"
        exit 0
    fi
fi

# ---------- 2. 确定要重建的服务 ----------
TARGET=$1

if [ -n "$TARGET" ] && [ "$TARGET" != "all" ]; then
    # 手动指定服务
    SERVICES="$TARGET"
elif [ "$TARGET" = "all" ]; then
    SERVICES="backend admin-web website"
else
    # 自动检测变更文件（排除 client-wxapp / mobile-flutter / docs 等非 Web 目录）
    ALL_CHANGED=$(git diff --name-only "$BEFORE" "$AFTER" 2>/dev/null || echo "")
    CHANGED=$(echo "$ALL_CHANGED" | grep -v "^client-wxapp/" | grep -v "^mobile-flutter/" | grep -v "^docs/" || true)

    # 如果过滤后无 Web 相关变更，跳过部署
    if [ -z "$CHANGED" ] && [ -n "$ALL_CHANGED" ]; then
        log "本次变更仅涉及 client-wxapp / mobile-flutter / docs，无需更新 ECS ✓"
        exit 0
    fi

    SERVICES=""

    echo "$CHANGED" | grep -q "^backend/"              && SERVICES="$SERVICES backend"
    echo "$CHANGED" | grep -q "^admin-frontend/"       && SERVICES="$SERVICES admin-web"
    echo "$CHANGED" | grep -q "^website/"              && SERVICES="$SERVICES website"

    # docker-compose 或 nginx 配置变更 → 更新线上核心服务
    echo "$CHANGED" | grep -q "^docker-compose.yml"    && SERVICES="backend admin-web website"
    echo "$CHANGED" | grep -q "^deploy/nginx/"         && SERVICES="$SERVICES nginx-restart"

    # 如果过滤后仍无具体 Web 服务变更，跳过
    if [ -z "$SERVICES" ]; then
        log "未检测到 Web 服务相关变更，跳过部署 ✓"
        exit 0
    fi
fi

# 去重
SERVICES=$(echo "$SERVICES" | tr ' ' '\n' | sort -u | tr '\n' ' ' | xargs)

log "变更服务: $SERVICES"

# ---------- 3. 部署前资源检查 + 拉取外部镜像（禁止 2GB ECS 直接构建）----------
log "宿主机资源状态:"
free -m 2>/dev/null | awk 'NR==1 || NR==2 {print "  " $0}' || true
df -h / 2>/dev/null | awk 'NR==1 || NR==2 {print "  " $0}' || true

USE_GHCR=${USE_GHCR:-1}
TOTAL_MEM_MB=$(awk '/MemTotal/ {printf "%d", $2/1024}' /proc/meminfo 2>/dev/null || echo "0")
NEED_NGINX_RESTART=false

for SVC in $SERVICES; do
    if [ "$SVC" = "nginx-restart" ]; then
        NEED_NGINX_RESTART=true
        continue
    fi
    if [ "$USE_GHCR" = "1" ] && { [ "$SVC" = "backend" ] || [ "$SVC" = "admin-web" ] || [ "$SVC" = "website" ]; }; then
        log "拉取 $SVC 镜像 (USE_GHCR=1) ..."
        docker compose pull "$SVC" 2>&1 || err "$SVC 镜像拉取失败"
        log "$SVC 镜像拉取完成 ✓"
        continue
    fi
    if [ "$TOTAL_MEM_MB" -gt 0 ] && [ "$TOTAL_MEM_MB" -lt 2500 ] && [ "${ALLOW_LOCAL_BUILD:-0}" != "1" ]; then
        err "检测到宿主机内存仅 ${TOTAL_MEM_MB}MB，禁止在 ECS 直接执行 docker compose build $SVC（极易导致卡死）。请使用 CI/GHCR 镜像（USE_GHCR=1）或在本地构建后推送；如确需强行本机构建，请显式传 ALLOW_LOCAL_BUILD=1。"
    fi
    log "构建 $SVC ..."
    docker compose build "$SVC" 2>&1 || err "$SVC 构建失败"
    log "$SVC 构建完成 ✓"
done

# ---------- 4. 串行重启服务（避免多容器同时启动引发内存/CPU 峰值）----------
RESTART_LIST=""
for SVC in $SERVICES; do
    [ "$SVC" = "nginx-restart" ] && continue
    RESTART_LIST="$RESTART_LIST $SVC"
done

for SVC in $RESTART_LIST; do
    log "串行更新服务: $SVC ..."
    docker compose up -d --no-deps --no-build "$SVC" 2>&1
    if [ "$SVC" = "backend" ]; then
        log "等待 backend 健康就绪 ..."
        READY=0
        for _ in $(seq 1 20); do
            if curl -sf --max-time 2 "http://127.0.0.1:3001/api/health" >/dev/null 2>&1; then
                READY=1
                break
            fi
            sleep 2
        done
        if [ "$READY" = "1" ]; then
            log "backend 已就绪 ✓"
        else
            warn "backend 40s 内未返回 200 /api/health，请检查 docker compose logs backend"
        fi
    else
        sleep 2
    fi
done

if $NEED_NGINX_RESTART; then
    log "平滑重载 nginx ..."
    docker compose exec -T nginx nginx -t 2>&1 && docker compose exec -T nginx nginx -s reload 2>&1 || docker compose restart nginx 2>&1
fi

# 清理悬空镜像，防止低配 ECS 磁盘与缓存膨胀
docker image prune -f >/dev/null 2>&1 || true

# ---------- 5. 健康检查 ----------
log "等待服务启动 (8s) ..."
sleep 8

log "健康检查:"
check() {
    local name=$1 url=$2 expect=$3
    code=$(curl -sk -o /dev/null -w '%{http_code}' --max-time 5 "$url" 2>/dev/null || echo "000")
    if [ "$code" = "$expect" ]; then
        echo -e "  ${GREEN}✓${NC} $name -> $code"
    else
        echo -e "  ${RED}✗${NC} $name -> $code (期望 $expect)"
    fi
}

check "api.lunails.cn   " "https://api.lunails.cn/api/admin/feature-flags" "401"
check "admin.lunails.cn " "https://admin.lunails.cn/"                      "200"
check "lunails.cn       " "https://lunails.cn/"                            "200"

# ---------- 6. 容器状态 ----------
log "容器状态:"
docker compose ps --format 'table {{.Name}}\t{{.Status}}' 2>&1

echo ""
log "部署完成 ✓  ($TIMESTAMP)"
