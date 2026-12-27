export type ErrorCategory =
  | 'database'
  | 'server'
  | 'backend'
  | 'frontend'
  | 'other';

export type ErrorPriority = 'P0' | 'P1' | 'P2' | 'P3';

export interface ErrorClassification {
  category: ErrorCategory;
  categoryLabel: string;
  fixAction: string;
  fixHint: string;
  priority: ErrorPriority;
  priorityLabel: string;
  urgencyNote: string;
}

export interface ErrorLike {
  source?: string | null;
  errorType?: string | null;
  message?: string | null;
  stack?: string | null;
  route?: string | null;
  statusCode?: number | null;
  userId?: number | null;
  userRole?: string | null;
  impactedUsersCount?: number | null;
}

const CATEGORY_META: Record<
  ErrorCategory,
  { categoryLabel: string; fixAction: string; fixHint: string }
> = {
  database: {
    categoryLabel: '数据库错误',
    fixAction: '数据库修复',
    fixHint: '检查 Prisma Schema、数据库迁移脚本、字段约束或 SQLite 并发锁',
  },
  server: {
    categoryLabel: '服务器/网关错误',
    fixAction: '服务器重启 / 检查容器与网关',
    fixHint: '登录 ECS 检查 Docker 容器状态、内存占用与 Nginx 上游配置，必要时重启服务',
  },
  backend: {
    categoryLabel: '后台错误',
    fixAction: '后端代码修复',
    fixHint: '排查 backend/ 接口异常与服务日志，修复后重新构建镜像并部署至 ECS',
  },
  frontend: {
    categoryLabel: '前端错误',
    fixAction: '前端代码修复',
    fixHint: '排查 client-wxapp/ 或 admin-frontend/ 异常堆栈，修复后重新上传发布',
  },
  other: {
    categoryLabel: '系统环境提示',
    fixAction: '兼容排查 / 观察忽略',
    fixHint: '多为旧版路由兜底或微信基础库受限环境提示，确认无阻断后可标记完成',
  },
};

const PRIORITY_META: Record<
  ErrorPriority,
  { priorityLabel: string; urgencyNote: string }
> = {
  P0: {
    priorityLabel: 'P0 · 必须马上修复',
    urgencyNote: '直接阻断核心业务或导致服务不可用，必须立即处理',
  },
  P1: {
    priorityLabel: 'P1 · 紧急修复',
    urgencyNote: '影响核心功能或接口稳定性，需在当班/当日内优先修复',
  },
  P2: {
    priorityLabel: 'P2 · 排期修复',
    urgencyNote: '局部非阻断异常或偶发失败，可纳入近期迭代修复',
  },
  P3: {
    priorityLabel: 'P3 · 低优先级观察',
    urgencyNote: '历史链接兜底或环境兼容提示，暂不影响项目核心使用',
  },
};

