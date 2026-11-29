import {
  Body,
  Delete,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiBody,
} from '@nestjs/swagger';
import { TechnicianJwtAuthGuard } from './technician-jwt-auth.guard';
import { TouristGuard, AllowTourist } from './tourist.guard';
import { TechnicianAuthService } from './technician-auth.service';
import { TechnicianLoginDto } from './dto/technician-login.dto';
import { TechnicianRegisterDto } from './dto/technician-register.dto';
import { CheckPhoneDto } from './dto/check-phone.dto';
import { UpdateTechnicianProfileDto } from './dto/update-technician-profile.dto';
import { UpdateTechnicianSelfStatusDto } from './dto/update-technician-status.dto';
import { UpdateTechnicianServiceTypeDto } from './dto/update-service-type.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { SetPasswordDto } from './dto/set-password.dto';
import { SetInitialPasswordDto } from './dto/set-initial-password.dto';
import { ForgotSendCodeDto, ForgotResetDto } from './dto/forgot-password.dto';
import { ConfirmQrLoginDto } from './dto/qr-login.dto';
import { RefreshTokenDto } from '../common/dto/refresh-token.dto';
import { RegisterDeviceTokenDto } from '../notifications/dto/register-device-token.dto';
import { PushService } from '../notifications/push.service';
import { ClientAuthService } from '../client-auth/client-auth.service';

@ApiTags('美甲师-认证')
@ApiBearerAuth()
@Controller('technician/auth')
export class TechnicianAuthController {
  constructor(
    private readonly technicianAuthService: TechnicianAuthService,
    private readonly pushService: PushService,
    private readonly clientAuthService: ClientAuthService,
  ) {}

  @Post('login')
  @Throttle({ default: { ttl: 60000, limit: 5 } })
  @ApiOperation({ summary: '美甲师登录' })
  @ApiBody({ type: TechnicianLoginDto })
  @ApiResponse({ status: 200, description: '登录成功，返回token' })
  @ApiResponse({ status: 400, description: '参数校验失败' })
  async login(@Body() body: TechnicianLoginDto) {
    return this.technicianAuthService.login(body.phone, body.password);
  }

  @Post('qr/create')
  @Throttle({ default: { ttl: 60000, limit: 20 } })
  @ApiOperation({ summary: '创建 PC 端扫码登录会话' })
  @ApiResponse({ status: 201, description: '返回二维码会话令牌与内容' })
  createQrSession() {
    return this.technicianAuthService.createQrSession();
  }

  @Get('qr/status')
  @Throttle({ default: { ttl: 60000, limit: 60 } })
  @ApiOperation({ summary: '轮询 PC 端扫码登录状态' })
  @ApiResponse({ status: 200, description: '返回扫码状态或登录令牌' })
  getQrSessionStatus(@Query('sceneToken') sceneToken: string) {
    return this.technicianAuthService.getQrSessionStatus(sceneToken);
  }

  @Post('qr/confirm')
  @UseGuards(TechnicianJwtAuthGuard, TouristGuard)
  @ApiOperation({ summary: '小程序端扫码/确认/取消 PC 端登录' })
  @ApiBody({ type: ConfirmQrLoginDto })
  @ApiResponse({ status: 201, description: '处理成功' })
  confirmQrSession(
    @Req() request: { user: { technicianId: number } },
    @Body() body: ConfirmQrLoginDto,
  ) {
    return this.technicianAuthService.confirmQrSession(
      request.user.technicianId,
      body.sceneToken,
      body.action,
    );
  }

  @Post('forgot-password/send-code')
  @Throttle({ default: { ttl: 60000, limit: 3 } })
  @ApiOperation({ summary: '忘记密码：发送短信验证码' })
  @ApiBody({ type: ForgotSendCodeDto })
  @ApiResponse({ status: 200, description: '已发送（无论手机号是否注册均返回成功）' })
  async sendResetCode(@Body() body: ForgotSendCodeDto) {
    return this.technicianAuthService.sendResetCode(body.phone);
  }

  @Post('forgot-password/reset')
  @Throttle({ default: { ttl: 60000, limit: 5 } })
  @ApiOperation({ summary: '忘记密码：校验验证码并重置密码' })
  @ApiBody({ type: ForgotResetDto })
  @ApiResponse({ status: 200, description: '重置成功' })
  @ApiResponse({ status: 400, description: '验证码错误/过期或新密码不合规' })
  async resetPasswordByCode(@Body() body: ForgotResetDto) {
    return this.technicianAuthService.resetPasswordByCode(
      body.phone,
      body.code,
      body.newPassword,
    );
  }

