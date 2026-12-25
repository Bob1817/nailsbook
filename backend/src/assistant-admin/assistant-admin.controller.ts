import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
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
import { Permissions } from '../auth/permission.decorator';
import {
  CreateAssistantDeliveryLinkDto,
  UpdateAssistantConfigDto,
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
  @Permissions('assistant:view')
  getConfig() {
    return this.service.getAdminConfig();
  }

  @Put('config')
  @Permissions('assistant:manage')
  @OperationLog({ module: 'assistant', action: 'update_config' })
  updateConfig(
    @Body() dto: UpdateAssistantConfigDto,
    @Req() req: { user?: AdminReqUser },
  ) {
    return this.service.updateAdminConfig(dto, req.user);
  }

  @Get('change-logs')
  @Permissions('assistant:view')
  listChangeLogs(@Query('limit') limit?: string) {
    const parsed = limit ? parseInt(limit, 10) : 100;
    return this.service.listChangeLogs(Number.isFinite(parsed) ? parsed : 100);
  }

  @Get('delivery-links')
  @Permissions('assistant:view')
  listDeliveryLinks(@Query('limit') limit?: string) {
    const parsed = limit ? parseInt(limit, 10) : 100;
    return this.service.listDeliveryLinks(Number.isFinite(parsed) ? parsed : 100);
  }

  @Post('delivery-links')
  @Permissions('assistant:manage')
  @OperationLog({ module: 'assistant', action: 'create_delivery_link' })
  createDeliveryLink(
    @Body() dto: CreateAssistantDeliveryLinkDto,
    @Req() req: { user?: AdminReqUser },
  ) {
    return this.service.createDeliveryLink(dto, req.user);
  }

  @Post('delivery-links/:id/revoke')
  @Permissions('assistant:manage')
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

  @Get('deliver/:token')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  consumeDeliveryLink(@Param('token') token: string) {
    return this.service.consumeDeliveryLink(token);
  }
}