export function classifySystemError(
  error: ErrorLike,
  occurrenceCount = 1,
): ErrorClassification {
  const source = String(error.source || '').toLowerCase();
  const errorType = String(error.errorType || '').toLowerCase();
  const message = String(error.message || '');
  const stack = String(error.stack || '');
  const route = String(error.route || '');
  const statusCode = Number(error.statusCode || 0);
  const haystack = `${message}\n${stack}\n${route}`.toLowerCase();

  const isResourceLoadError = errorType === 'resource_error';
  const isApiRouteMissing =
    errorType === 'api_route_missing' ||
    (statusCode === 404 &&
      /^cannot\s+(get|post|put|patch|delete|head|options)\s+\/api\//i.test(
        message.trim(),
      ));
  const hasLoggedInUser =
    error.userId != null ||
    Boolean(error.userRole && error.userRole !== 'guest') ||
    Number(error.impactedUsersCount || 0) > 0;
  const normalizedRoutePath = route.split('?')[0].toLowerCase();
  const isScannerProbeRoute =
    /(?:^|\/)\.(?:env|git|htaccess|ds_store)/i.test(normalizedRoutePath) ||
    /\.(?:js|json|map|php|asp|aspx|jsp|xml|yml|yaml|bak|sql|zip|tar|gz|txt|ini|conf|log)$/i.test(
      normalizedRoutePath,
    ) ||
    /^\/api\/(?:admin|client|technician|public)\/?$/i.test(normalizedRoutePath);
  // 后端侧未登录访客触发的 /api/* 404（无论重复扫多少次）或典型敏感文件探测路径，一律归类为外部扫描，不升为 P0
  const isLikelyExternalRouteProbe =
    isApiRouteMissing &&
    (isScannerProbeRoute || (source === 'backend' && !hasLoggedInUser));

  const isClientNetworkError =
    !statusCode &&
    !isResourceLoadError &&
    (errorType === 'network_error' ||
      errorType === 'api_network_error' ||
      /request:fail\s*(timeout|time out|errcode|abort|net::|ssl|unable to resolve|failed)/i.test(
        message,
      ));

  let category: ErrorCategory = 'frontend';

  if (
    /prisma|sqlite|sql\b|p20\d{2}|unique constraint|foreign key|database|deadlock|readonly database/.test(
      haystack,
    )
  ) {
    category = 'database';
  } else if (isClientNetworkError) {
    category = 'other';
  } else if (
    statusCode === 502 ||
    statusCode === 503 ||
    statusCode === 504 ||
    /http 50[234]|bad gateway|gateway timeout|econnrefused|etimedout|enotfound|socket hang up|out of memory|\boom\b/.test(
      haystack,
    )
  ) {
    category = 'server';
  } else if (isLikelyExternalRouteProbe) {
    category = 'other';
  } else if (
    isApiRouteMissing ||
    source === 'backend' ||
    statusCode >= 500 ||
    errorType === 'api_500' ||
    /http 5\d\d|internal server error|nestjs|typeerror.*service\.ts/.test(
      haystack,
    )
  ) {
    category = 'backend';
  } else if (
    /wx:\/\/not-found|not-found/.test(haystack) &&
    errorType === 'js_error'
  ) {
    category = 'other';
  } else {
    category = 'frontend';
  }

  const isCoreFlow =
    /\/orders|\/payments|\/auth|\/wechat-auth|\/client-auth|\/technician-auth|\/bookings|\/subscriptions|pages\/login|pages\/register|pages\/client\/create-order|pages\/client\/quote-confirm|pages\/technician\/create-order|pages\/technician\/subscription/.test(
      haystack,
    );

  let priority: ErrorPriority = 'P2';
  const isImageResourceError =
    isResourceLoadError &&
    /\[img\]|\.(?:webp|png|jpe?g|gif|svg|ico|avif)\b/i.test(message);
  const resourceHostMatch = isResourceLoadError
    ? message.match(/https?:\/\/([^/\s]+)/i)
    : null;
  const isThirdPartyResourceError = Boolean(
    resourceHostMatch &&
      !/(?:^|\.)(?:lunails\.cn|onlynail\.(?:cn|com)|localhost|127\.0\.0\.1)(?::\d+)?$/i.test(
        resourceHostMatch[1],
      ),
  );

  if (isLikelyExternalRouteProbe || isThirdPartyResourceError) {
    priority = 'P3';
  } else if (isApiRouteMissing) {
    priority = 'P0';
  } else if (isImageResourceError) {
    // 单次访客侧图片加载失败多为弱网、切页中止或旧内核不兼容，重复爆发再升为 P1/P0
    priority =
      occurrenceCount >= 5 ? 'P0' : occurrenceCount >= 3 ? 'P1' : 'P2';
  } else if (isResourceLoadError) {
    priority = occurrenceCount >= 5 ? 'P0' : 'P1';
  } else if (isClientNetworkError) {
    // 终端偶发弱网/超时不直接标为 P0；仅当高频集中爆发时升级优先级
    priority =
      occurrenceCount >= 10 ? 'P1' : occurrenceCount >= 3 ? 'P2' : 'P3';
  } else if (category === 'other') {
    priority = 'P3';
  } else if (
    category === 'database' ||
    category === 'server' ||
    isCoreFlow ||
    occurrenceCount >= 5
  ) {
    priority = 'P0';
  } else if (
    category === 'backend' ||
    statusCode >= 500 ||
    /onlaunch|appservice\.app\.js|getupdatemanager/.test(haystack) ||
    occurrenceCount >= 3
  ) {
    priority = 'P1';
  } else if (errorType === 'unhandled_rejection' || errorType === 'api_network_error') {
    priority = 'P2';
  }

  return {
    category,
    ...CATEGORY_META[category],
    ...(isLikelyExternalRouteProbe
      ? {
          categoryLabel: '疑似外部扫描/非法路径探测',
          fixAction: '观察忽略（外部探测）',
          fixHint:
            '未登录访客偶发请求不存在的 /api/* 路径或错用请求方法（如 GET 访问 POST 接口），多为外部爬虫/扫描器探测，不影响正常用户',
        }
      : isApiRouteMissing
      ? {
          categoryLabel: '接口路由缺失（前后端版本错位）',
          fixAction: '立即核对并更新 ECS 后端镜像版本',
          fixHint:
            '客户端请求了后端不存在的 /api/* 路由，通常为新版小程序/前端已发布但 ECS 后端仍为旧镜像，请立即更新后端并重启 Nginx',
        }
      : isThirdPartyResourceError
        ? {
            categoryLabel: '第三方浏览器/插件注入资源失败',
            fixAction: '观察忽略（非本站资源）',
            fixHint:
              '该资源域名不属于本站，通常为手机内置浏览器（如抖音/荣耀等）或浏览器插件注入的第三方脚本加载失败，不影响本站功能',
          }
      : isResourceLoadError
        ? {
            categoryLabel: '静态资源/图片加载失败',
            fixAction: '检查静态资源路径、Nginx 配置与镜像构建产物',
            fixHint:
              '请核对 website/public 或上传目录中对应图片/资源是否存在、Nginx 是否返回 404/正确 MIME，以及容器镜像是否为最新版本',
          }
        : isClientNetworkError
          ? {
              categoryLabel: '终端网络/超时',
              fixAction: '核查并发请求与弱网重试',
              fixHint:
                '多为用户侧瞬时弱网、切后台或请求并发排队导致的超时；偶发可观察，高频爆发时请排查后端响应耗时与入口并发数',
            }
          : {}),
    priority,
    ...PRIORITY_META[priority],
  };
}

export function buildErrorFingerprint(error: ErrorLike): string {
  const { category } = classifySystemError(error, 1);
  const source = String(error.source || 'unknown').toLowerCase();
  const errorType = String(error.errorType || 'unknown').toLowerCase();
  const rawRoute = String(error.route || '').split('?')[0].trim();
  const normalizedRoute = rawRoute.replace(/\/\d+(?=\/|$)/g, '/:id');
  const rawMsg = String(error.message || '')
    .replace(/\s+/g, ' ')
    .replace(/\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}[^\s]*/g, '<ts>')
    .replace(/#\d+/g, '#:id')
    .trim()
    .slice(0, 120);

  return `${category}|${source}|${errorType}|${normalizedRoute}|${rawMsg}`;
}
