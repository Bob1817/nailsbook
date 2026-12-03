import { BookingEventsInterceptor } from './booking-events.interceptor';
import { BookingDaysService } from './booking-days.service';
import { PublicBookingDaysController, TechnicianBookingDaysController } from './booking-days.controller';
import { Module } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { ClientOrdersService } from './client-orders.service';
import { TechnicianOrdersController } from './technician-orders.controller';
import { ClientOrdersController } from './client-orders.controller';
import { PublicOrdersController, PublicGuestOrdersController } from './public-orders.controller';
import { OrdersScheduler } from './orders.scheduler';
import { PrismaModule } from '../common/prisma/prisma.module';
import { ChatModule } from '../chat/chat.module';
import { BookingMutexService } from './booking-mutex.service';
import { ReferralsModule } from '../referrals/referrals.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { AdminOrdersController } from './admin-orders.controller';
import { AdminOrdersService } from './admin-orders.service';

@Module({
  imports: [PrismaModule, ChatModule, ReferralsModule, SubscriptionsModule],
  controllers: [
    TechnicianOrdersController,
    ClientOrdersController,
    PublicOrdersController,
    PublicGuestOrdersController,
    PublicBookingDaysController,
    TechnicianBookingDaysController,
    AdminOrdersController,
  ],
  providers: [
    BookingEventsInterceptor,
    OrdersService,
    ClientOrdersService,
    OrdersScheduler,
    BookingMutexService,
    BookingDaysService,
    AdminOrdersService,
  ],
  exports: [OrdersService, ClientOrdersService],
})
export class OrdersModule {}
