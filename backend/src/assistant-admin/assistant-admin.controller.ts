import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SuperAdminGuard } from '../auth/super-admin.guard';
import { OperationLog } from '../auth/operation-log.decorator';
import {
  ActivateDeliveryVipDto,
  AdminRefundAssistantOrderDto,
  ConfirmMockAssistantOrderDto,
  CreateAssistantAutoReplyTemplateDto,
  CreateAssistantDeliveryLinkDto,
  CreateAssistantOrderDto,
  CreateAssistantSkillPackageDto,
  CreatePendingGiftVipDto,
  ImportRegistryConfirmDto,
  ImportRegistryPreviewDto,
  ListAdminAssistantOrdersQueryDto,
  ListExternalClaimsQueryDto,
  ListPendingGiftVipsQueryDto,
  LookupAssistantOrderByTradeNoDto,
  RejectExternalClaimDto,
  RequestAssistantOrderRefundDto,
  SendAssistantOrderSmsDto,
  SubmitExternalClaimDto,
  ToggleAssistantSkillPackageListingDto,
  TriggerOrderDeliveryLinkDto,
  UpdateAssistantAutoReplyTemplateDto,
  UpdateAssistantConfigDto,
  UpdateAssistantSkillPackageDto,
  VerifyAssistantOrderSmsDto,
} from './assistant-admin.dto';
import { AssistantAdminService } from './assistant-admin.service';
import { AssistantMaterialsService } from './assistant-materials.service';
import { AssistantOrdersService } from './assistant-orders.service';
import type { UploadFile } from '../common/storage/storage.service';

interface AdminReqUser {
  id?: number;
  username?: string;
  realName?: string;
}

