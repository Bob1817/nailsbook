import { Module } from '@nestjs/common';
import { PrismaModule } from '../common/prisma/prisma.module';
import {
  AdminAssistantController,
  PublicAssistantController,
} from './assistant-admin.controller';
import { AssistantAdminService } from './assistant-admin.service';

@Module({
  imports: [PrismaModule],
  controllers: [AdminAssistantController, PublicAssistantController],
  providers: [AssistantAdminService],
  exports: [AssistantAdminService],
})
export class AssistantAdminModule {}
