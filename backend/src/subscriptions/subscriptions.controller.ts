import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBody,
  ApiProperty,
  ApiPropertyOptional,
} from '@nestjs/swagger';
import {
  SubscriptionsService,
  CreateSubscriptionPlanDto,
  UpdateTechnicianSubscriptionDto,
  RedeemSubscriptionCodeDto,
  CreateRedeemCodesDto,
} from './subscriptions.service';
import { PaymentsService } from '../payments/payments.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TechnicianJwtAuthGuard } from '../technician-auth/technician-jwt-auth.guard';
import { TouristGuard } from '../technician-auth/tourist.guard';
import { Permissions } from '../auth/permission.decorator';
import { OperationLog } from '../auth/operation-log.decorator';
import {
  assertMiniProgramFeatureDisabled,
  isMiniProgramLaunchMode,
} from '../common/miniprogram-launch-mode';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ALLOWED_DURATION_MONTHS } from './subscription-pricing.util';

export class CreateSubscriptionPaymentDto {
  @ApiProperty({ description: '套餐代码', example: 'starter' })
  @IsString()
  @IsNotEmpty()
  planCode: string;

  @ApiPropertyOptional({
    description: '购买月数（仅按月套餐支持，固定 1 / 3 / 6 / 12 个月）',
    enum: [1, 3, 6, 12],
    default: 1,
  })
  @IsOptional()
  @IsInt()
  @IsIn([...ALLOWED_DURATION_MONTHS])
  durationMonths?: number;

  @ApiPropertyOptional({ description: '幂等键' })
  @IsOptional()
  @IsString()
  idempotencyKey?: string;

  @ApiPropertyOptional({ description: '微信登录code，用于换取openId' })
  @IsOptional()
  @IsString()
  code?: string;

  @ApiPropertyOptional({
    description: '微信支付下单模式：jsapi（小程序）或 native（网页扫码）',
    enum: ['jsapi', 'native'],
    default: 'jsapi',
  })
  @IsOptional()
  @IsIn(['jsapi', 'native'])
  tradeType?: 'jsapi' | 'native';
}

export class ConfirmMockSubscriptionPaymentDto {
  @ApiProperty({ description: '支付单号' })
  @IsString()
  @IsNotEmpty()
  paymentNo: string;
}

export class VerifyAppleSubscriptionDto {
  @ApiPropertyOptional({ description: '套餐代码（可选，可由 productId 自动解析）' })
  @IsOptional()
  @IsString()
  planCode?: string;

  @ApiProperty({ description: 'Apple App Store 商品 ID' })
  @IsString()
  @IsNotEmpty()
  productId: string;

  @ApiProperty({ description: 'StoreKit 2 交易 ID' })
  @IsString()
  @IsNotEmpty()
  transactionId: string;

  @ApiPropertyOptional({ description: '原始交易 ID' })
  @IsOptional()
  @IsString()
  originalTransactionId?: string;

  @ApiPropertyOptional({ description: 'StoreKit 2 JWS 交易凭证' })
  @IsOptional()
  @IsString()
  jwsRepresentation?: string;

  @ApiPropertyOptional({ description: '购买时间（ISO 或时间戳）' })
  @IsOptional()
  purchaseDate?: string | number;

  @ApiPropertyOptional({ description: '到期时间（ISO 或时间戳）' })
  @IsOptional()
  expiresDate?: string | number;

  @ApiPropertyOptional({ description: '环境：Xcode / Sandbox / Production' })
  @IsOptional()
  @IsString()
  environment?: string;

  @ApiPropertyOptional({ description: '是否为恢复购买同步' })
  @IsOptional()
  isRestore?: boolean;
}

export class CreatePublicSubscriptionOrderDto {
  @ApiProperty({ description: '套餐代码', example: 'pro' })
  @IsString()
  @IsNotEmpty()
  planCode: string;

  @ApiProperty({ description: '小程序绑定手机号（11位）', example: '13800138000' })
  @IsString()
  @IsNotEmpty()
  phone: string;