function extractClientIp(req: {
  headers?: Record<string, unknown>;
  ip?: string;
  socket?: { remoteAddress?: string };
}): string {
  const xff = req.headers?.['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  if (Array.isArray(xff) && xff.length > 0) {
    return String(xff[0]).split(',')[0].trim();
  }
  const realIp = req.headers?.['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return (req.ip || req.socket?.remoteAddress || '127.0.0.1').replace(/^::ffff:/, '');
}

@Controller('admin/assistant')
@UseGuards(JwtAuthGuard, SuperAdminGuard)
export class AdminAssistantController {
  constructor(
    private readonly service: AssistantAdminService,
    private readonly ordersService: AssistantOrdersService,
    private readonly materialsService: AssistantMaterialsService,
  ) {}

  @Get('config')
  getConfig() {
    return this.service.getAdminConfig();
  }

  @Put('config')
  @OperationLog({ module: 'assistant', action: 'update_config' })
  updateConfig(
    @Body() dto: UpdateAssistantConfigDto,
    @Req() req: { user?: AdminReqUser },
  ) {
    return this.service.updateAdminConfig(dto, req.user);
  }

  // ==================== 技能包 CRUD ====================

  @Get('packages')
  listPackages() {
    return this.service.listSkillPackages();
  }

  @Post('packages')
  @OperationLog({ module: 'assistant', action: 'create_package' })
  createPackage(
    @Body() dto: CreateAssistantSkillPackageDto,
    @Req() req: { user?: AdminReqUser },
  ) {
    return this.service.createSkillPackage(dto, req.user);
  }

  @Put('packages/:id')
  @OperationLog({ module: 'assistant', action: 'update_package' })
  updatePackage(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAssistantSkillPackageDto,
    @Req() req: { user?: AdminReqUser },
  ) {
    return this.service.updateSkillPackage(id, dto, req.user);
  }

  @Patch('packages/:id/listing')
  @OperationLog({ module: 'assistant', action: 'toggle_package_listing' })
  togglePackageListing(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ToggleAssistantSkillPackageListingDto,
    @Req() req: { user?: AdminReqUser },
  ) {
    return this.service.toggleSkillPackageListing(id, dto.isListed, req.user);
  }

  @Post('packages/import-preview')
  previewRegistryImport(@Body() dto: ImportRegistryPreviewDto) {
    return this.service.previewRegistryImport(dto);
  }

  @Post('packages/import-confirm')
  @OperationLog({ module: 'assistant', action: 'import_registry_packages' })
  confirmRegistryImport(
    @Body() dto: ImportRegistryConfirmDto,
    @Req() req: { user?: AdminReqUser },
  ) {
    return this.service.confirmRegistryImport(dto, req.user);
  }

  @Delete('packages/:id')
  @OperationLog({ module: 'assistant', action: 'delete_package' })
  deletePackage(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user?: AdminReqUser },
  ) {
    return this.service.deleteSkillPackage(id, req.user);
  }

  // ==================== 自动回复模板 CRUD ====================

  @Get('reply-templates')
  listReplyTemplates() {
    return this.service.listAutoReplyTemplates();
  }

  @Post('reply-templates')
  @OperationLog({ module: 'assistant', action: 'create_reply_template' })
  createReplyTemplate(
    @Body() dto: CreateAssistantAutoReplyTemplateDto,
    @Req() req: { user?: AdminReqUser },
  ) {
    return this.service.createAutoReplyTemplate(dto, req.user);
  }

  @Put('reply-templates/:id')
  @OperationLog({ module: 'assistant', action: 'update_reply_template' })
  updateReplyTemplate(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAssistantAutoReplyTemplateDto,
    @Req() req: { user?: AdminReqUser },
  ) {
    return this.service.updateAutoReplyTemplate(id, dto, req.user);
  }

  @Delete('reply-templates/:id')
  @OperationLog({ module: 'assistant', action: 'delete_reply_template' })
  deleteReplyTemplate(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user?: AdminReqUser },
  ) {
    return this.service.deleteAutoReplyTemplate(id, req.user);
  }

  // ==================== 修改日志 & 交付链接 ====================

  @Get('change-logs')
  listChangeLogs(@Query('limit') limit?: string) {
    const parsed = limit ? parseInt(limit, 10) : 100;
    return this.service.listChangeLogs(Number.isFinite(parsed) ? parsed : 100);
  }

  @Get('delivery-links')
  listDeliveryLinks(@Query('limit') limit?: string) {
    const parsed = limit ? parseInt(limit, 10) : 100;
    return this.service.listDeliveryLinks(Number.isFinite(parsed) ? parsed : 100);
  }

  @Post('delivery-links')
  @OperationLog({ module: 'assistant', action: 'create_delivery_link' })
  createDeliveryLink(
    @Body() dto: CreateAssistantDeliveryLinkDto,
    @Req() req: { user?: AdminReqUser },
  ) {
    return this.service.createDeliveryLink(dto, req.user);
  }

  @Post('delivery-links/:id/revoke')
  @OperationLog({ module: 'assistant', action: 'revoke_delivery_link' })
  revokeDeliveryLink(@Param('id', ParseIntPipe) id: number) {
    return this.service.revokeDeliveryLink(id);
  }

  @Post('delivery-links/:id/regenerate')
  @OperationLog({ module: 'assistant', action: 'regenerate_delivery_link' })
  regenerateDeliveryLink(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user?: AdminReqUser },
  ) {
    return this.service.regenerateDeliveryLink(id, req.user);
  }

  // ==================== 官网微信支付订单与退款 ====================

  @Get('orders')
  listOrders(@Query() query: ListAdminAssistantOrdersQueryDto) {
    return this.ordersService.listAdminOrders(query);
  }

  @Post('orders/:id/refund')
  @OperationLog({ module: 'assistant', action: 'refund_order' })
  refundOrder(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AdminRefundAssistantOrderDto,
    @Req() req: { user?: AdminReqUser },
  ) {
    return this.ordersService.adminRefundOrder(id, dto.reason, req.user);
  }

  // ==================== 外部平台（小红书/闲鱼/抖音）自助领取审核 ====================

  @Get('claims')
  listExternalClaims(@Query() query: ListExternalClaimsQueryDto) {
    return this.service.listAdminExternalClaims(query);
  }

  @Post('claims/:id/approve')
  @OperationLog({ module: 'assistant', action: 'approve_external_claim' })
  approveExternalClaim(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user?: AdminReqUser },
  ) {
    return this.service.approveExternalClaim(id, req.user);
  }

  @Post('claims/:id/reject')
  @OperationLog({ module: 'assistant', action: 'reject_external_claim' })
  rejectExternalClaim(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectExternalClaimDto,
    @Req() req: { user?: AdminReqUser },
  ) {
    return this.service.rejectExternalClaim(id, dto.reason, req.user);
  }

  // ==================== 未注册美甲师待发会员登记 ====================

  @Get('pending-gift-vips')
  listPendingGiftVips(@Query() query: ListPendingGiftVipsQueryDto) {
    return this.service.listPendingGiftVips(query);
  }

  @Post('pending-gift-vips')
  @OperationLog({ module: 'assistant', action: 'create_pending_gift_vip' })
  createPendingGiftVip(
    @Body() dto: CreatePendingGiftVipDto,
    @Req() req: { user?: AdminReqUser },
  ) {
    return this.service.createPendingGiftVip(dto, req.user);
  }

  @Post('pending-gift-vips/:id/cancel')
  @OperationLog({ module: 'assistant', action: 'cancel_pending_gift_vip' })
  cancelPendingGiftVip(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user?: AdminReqUser },
  ) {
    return this.service.cancelPendingGiftVip(id, req.user);
  }

  // ==================== 物料与资料库（在线预览 / 版本更新 / 一键打 ZIP） ====================

  @Get('materials')
  listMaterials() {
    return this.materialsService.listAdminMaterials();
  }

  @Post('materials')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 30 * 1024 * 1024 } }))
  @OperationLog({ module: 'assistant', action: 'create_material' })
  createMaterial(
    @UploadedFile() file: UploadFile,
    @Body() body: Record<string, any>,
    @Req() req: { user?: AdminReqUser },
  ) {
    return this.materialsService.createMaterial(file, body, req.user);
  }

  @Put('materials/:id')
  @OperationLog({ module: 'assistant', action: 'update_material' })
  updateMaterial(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: Record<string, any>,
    @Req() req: { user?: AdminReqUser },
  ) {
    return this.materialsService.updateMaterialMetadata(id, body, req.user);
  }

  @Post('materials/:id/replace')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 30 * 1024 * 1024 } }))
  @OperationLog({ module: 'assistant', action: 'replace_material_file' })
  replaceMaterialFile(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: UploadFile,
    @Body() body: { version?: string; releaseNotes?: string },
    @Req() req: { user?: AdminReqUser },
  ) {
    return this.materialsService.replaceMaterialFile(id, file, body || {}, req.user);
  }

  @Post('materials/:id/rollback/:versionId')
  @OperationLog({ module: 'assistant', action: 'rollback_material_version' })
  rollbackMaterialVersion(
    @Param('id', ParseIntPipe) id: number,
    @Param('versionId', ParseIntPipe) versionId: number,
    @Req() req: { user?: AdminReqUser },
  ) {
    return this.materialsService.rollbackMaterialVersion(id, versionId, req.user);
  }

  @Get('materials/:id/preview')
  previewMaterial(@Param('id', ParseIntPipe) id: number) {
    return this.materialsService.getMaterialPreview(id);
  }

  @Delete('materials/:id')
  @OperationLog({ module: 'assistant', action: 'delete_material' })
  deleteMaterial(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: { user?: AdminReqUser },
  ) {
    return this.materialsService.deleteMaterial(id, req.user);
  }

  @Post('materials/rebuild-zips')
  @OperationLog({ module: 'assistant', action: 'rebuild_material_zips' })
  rebuildMaterialZips(@Req() req: { user?: AdminReqUser }) {
    return this.materialsService.rebuildAllPackageZips(req.user);
  }
}

