import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SuperAdminGuard } from '../auth/super-admin.guard';
import { OperationLog } from '../auth/operation-log.decorator';
import {
  CreateAssistantAutoReplyTemplateDto,
  CreateAssistantDeliveryLinkDto,
  CreateAssistantSkillPackageDto,
  ToggleAssistantSkillPackageListingDto,
  UpdateAssistantAutoReplyTemplateDto,
  UpdateAssistantConfigDto,
  UpdateAssistantSkillPackageDto,
} from './assistant-admin.dto';
import { AssistantAdminService } from './assistant-admin.service';

interface AdminReqUser {
  id?: number;
  username?: string;
  realName?: string;
}

@Controller('admin/assistant')
@UseGuards(JwtAuthGuard, SuperAdminGuard)
export class AdminAssistantController {
  constructor(private readonly service: AssistantAdminService) {}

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
}

@Controller('public/assistant')
export class PublicAssistantController {
  constructor(private readonly service: AssistantAdminService) {}

  @Get('config')
  getPublicConfig() {
    return this.service.getPublicConfig();
  }

  @Get('packages')
  listPublicPackages() {
    return this.service.listPublicSkillPackages();
  }

  @Get('deliver/:token')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  consumeDeliveryLink(@Param('token') token: string) {
    return this.service.consumeDeliveryLink(token);
  }
}
