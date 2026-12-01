import { Global, Module } from '@nestjs/common';
import { PushModule } from '../../notifications/push.module';
import { CaptchaController } from './captcha.controller';
import { CaptchaService } from './captcha.service';
import { LoginGuardService } from './login-guard.service';

@Global()
@Module({
  imports: [PushModule],
  controllers: [CaptchaController],
  providers: [LoginGuardService, CaptchaService],
  exports: [LoginGuardService, CaptchaService],
})
export class SecurityModule {}
