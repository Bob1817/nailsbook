import {
  Controller,
  Get,
  Header,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TechnicianJwtAuthGuard } from '../technician-auth/technician-jwt-auth.guard';
import { TouristGuard } from '../technician-auth/tourist.guard';
import { CalendarSubscriptionService } from './calendar-subscription.service';

@ApiTags('美甲师-排期日历订阅')
@ApiBearerAuth()
@Controller('technician/calendar')
@UseGuards(TechnicianJwtAuthGuard, TouristGuard)
export class TechnicianCalendarController {
  constructor(
    private readonly calendarSubscriptionService: CalendarSubscriptionService,
  ) {}

  @Get('subscription')
  @ApiOperation({ summary: '获取个人私有 ICS 日历订阅地址' })
  getSubscription(@Req() req: { user: { technicianId: number } }) {
    return this.calendarSubscriptionService.getSubscription(
      req.user.technicianId,
    );
  }

  @Post('reset-token')
  @ApiOperation({ summary: '重置私有 ICS 日历订阅链接' })
  resetToken(@Req() req: { user: { technicianId: number } }) {
    return this.calendarSubscriptionService.resetToken(req.user.technicianId);
  }
}

@ApiTags('公开-排期日历订阅源')
@Controller('public/calendar')
export class PublicCalendarController {
  constructor(
    private readonly calendarSubscriptionService: CalendarSubscriptionService,
  ) {}

  @Get(':token')
  @Header('Content-Type', 'text/calendar; charset=utf-8')
  @Header('Content-Disposition', 'inline; filename="onlynail-schedule.ics"')
  @Header('Cache-Control', 'no-cache, no-store, must-revalidate')
  @ApiOperation({ summary: '通过私有令牌拉取 ICS 排期日历订阅源' })
  getFeed(@Param('token') token: string) {
    return this.calendarSubscriptionService.buildIcsFeedByToken(token);
  }
}