  @ApiProperty({ description: '确认手机号（需与 phone 一致）', example: '13800138000' })
  @IsString()
  @IsNotEmpty()
  confirmPhone: string;

  @ApiPropertyOptional({
    description: '购买月数（仅按月套餐支持，固定 1 / 3 / 6 / 12 个月）',
    enum: [1, 3, 6, 12],
    default: 1,
  })
  @IsOptional()
  @IsInt()
  @IsIn([...ALLOWED_DURATION_MONTHS])
  durationMonths?: number;

  @ApiPropertyOptional({
    description: '微信支付下单模式：native（电脑/兜底扫码）或 h5（手机浏览器直跳）',
    enum: ['native', 'h5'],
    default: 'native',
  })
  @IsOptional()
  @IsIn(['native', 'h5'])
  tradeType?: 'native' | 'h5';
}

export class ConfirmMockPublicSubscriptionDto {
  @ApiProperty({ description: '下单手机号' })
  @IsString()
  @IsNotEmpty()
  phone: string;
}

@ApiTags('公共-版本与价格')
@Controller('public/subscription-plans')
export class PublicSubscriptionPlansController {
  constructor(
    private readonly subscriptionsService: SubscriptionsService,
    private readonly paymentsService: PaymentsService,
  ) {}

  @Get()
  @ApiOperation({ summary: '公开获取当前生效的订阅套餐列表（供官网与公开页面展示）' })
  @ApiResponse({ status: 200, description: '返回与超管后台配置一致的生效套餐列表' })
  findPublicPlans() {
    return this.subscriptionsService.findPlans(true);
  }

  @Post('orders')
  @ApiOperation({
    summary: '官网创建微信小程序套餐微信支付订单（按手机号匹配美甲师账号）',
  })
  @ApiBody({ type: CreatePublicSubscriptionOrderDto })
  createPublicOrder(
    @Body() dto: CreatePublicSubscriptionOrderDto,
    @Req() req: { headers?: Record<string, string | string[] | undefined>; ip?: string },
  ) {
    const forwarded = req.headers?.['x-forwarded-for'];
    const clientIp = Array.isArray(forwarded)
      ? forwarded[0]
      : typeof forwarded === 'string'
        ? forwarded.split(',')[0].trim()
        : req.ip || '127.0.0.1';
    return this.paymentsService.createPublicSubscriptionPaymentByPhone({
      planCode: dto.planCode,
      phone: dto.phone,
      confirmPhone: dto.confirmPhone,
      durationMonths: dto.durationMonths,
      tradeType: dto.tradeType,
      clientIp,
    });
  }

  @Get('orders/:paymentNo/status')
  @ApiOperation({
    summary: '轮询官网小程序订阅订单支付状态（支付成功后自动更新对应手机号美甲师套餐）',
  })
  getPublicOrderStatus(
    @Param('paymentNo') paymentNo: string,
    @Query('phone') phone: string,
  ) {
    return this.paymentsService.getPublicSubscriptionPaymentStatusByPhone(
      paymentNo,
      phone,
    );
  }

  @Post('orders/:paymentNo/mock-confirm')
  @ApiOperation({ summary: '开发环境模拟确认官网小程序订阅支付' })
  @ApiBody({ type: ConfirmMockPublicSubscriptionDto })
  confirmMockPublicOrder(
    @Param('paymentNo') paymentNo: string,
    @Body() dto: ConfirmMockPublicSubscriptionDto,
  ) {
    return this.paymentsService.confirmMockPublicSubscriptionPaymentByPhone(
      paymentNo,
      dto.phone,
    );
  }
}

@Controller('technician/subscriptions')
@UseGuards(TechnicianJwtAuthGuard, TouristGuard)
export class TechnicianSubscriptionsPublicController {
  constructor(
    private readonly subscriptionsService: SubscriptionsService,
    private readonly paymentsService: PaymentsService,
  ) {}

