import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as fs from 'fs';
import * as path from 'path';
import { AvatarUrlInterceptor } from './common/avatar-url.interceptor';
import { TRUSTED_PROXY_ADDRESSES } from './common/trusted-proxy';
import { GlobalExceptionsFilter } from './common/filters/global-exceptions.filter';
import { SystemErrorsService } from './system-errors/system-errors.service';

function getAllowedOrigins() {
  const configuredOrigins = process.env.CORS_ORIGINS?.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (configuredOrigins?.length) {
    return configuredOrigins;
  }

  if (process.env.NODE_ENV === 'production') {
    return false;
  }

  return [
    'http://localhost:5173',
    'http://localhost:5174',
    'http://localhost:5175',
    'http://localhost:5176',
    'http://localhost:5177',
    'http://localhost:5178',
    'http://localhost:5179',
    'http://localhost:5180',
    'http://localhost:3001',
    'http://localhost:3002',
    'http://localhost:3003',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:5174',
    'http://127.0.0.1:5175',
    'http://127.0.0.1:5176',
    'http://127.0.0.1:5177',
    'http://127.0.0.1:5178',
    'http://127.0.0.1:5179',
    'http://127.0.0.1:5180',
  ];
}

function shouldEnableSwagger() {
  return (
    process.env.ENABLE_SWAGGER === 'true' ||
    process.env.NODE_ENV !== 'production'
  );
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    rawBody: true,
  });
  const uploadsPath = path.resolve(process.cwd(), 'uploads');

  fs.mkdirSync(uploadsPath, { recursive: true });

  // Production traffic has exactly one private-network Nginx hop. Trust only
  // local/private proxy addresses so req.ip and the throttler use the real
  // client address without accepting forwarded headers from public peers.
  app.set('trust proxy', TRUSTED_PROXY_ADDRESSES);

  app.enableCors({
    origin: getAllowedOrigins(),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  });

  const demoBenchmarkAssetsPath = path.resolve(
    process.cwd(),
    'assets',
    'demo-benchmark',
  );
  if (fs.existsSync(demoBenchmarkAssetsPath)) {
    app.useStaticAssets(demoBenchmarkAssetsPath, {
      prefix: '/uploads/demo-benchmark/',
      maxAge: '30d',
    });
  }

  app.useStaticAssets(uploadsPath, {
    prefix: '/uploads/',
    maxAge: '30d',
  });

  // 提高 JSON 请求体上限至 2MB，支持批量同步 18+ 个含完整 SKILL.md 正文的技能包注册表
  app.useBodyParser('json', {
    limit: '2mb',
  });

  // 微信公众号消息推送使用 text/xml，需显式注册解析器，否则收不到消息体。
  app.useBodyParser('text', {
    type: ['text/xml', 'application/xml'],
  });

  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: false,
    }),
  );

  app.useGlobalInterceptors(new AvatarUrlInterceptor());

  const systemErrorsService = app.get(SystemErrorsService, { strict: false });
  app.useGlobalFilters(new GlobalExceptionsFilter(systemErrorsService));

  if (shouldEnableSwagger()) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('OnlyNail API')
      .setDescription('美甲预约平台接口文档')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);
  }

  if (process.env.NODE_ENV === 'production') {
    for (const envKey of ['UPLOAD_BASE_URL', 'WEBAPP_URL'] as const) {
      const val = process.env[envKey]?.trim();
      if (!val || val.includes('localhost') || val.includes('127.0.0.1')) {
        console.warn(
          `[StartupConfigWarning] 生产环境 ${envKey} 未配置或仍指向本机 (${val || 'empty'})，可能导致对外图片或确认链接不可访问`,
        );
      }
    }
  }

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