  @Post('refresh')
  @Throttle({ default: { ttl: 60000, limit: 10 } })
  @ApiOperation({ summary: '刷新令牌' })
  @ApiBody({ type: RefreshTokenDto })
  @ApiResponse({ status: 200, description: '返回新的访问令牌和刷新令牌' })
  @ApiResponse({ status: 401, description: '刷新令牌无效或已过期' })
  async refresh(@Body() body: RefreshTokenDto) {
    return this.technicianAuthService.refreshAccessToken(body.refreshToken);
  }

  @Post('switch-to-client')
  @UseGuards(TechnicianJwtAuthGuard, TouristGuard)
  @ApiOperation({ summary: '将当前美甲师账号切换到同手机号客户身份' })
  async switchToClient(
    @Req() request: { user: { technicianId: number } },
  ) {
    return this.clientAuthService.loginAsClientForTechnician(
      request.user.technicianId,
    );
  }

  @Post('check-phone')
  @Throttle({ default: { ttl: 60000, limit: 10 } })
  @ApiOperation({ summary: '检查手机号是否已注册' })
  @ApiBody({ type: CheckPhoneDto })
  @ApiResponse({ status: 200, description: '返回 { exists: boolean }' })
  async checkPhone(@Body() body: CheckPhoneDto) {
    return this.technicianAuthService.checkPhone(body.phone);
  }

  @Post('set-initial-password')
  @Throttle({ default: { ttl: 60000, limit: 5 } })
  @ApiOperation({ summary: '首次登录设置密码（短信验证后设置并自动登录）' })
  @ApiBody({ type: SetInitialPasswordDto })
  @ApiResponse({ status: 201, description: '密码设置成功，返回 token（自动登录）' })
  @ApiResponse({ status: 400, description: '手机号未注册或账号已设置密码' })
  async setInitialPassword(@Body() body: SetInitialPasswordDto) {
    return this.technicianAuthService.setInitialPassword(
      body.phone,
      body.code,
      body.newPassword,
    );
  }

  @Post('set-initial-password/send-code')
  @Throttle({ default: { ttl: 60000, limit: 3 } })
  @ApiOperation({ summary: '首次登录设置密码：发送短信验证码' })
  @ApiBody({ type: ForgotSendCodeDto })
  @ApiResponse({ status: 200, description: '已发送（统一响应）' })
  async sendInitialPasswordCode(@Body() body: ForgotSendCodeDto) {
    return this.technicianAuthService.sendInitialPasswordCode(body.phone);
  }

  @Post('register/send-code')
  @Throttle({ default: { ttl: 60000, limit: 3 } })
  @ApiOperation({ summary: '美甲师网页自助注册：发送短信验证码' })
  @ApiBody({ type: ForgotSendCodeDto })
  @ApiResponse({ status: 200, description: '已发送（统一响应）' })
  async sendRegisterCode(@Body() body: ForgotSendCodeDto) {
    return this.technicianAuthService.sendRegisterCode(body.phone);
  }

  @Post('register')
  @Throttle({ default: { ttl: 60000, limit: 5 } })
  @ApiOperation({ summary: '美甲师注册（支持免邀请码自助注册或邀请密钥注册）' })
  @ApiBody({ type: TechnicianRegisterDto })
  @ApiResponse({ status: 201, description: '注册成功，返回 token' })
  @ApiResponse({ status: 400, description: '验证码或密钥无效' })
  @ApiResponse({ status: 409, description: '手机号已注册' })
  async register(@Body() body: TechnicianRegisterDto) {
    return this.technicianAuthService.register(body);
  }

  @Get('me')
  @UseGuards(TechnicianJwtAuthGuard, TouristGuard)
  @ApiOperation({ summary: '获取当前美甲师信息' })
  @ApiResponse({ status: 200, description: '返回美甲师资料' })
  @ApiResponse({ status: 401, description: '未授权' })
  async me(@Req() request: { user: { technicianId: number } }) {
    return this.technicianAuthService.getProfile(request.user.technicianId);
  }

  @AllowTourist()
  @Post('device-token')
  @UseGuards(TechnicianJwtAuthGuard, TouristGuard)
  @ApiOperation({ summary: '上报设备推送 token' })
  @ApiResponse({ status: 201, description: 'token 已记录' })
  @ApiResponse({ status: 401, description: '未授权' })
  async registerDeviceToken(
    @Req() request: { user: { technicianId: number } },
    @Body() dto: RegisterDeviceTokenDto,
  ) {
    await this.pushService.registerToken({
      role: 'technician',
      technicianId: request.user.technicianId,
      token: dto.token,
      platform: dto.platform,
    });
    return { success: true };
  }

  @Delete('device-token')
  @UseGuards(TechnicianJwtAuthGuard, TouristGuard)
  @ApiOperation({ summary: '解绑当前账号的设备推送 token' })
  @ApiResponse({ status: 200, description: 'token 已解绑' })
  @ApiResponse({ status: 401, description: '未授权' })
  async unregisterDeviceToken(
    @Req() request: { user: { technicianId: number } },
    @Body() dto: RegisterDeviceTokenDto,
  ) {
    await this.pushService.unregisterToken({
      role: 'technician',
      technicianId: request.user.technicianId,
      token: dto.token,
      platform: dto.platform,
    });
    return { success: true };
  }