  @Get('plans')
  @ApiOperation({ summary: '获取订阅套餐列表' })
  @ApiResponse({ status: 200, description: '返回套餐列表' })
  findPlans(@Req() request: { user: { technicianId: number } }) {
    return this.subscriptionsService.findPlans(true, request.user.technicianId);
  }

  @Get('current')
  @ApiOperation({ summary: '获取当前美甲师订阅、权益、用量和额度状态' })
  current(@Req() request: { user: { technicianId: number } }) {
    return this.subscriptionsService.getCurrentForTechnician(
      request.user.technicianId,
    );
  }

  @Post('pay')
  @ApiOperation({ summary: '创建订阅微信支付预下单' })
  @ApiBody({ type: CreateSubscriptionPaymentDto })
  createPayment(
    @Req() request: { user: { technicianId: number } },
    @Body() dto: CreateSubscriptionPaymentDto,
  ) {
    return this.paymentsService.createSubscriptionPayment(
      request.user.technicianId,
      dto.planCode,
      dto.idempotencyKey,
      dto.code,
      dto.durationMonths,
      dto.tradeType,
    );
  }

  // 临时禁用：当前实现仅解码 JWS、未向 Apple 验签，可被伪造交易免费开通订阅。
  // 接入 App Store Server API 验签后再恢复此路由。
  // @Post('apple/verify')
  @ApiOperation({ summary: '核验 Apple StoreKit 2 订阅交易并同步美甲师订阅权益' })
  @ApiBody({ type: VerifyAppleSubscriptionDto })
  async verifyAppleSubscription(
    @Req() request: { user: { technicianId: number } },
    @Body() dto: VerifyAppleSubscriptionDto,
  ) {
    const result = await this.paymentsService.verifyAppleSubscription(
      request.user.technicianId,
      dto,
    );
    const subscription = await this.subscriptionsService.getCurrentForTechnician(
      request.user.technicianId,
    );
    return { ...result, subscription };
  }

  @Post('confirm-mock')
  @ApiOperation({ summary: '确认模拟订阅支付（仅限非生产 mock 模式）' })
  @ApiBody({ type: ConfirmMockSubscriptionPaymentDto })
  confirmMock(
    @Req() request: { user: { technicianId: number } },
    @Body() dto: ConfirmMockSubscriptionPaymentDto,
  ) {
    return this.paymentsService.confirmMockSubscriptionPayment(
      request.user.technicianId,
      dto.paymentNo,
    );
  }

  @Get('payments/:paymentNo/status')
  @ApiOperation({ summary: '查询订阅支付单结果（待确认时主动向微信支付查单核验）' })
  paymentStatus(
    @Req() request: { user: { technicianId: number } },
    @Param('paymentNo') paymentNo: string,
  ) {
    return this.paymentsService.getSubscriptionPaymentStatus(
      request.user.technicianId,
      paymentNo,
    );
  }

  @Post('payments/:paymentNo/cancel')
  @ApiOperation({ summary: '用户取消微信支付收银台后同步关闭待支付单' })
  cancelPayment(
    @Req() request: { user: { technicianId: number } },
    @Param('paymentNo') paymentNo: string,
  ) {
    return this.paymentsService.cancelSubscriptionPayment(
      request.user.technicianId,
      paymentNo,
    );
  }

  @Get('change-preview/:planId')
  @ApiOperation({ summary: '预览套餐变更后的额度和只读影响' })
  previewChange(
    @Req() request: { user: { technicianId: number } },
    @Param('planId') planId: string,
  ) {
    return this.subscriptionsService.previewPlanChange(
      request.user.technicianId,
      parseInt(planId, 10),
    );
  }

  @Get('changes')
  @ApiOperation({ summary: '获取当前美甲师套餐变更记录' })
  changes(@Req() request: { user: { technicianId: number } }) {
    return this.subscriptionsService.findSubscriptionChanges(
      request.user.technicianId,
    );
  }

