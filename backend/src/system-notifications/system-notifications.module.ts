import { Module } from '@nestjs/common';
import { PrismaModule } from '../common/prisma/prisma.module';
import { StorageModule } from '../common/storage/storage.module';
import {
  AdminOfficialContactController,
  AdminSystemNotificationsController,
  AdminUploadController,
  PublicOfficialContactController,
} from './system-notifications.controller';
import { SystemNotificationsService } from './system-notifications.service';

@Module({
  imports: [PrismaModule, StorageModule],
  controllers: [
    AdminSystemNotificationsController,
    AdminOfficialContactController,
    AdminUploadController,
    PublicOfficialContactController,
  ],
  providers: [SystemNotificationsService],
  exports: [SystemNotificationsService],
})
export class SystemNotificationsModule {}