@Controller('public/assistant')
export class PublicAssistantController {
  constructor(
    private readonly service: AssistantAdminService,
    private readonly ordersService: AssistantOrdersService,
    private readonly materialsService: AssistantMaterialsService,
  ) {}

  @Get('config')
  getPublicConfig() {
    return this.service.getPublicConfig();
  }

  @Get('packages')
  listPublicPackages() {
    return this.service.listPublicSkillPackages();
  }

  @Get('deliver/:token')
  @Throttle({ default: { limit: 12, ttl: 60000 } })
  consumeDeliveryLink(@Param('token') token: string) {
    return this.service.consumeDeliveryLink(token);
  }

  @Get('deliver/:token/materials/:materialId/preview')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  async previewDeliveryMaterial(
    @Param('token') token: string,
    @Param('materialId', ParseIntPipe) materialId: number,
  ) {
    await this.service.assertDeliveryLinkValidForPreview(token);
    return this.materialsService.getMaterialPreview(materialId);
  }

  @Post('deliver/:token/activate-vip')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  activateDeliveryGiftVip(
    @Param('token') token: string,
    @Body() dto: ActivateDeliveryVipDto,
  ) {
    return this.service.activateDeliveryGiftVip(token, dto);
  }

  @Post('claims')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  submitExternalClaim(@Body() dto: SubmitExternalClaimDto) {
    return this.service.submitExternalClaim(dto);
  }