  @Post('claim-trial')
  @ApiOperation({ summary: '免费版美甲师自助领取 30 天高阶版体验卡（每账号限一次）' })
  claimTrial(@Req() request: { user: { technicianId: number } }) {
    return this.subscriptionsService.claimTrial(request.user.technicianId);
  }

  @Post('redeem')
  @ApiOperation({ summary: '使用权益激活码开通或续期套餐' })
  @ApiBody({ type: RedeemSubscriptionCodeDto })
  redeem(
    @Req() request: { user: { technicianId: number } },
    @Body() dto: RedeemSubscriptionCodeDto,
  ) {
    return this.subscriptionsService.redeemCode(
      request.user.technicianId,
      dto.code,
    );
  }
}

@ApiTags('管理员-订阅')
@ApiBearerAuth()
@Controller('admin/subscription-plans')
@UseGuards(JwtAuthGuard)
export class SubscriptionPlansController {
  constructor(private readonly subscriptionsService: SubscriptionsService) {}

  @Get('templates')
  @Permissions('subscription:view')
  @ApiOperation({ summary: '获取订阅套餐管理模板列表' })
  getTemplates() {
    return this.subscriptionsService.getPlanTemplates();
  }

  @Get()
  @Permissions('subscription:view')
  @ApiOperation({ summary: '获取所有订阅套餐' })
  @ApiResponse({ status: 200, description: '返回套餐列表' })
  findAll() {
    return this.subscriptionsService.findPlans();
  }

  @Get(':id')
  @Permissions('subscription:view')
  @ApiOperation({ summary: '获取订阅套餐详情' })
  @ApiParam({ name: 'id', type: String, description: '套餐ID' })
  @ApiResponse({ status: 200, description: '返回套餐详情' })
  @ApiResponse({ status: 404, description: '套餐不存在' })
  findOne(@Param('id') id: string) {
    return this.subscriptionsService.findPlanById(parseInt(id, 10));
  }

  @Post()
  @Permissions('subscription:update')
  @OperationLog({
    module: 'subscription',
    action: 'create_plan',
    targetType: 'subscription_plan',
  })
  @ApiOperation({ summary: '创建订阅套餐' })
  @ApiBody({ type: CreateSubscriptionPlanDto })
  @ApiResponse({ status: 201, description: '创建成功' })
  @ApiResponse({ status: 400, description: '参数校验失败' })
  create(@Body() dto: CreateSubscriptionPlanDto) {
    return this.subscriptionsService.createPlan(dto);
  }

  @Patch(':id')
  @Permissions('subscription:update')
  @OperationLog({
    module: 'subscription',
    action: 'update_plan',
    targetType: 'subscription_plan',
  })
  @ApiOperation({ summary: '更新订阅套餐' })
  @ApiParam({ name: 'id', type: String, description: '套餐ID' })
  @ApiBody({ type: CreateSubscriptionPlanDto })
  @ApiResponse({ status: 200, description: '更新成功' })
  @ApiResponse({ status: 404, description: '套餐不存在' })
  update(
    @Param('id') id: string,
    @Body() dto: Partial<CreateSubscriptionPlanDto>,
  ) {
    return this.subscriptionsService.updatePlan(parseInt(id, 10), dto);
  }
}

@ApiTags('管理员-美甲师订阅')
@ApiBearerAuth()
@Controller('admin/technician-subscriptions')
@UseGuards(JwtAuthGuard)
export class TechnicianSubscriptionsController {
  constructor(private readonly subscriptionsService: SubscriptionsService) {}

  @Get('templates')
  @Permissions('subscription:view')
  @ApiOperation({ summary: '获取订阅套餐管理模板列表' })
  getTemplates() {
    return this.subscriptionsService.getPlanTemplates();
  }

