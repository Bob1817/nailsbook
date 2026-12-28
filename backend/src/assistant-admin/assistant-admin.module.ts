import { forwardRef, Module } from '@nestjs/common';
import { PrismaModule } from '../common/prisma/prisma.module';
import { StorageModule } from '../common/storage/storage.module';
import { PaymentsModule } from '../payments/payments.module';
import {
  AdminAssistantController,
  PublicAssistantController,
} from './assistant-admin.controller';
import { AssistantAdminService } from './assistant-admin.service';
import { AssistantMaterialsService } from './assistant-materials.service';
import { AssistantOrdersService } from './assistant-orders.service';

@Module({
  imports: [PrismaModule, StorageModule, forwardRef(() => PaymentsModule)],
  controllers: [AdminAssistantController, PublicAssistantController],
  providers: [
    AssistantAdminService,
    AssistantOrdersService,
    AssistantMaterialsService,
  ],
  exports: [
    AssistantAdminService,
    AssistantOrdersService,
    AssistantMaterialsService,
  ],
})
export class AssistantAdminModule {}