  @Get('claims/status')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  queryExternalClaimStatus(
    @Query('platform') platform: string,
    @Query('externalOrderNo') externalOrderNo: string,
    @Query('phone') phone: string,
  ) {
    return this.service.queryExternalClaimStatus({ platform, externalOrderNo, phone });
  }

  @Post('order-deliver')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  triggerOrderDelivery(
    @Body() dto: TriggerOrderDeliveryLinkDto,
    @Headers('x-assistant-webhook-secret') secret?: string,
  ) {
    return this.service.triggerOrderDeliveryLink(dto, secret);
  }

  @Post('registry/preview')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  previewRegistrySync(
    @Body() dto: ImportRegistryPreviewDto,
    @Headers('x-assistant-sync-secret') secret?: string,
  ) {
    return this.service.previewRegistrySyncBySecret(dto, secret);
  }

  @Post('registry/confirm')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  confirmRegistrySync(
    @Body() dto: ImportRegistryConfirmDto,
    @Headers('x-assistant-sync-secret') secret?: string,
  ) {
    return this.service.confirmRegistrySyncBySecret(dto, secret);
  }

  // ==================== 官网微信支付下单 & 手机号查单 ====================

  @Post('orders')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  createOrder(
    @Body() dto: CreateAssistantOrderDto,
    @Req() req: { headers?: Record<string, unknown>; ip?: string; socket?: { remoteAddress?: string } },
  ) {
    return this.ordersService.createOrder(dto, extractClientIp(req));
  }

  @Get('orders/:orderNo/status')
  @Throttle({ default: { limit: 40, ttl: 60000 } })
  getOrderStatus(
    @Param('orderNo') orderNo: string,
    @Query('phone') phone: string,
  ) {
    return this.ordersService.getOrderStatus(orderNo, phone);
  }

  @Post('orders/:orderNo/mock-confirm')
  confirmMockOrder(
    @Param('orderNo') orderNo: string,
    @Body() dto: ConfirmMockAssistantOrderDto,
  ) {
    return this.ordersService.confirmMockOrder(orderNo, dto.phone);
  }

  @Post('orders/sms/send')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  sendOrderLookupSms(@Body() dto: SendAssistantOrderSmsDto) {
    return this.ordersService.sendOrderLookupSms(dto.phone);
  }

  @Post('orders/sms/verify')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  verifyOrderLookupSms(@Body() dto: VerifyAssistantOrderSmsDto) {
    return this.ordersService.verifyOrderLookupSms(dto.phone, dto.code);
  }

  @Post('orders/lookup')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  lookupOrderByTradeNo(@Body() dto: LookupAssistantOrderByTradeNoDto) {
    return this.ordersService.lookupOrderByTradeNo(dto.tradeNo);
  }

  @Get('my-orders')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  listMyOrders(@Headers('x-assistant-order-session') sessionToken?: string) {
    return this.ordersService.listBuyerOrders(sessionToken);
  }

  @Post('my-orders/:orderNo/reissue')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  reissueMyOrderLink(
    @Param('orderNo') orderNo: string,
    @Headers('x-assistant-order-session') sessionToken?: string,
  ) {
    return this.ordersService.reissueBuyerDeliveryLink(sessionToken, orderNo);
  }

  @Post('my-orders/:orderNo/refund-request')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  requestMyOrderRefund(
    @Param('orderNo') orderNo: string,
    @Body() dto: RequestAssistantOrderRefundDto,
    @Headers('x-assistant-order-session') sessionToken?: string,
  ) {
    return this.ordersService.requestBuyerRefund(sessionToken, orderNo, dto.reason);
  }
}