  @Get()
  @Permissions('subscription:view')
  @ApiOperation({ summary: '获取美甲师订阅列表' })
  @ApiQuery({
    name: 'technicianId',
    type: String,
    description: '美甲师ID',
    required: false,
  })
  @ApiQuery({
    name: 'status',
    type: String,
    description: '订阅状态',
    required: false,
  })
  @ApiResponse({ status: 200, description: '返回订阅列表' })
  findAll(
    @Query('technicianId') technicianId?: string,
    @Query('status') status?: string,
  ) {
    return this.subscriptionsService.findTechnicianSubscriptions(
      technicianId ? parseInt(technicianId, 10) : undefined,
      status,
    );
  }

  @Get('metrics/overview')
  @Permissions('subscription:view')
  @ApiOperation({ summary: '获取订阅升级触发和套餐变更指标' })
  metrics(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.subscriptionsService.getSubscriptionMetrics(startDate, endDate);
  }

  @Get('payments')
  @Permissions('subscription:view')
  @ApiOperation({ summary: '获取订阅支付流水与实收汇总' })
  payments(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
    @Query('technicianId') technicianId?: string,
  ) {
    return this.subscriptionsService.findSubscriptionPayments({
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
      status,
      technicianId: technicianId ? parseInt(technicianId, 10) : undefined,
    });
  }

  @Get('technicians/:technicianId/detail')
  @Permissions('subscription:view')
  @ApiOperation({ summary: '获取指定美甲师当前订阅与额度实时用量' })
  technicianDetail(@Param('technicianId') technicianId: string) {
    return this.subscriptionsService.getCurrentForTechnician(
      parseInt(technicianId, 10),
    );
  }

  @Get('technicians/:technicianId/changes')
  @Permissions('subscription:view')
  @ApiOperation({ summary: '获取美甲师套餐变更审计记录' })
  changes(@Param('technicianId') technicianId: string) {
    return this.subscriptionsService.findSubscriptionChanges(
      parseInt(technicianId, 10),
    );
  }

  @Patch('technicians/:technicianId')
  @Permissions('subscription:update')
  @OperationLog({
    module: 'subscription',
    action: 'update_technician_subscription',
    targetType: 'technician_subscription',
  })
  @ApiOperation({ summary: '更新美甲师订阅套餐' })
  @ApiParam({ name: 'technicianId', type: String, description: '美甲师ID' })
  @ApiBody({ type: UpdateTechnicianSubscriptionDto })
  @ApiResponse({ status: 200, description: '更新成功' })
  @ApiResponse({ status: 404, description: '美甲师或套餐不存在' })
  updateTechnicianSubscription(
    @Param('technicianId') technicianId: string,
    @Body() dto: UpdateTechnicianSubscriptionDto,
  ) {
    return this.subscriptionsService.updateTechnicianSubscription(
      parseInt(technicianId, 10),
      dto,
    );
  }

  @Get('redeem-codes')
  @Permissions('subscription:view')
  @ApiOperation({ summary: '获取权益激活码列表' })
  listRedeemCodes(
    @Query('status') status?: string,
    @Query('planCode') planCode?: string,
  ) {
    return this.subscriptionsService.listRedeemCodes({ status, planCode });
  }

  @Post('redeem-codes')
  @Permissions('subscription:update')
  @OperationLog({
    module: 'subscription',
    action: 'create_redeem_codes',
    targetType: 'subscription_redeem_code',
  })
  @ApiOperation({ summary: '批量生成权益激活码' })
  @ApiBody({ type: CreateRedeemCodesDto })
  createRedeemCodes(
    @Req() request: { user?: { userId?: number; id?: number } },
    @Body() dto: CreateRedeemCodesDto,
  ) {
    return this.subscriptionsService.createRedeemCodes(
      dto,
      request.user?.userId ?? request.user?.id,
    );
  }

  @Patch('redeem-codes/:id/disable')
  @Permissions('subscription:update')
  @OperationLog({
    module: 'subscription',
    action: 'disable_redeem_code',
    targetType: 'subscription_redeem_code',
  })
  @ApiOperation({ summary: '停用权益激活码' })
  disableRedeemCode(@Param('id') id: string) {
    return this.subscriptionsService.disableRedeemCode(parseInt(id, 10));
  }
}
