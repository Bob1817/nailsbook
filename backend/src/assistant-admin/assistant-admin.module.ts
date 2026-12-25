import { forwardRef, Module } from '@nestjs/common';
import { PrismaModule } from '../common/prisma/prisma.module';
import { PaymentsModule } from '../payments/payments.module';
import {
  AdminAssistantController,
  PublicAssistantController,
} from './assistant-admin.controller';
import { AssistantAdminService } from './assistant-admin.service';
import { AssistantOrdersService } from './assistant-orders.service';

@Module({
  imports: [PrismaModule, forwardRef(() => PaymentsModule)],
  controllers: [AdminAssistantController, PublicAssistantController],
  providers: [AssistantAdminService, AssistantOrdersService],
  exports: [AssistantAdminService, AssistantOrdersService],
})
export class AssistantAdminModule {}
