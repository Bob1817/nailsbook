import { Module } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { DashboardController } from './dashboard.controller';
import { PublicFunnelEventsController } from './public-funnel-events.controller';
import { PrismaModule } from '../common/prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [DashboardController, PublicFunnelEventsController],
  providers: [DashboardService],
  exports: [DashboardService],
})
export class DashboardModule {}