  @Patch('status')
  @UseGuards(TechnicianJwtAuthGuard, TouristGuard)
  @ApiOperation({ summary: '更新美甲师状态' })
  @ApiBody({ type: UpdateTechnicianSelfStatusDto })
  @ApiResponse({ status: 200, description: '状态更新成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  async updateStatus(
    @Req() request: { user: { technicianId: number } },
    @Body() body: UpdateTechnicianSelfStatusDto,
  ) {
    return this.technicianAuthService.updateStatus(
      request.user.technicianId,
      body.status,
      { homeService: body.homeService, shopService: body.shopService },
    );
  }

  @AllowTourist()
  @Patch('profile')
  @UseGuards(TechnicianJwtAuthGuard, TouristGuard)
  @ApiOperation({ summary: '更新美甲师资料' })
  @ApiBody({ type: UpdateTechnicianProfileDto })
  @ApiResponse({ status: 200, description: '资料更新成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  async updateProfile(
    @Req() request: { user: { technicianId: number } },
    @Body() body: UpdateTechnicianProfileDto,
  ) {
    return this.technicianAuthService.updateProfile(
      request.user.technicianId,
      body,
    );
  }

  @Patch('password')
  @UseGuards(TechnicianJwtAuthGuard, TouristGuard)
  @ApiOperation({ summary: '修改密码' })
  @ApiBody({ type: ChangePasswordDto })
  @ApiResponse({ status: 200, description: '密码修改成功' })
  @ApiResponse({ status: 400, description: '当前密码不正确或新密码不合规' })
  @ApiResponse({ status: 401, description: '未授权' })
  async changePassword(
    @Req() request: { user: { technicianId: number } },
    @Body() body: ChangePasswordDto,
  ) {
    return this.technicianAuthService.changePassword(
      request.user.technicianId,
      body.oldPassword,
      body.newPassword,
    );
  }

  @AllowTourist()
  @Post('set-password')
  @UseGuards(TechnicianJwtAuthGuard, TouristGuard)
  @ApiOperation({ summary: '首次登录设置密码' })
  @ApiBody({ type: SetPasswordDto })
  @ApiResponse({ status: 200, description: '密码设置成功，返回新 token' })
  @ApiResponse({ status: 401, description: '未授权' })
  async setPassword(
    @Req() request: { user: { technicianId: number } },
    @Body() body: SetPasswordDto,
  ) {
    return this.technicianAuthService.setPassword(
      request.user.technicianId,
      body.newPassword,
    );
  }

  @AllowTourist()
  @Patch('service-type')
  @UseGuards(TechnicianJwtAuthGuard, TouristGuard)
  @ApiOperation({ summary: '更新服务类型' })
  @ApiBody({ type: UpdateTechnicianServiceTypeDto })
  @ApiResponse({ status: 200, description: '服务类型更新成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  async updateServiceType(
    @Req() request: { user: { technicianId: number } },
    @Body() body: UpdateTechnicianServiceTypeDto,
  ) {
    return this.technicianAuthService.updateServiceType(
      request.user.technicianId,
      body,
    );
  }

  // ── 客户绑定申请审批 ──

  @Get('binding-applications')
  @UseGuards(TechnicianJwtAuthGuard, TouristGuard)
  @ApiOperation({ summary: '待审批的客户绑定申请列表' })
  @ApiResponse({ status: 200, description: '返回待审批申请' })
  async listBindingApplications(
    @Req() request: { user: { technicianId: number } },
  ) {
    return this.clientAuthService.listPendingBindingApplications(
      request.user.technicianId,
    );
  }

  @Post('binding-applications/:id/approve')
  @UseGuards(TechnicianJwtAuthGuard, TouristGuard)
  @ApiOperation({ summary: '通过绑定申请' })
  @ApiResponse({ status: 201, description: '已通过' })
  async approveBindingApplication(
    @Req() request: { user: { technicianId: number } },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.clientAuthService.approveBindingApplication(
      request.user.technicianId,
      id,
    );
  }

  @Post('binding-applications/:id/reject')
  @UseGuards(TechnicianJwtAuthGuard, TouristGuard)
  @ApiOperation({ summary: '拒绝绑定申请' })
  @ApiResponse({ status: 201, description: '已拒绝' })
  async rejectBindingApplication(
    @Req() request: { user: { technicianId: number } },
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { reason?: string },
  ) {
    return this.clientAuthService.rejectBindingApplication(
      request.user.technicianId,
      id,
      body?.reason,
    );
  }
}
