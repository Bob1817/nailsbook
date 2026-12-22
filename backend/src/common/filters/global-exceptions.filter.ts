import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { SystemErrorsService } from '../../system-errors/system-errors.service';

@Catch()
export class GlobalExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionsFilter.name);

  constructor(private readonly systemErrorsService?: SystemErrorsService) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const message =
      exception instanceof HttpException
        ? exception.getResponse()
        : exception instanceof Error
          ? exception.message
          : 'Internal server error';

    const extractedMessage =
      typeof message === 'object' && message !== null && 'message' in (message as Record<string, unknown>)
        ? String((message as Record<string, unknown>).message)
        : typeof message === 'object' && message !== null
          ? JSON.stringify(message)
          : String(message);

    const isApiRouteMissing404 =
      status === HttpStatus.NOT_FOUND &&
      typeof request.url === 'string' &&
      request.url.startsWith('/api/') &&
      /^Cannot\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s+\/api\//i.test(extractedMessage);

    // 仅对已通过鉴权或携带标准三段式 Bearer JWT、且非明显扫描探测路径的 /api/* 404 记录为前后端版本错位告警；
    // 不再信任可被外部扫描器轻易伪造的 Referer / Origin / User-Agent，避免刷爆 P0 监控和钉钉通知
    const normalizedPath = String(request.url || '').split('?')[0].toLowerCase();
    const isScannerProbePath =
      /\/(?:\.env|\.git|wp-login|wp-admin|phpmyadmin|actuator|swagger|v2\/api-docs|v3\/api-docs|config\.(?:js|json|ya?ml)|env\.js)(?:\/|$)/i.test(
        normalizedPath,
      ) ||
      /\.(?:env|php|asp|aspx|jsp|cgi|sql|bak|old|zip|tar|gz|js|json|xml|ya?ml|ini|conf|log|txt|map)$/i.test(
        normalizedPath,
      ) ||
      /^\/api\/(?:admin|client|technician|public)\/?$/i.test(normalizedPath);

    const authHeader = String(request.headers.authorization || '').trim();
    const hasValidBearerJwtFormat =
      /^Bearer\s+[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/i.test(authHeader);
    const hasAuthenticatedContext =
      Boolean((request as any).user) || hasValidBearerJwtFormat;

    const shouldRecordRouteMissing404 =
      isApiRouteMissing404 && !isScannerProbePath && hasAuthenticatedContext;

    if (isApiRouteMissing404 && !shouldRecordRouteMissing404) {
      this.logger.warn(
        `[404 Scanner Ignored] ${request.method} ${request.url} ip=${request.ip || '-'}`,
      );
    }

    // 记录并告警 500 级严重异常、未捕获运行时错误，以及自有端/登录态触发的 /api/* 路由缺失 404
    if (status >= HttpStatus.INTERNAL_SERVER_ERROR || shouldRecordRouteMissing404) {
      const stack = exception instanceof Error ? exception.stack : undefined;
      const errorMsg = extractedMessage;

      this.logger.error(
        `[${shouldRecordRouteMissing404 ? '404 Route Missing' : '500 Server Error'}] ${request.method} ${request.url} - ${errorMsg}`,
        stack,
      );

      if (this.systemErrorsService) {
        this.systemErrorsService
          .recordError(
            {
              source: 'backend',
              errorType: shouldRecordRouteMissing404 ? 'api_route_missing' : 'http_500',
              message: errorMsg,
              stack,
              route: request.url,
              method: request.method,
              statusCode: status,
              userRole: (request as any).user?.role || undefined,
              userId:
                (request as any).user?.id ||
                (request as any).user?.technicianId ||
                (request as any).user?.clientUserId ||
                undefined,
              deviceInfo: request.headers['user-agent']
                ? JSON.stringify({ userAgent: request.headers['user-agent'] })
                : undefined,
            },
            request.ip,
          )
          .catch(() => {});
      }
    }

    if (!response.headersSent) {
      if (exception instanceof HttpException) {
        response.status(status).json(exception.getResponse());
      } else {
        response.status(status).json({
          statusCode: status,
          message: '服务器遇到异常，已自动记录并通知管理员处理',
          timestamp: new Date().toISOString(),
          path: request.url,
        });
      }
    }
  }
}
