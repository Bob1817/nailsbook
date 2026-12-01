import { Controller, Get, Header } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CaptchaService } from './captcha.service';

@ApiTags('公共-安全校验')
@Controller('public/captcha')
export class CaptchaController {
  constructor(private readonly captchaService: CaptchaService) {}

  @Get()
  @Throttle({ default: { ttl: 60000, limit: 30 } })
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate')
  @ApiOperation({ summary: '获取注册图形验证码（一次性，5 分钟有效）' })
  @ApiResponse({ status: 200, description: '返回 captchaId 与 SVG Data URI' })
  create() {
    return this.captchaService.generate();
  }
}
