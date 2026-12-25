import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SuperAdminGuard } from '../auth/super-admin.guard';
import { OperationLog } from '../auth/operation-log.decorator';
import { Permissions } from '../auth/permission.decorator';
import { technicianUploadMulterOptions } from '../technician-upload/technician-upload.config';
import {
  SaveSystemAnnouncementDto,
  UpdateOfficialContactDto,
} from './system-notifications.dto';
import { SystemNotificationsService } from './system-notifications.service';

@Controller('admin/system-notifications')
@UseGuards(JwtAuthGuard, SuperAdminGuard)
export class AdminSystemNotificationsController {
  constructor(private readonly service: SystemNotificationsService) {}

  @Get()
  @Permissions('system_notification:view')
  list() {
    return this.service.listAnnouncements();
  }

  @Get(':id')
  @Permissions('system_notification:view')
  detail(@Param('id', ParseIntPipe) id: number) {
    return this.service.getAnnouncement(id);
  }

  @Post()
  @Permissions('system_notification:manage')
  @OperationLog({ module: 'system_notification', action: 'create' })
  create(
    @Body() dto: SaveSystemAnnouncementDto,
    @Req() req: { user?: { id?: number } },
  ) {
    return this.service.saveAnnouncement(dto, req.user?.id);
  }

  @Put(':id')
  @Permissions('system_notification:manage')
  @OperationLog({ module: 'system_notification', action: 'update' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SaveSystemAnnouncementDto,
    @Req() req: { user?: { id?: number } },
  ) {
    return this.service.saveAnnouncement(dto, req.user?.id, id);
  }

  @Post(':id/publish')
  @Permissions('system_notification:manage')
  @OperationLog({ module: 'system_notification', action: 'publish' })
  publish(@Param('id', ParseIntPipe) id: number) {
    return this.service.publishAnnouncement(id);
  }

  @Post(':id/revoke')
  @Permissions('system_notification:manage')
  @OperationLog({ module: 'system_notification', action: 'revoke' })
  revoke(@Param('id', ParseIntPipe) id: number) {
    return this.service.revokeAnnouncement(id);
  }

  @Delete(':id')
  @Permissions('system_notification:manage')
  @OperationLog({ module: 'system_notification', action: 'delete' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.deleteAnnouncement(id);
  }
}

@Controller('admin/official-contact')
@UseGuards(JwtAuthGuard, SuperAdminGuard)
export class AdminOfficialContactController {
  constructor(private readonly service: SystemNotificationsService) {}

  @Get()
  @Permissions('official_contact:view')
  getConfig() {
    return this.service.getOfficialContact();
  }

  @Put()
  @Permissions('official_contact:manage')
  @OperationLog({ module: 'official_contact', action: 'update' })
  updateConfig(
    @Body() dto: UpdateOfficialContactDto,
    @Req() req: { user?: { id?: number } },
  ) {
    return this.service.updateOfficialContact(dto, req.user?.id);
  }
}

@Controller('admin/upload')
@UseGuards(JwtAuthGuard, SuperAdminGuard)
export class AdminUploadController {
  constructor(private readonly service: SystemNotificationsService) {}

  @Post('image')
  @Permissions('official_contact:manage')
  @OperationLog({ module: 'official_contact', action: 'upload_image' })
  @UseInterceptors(FileInterceptor('file', technicianUploadMulterOptions))
  uploadImage(@UploadedFile() file: Express.Multer.File | undefined) {
    if (!file) {
      throw new BadRequestException('请选择图片文件');
    }
    return this.service.uploadAdminImage(file);
  }
}

@Controller('public/official-contact')
export class PublicOfficialContactController {
  constructor(private readonly service: SystemNotificationsService) {}

  @Get()
  getPublicConfig() {
    return this.service.getOfficialContact();
  }
}
