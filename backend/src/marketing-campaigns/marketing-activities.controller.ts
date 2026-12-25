import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { TechnicianJwtAuthGuard } from '../technician-auth/technician-jwt-auth.guard';
import { TouristGuard } from '../technician-auth/tourist.guard';
import {
  CreateActivityDto,
  MatchPromoDto,
  SetHeroRecommendationDto,
  UpdateActivityBookingStatusDto,
  UpdateActivityDto,
} from './dto/activity.dto';
import { MarketingCampaignsService } from './marketing-campaigns.service';

@Controller('technician/activities')
@UseGuards(TechnicianJwtAuthGuard, TouristGuard)
export class MarketingActivitiesController {
  constructor(private readonly service: MarketingCampaignsService) {}

  @Post('match-promo')
  matchPromo(
    @Req() req: { user: { technicianId: number } },
    @Body() body: MatchPromoDto,
  ) {
    return this.service.matchPromosForTechnician(req.user.technicianId, body);
  }

  @Get()
  list(
    @Req() req: { user: { technicianId: number } },
    @Query('status') status?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.service.listActivities(req.user.technicianId, {
      status,
      page,
      limit,
    });
  }

  @Get(':id')
  detail(
    @Req() req: { user: { technicianId: number } },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.service.getActivity(req.user.technicianId, id);
  }

  @Get(':id/bookings')
  bookings(
    @Req() req: { user: { technicianId: number } },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.service.listActivityBookings(req.user.technicianId, id);
  }

  @Put(':id/bookings/:bookingId')
  updateBookingStatus(
    @Req() req: { user: { technicianId: number } },
    @Param('id', ParseIntPipe) id: number,
    @Param('bookingId', ParseIntPipe) bookingId: number,
    @Body() body: UpdateActivityBookingStatusDto,
  ) {
    return this.service.updateActivityBookingStatus(
      req.user.technicianId,
      id,
      bookingId,
      body.status,
      body.rejectReason,
    );
  }

  @Post()
  create(
    @Req() req: { user: { technicianId: number } },
    @Body() body: CreateActivityDto,
  ) {
    return this.service.createActivity(req.user.technicianId, body);
  }

  @Put(':id')
  update(
    @Req() req: { user: { technicianId: number } },
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateActivityDto,
  ) {
    return this.service.updateActivity(req.user.technicianId, id, body);
  }

  @Put(':id/hero-recommendation')
  setHero(
    @Req() req: { user: { technicianId: number } },
    @Param('id', ParseIntPipe) id: number,
    @Body() body: SetHeroRecommendationDto,
  ) {
    return this.service.setHeroRecommendation(req.user.technicianId, id, body);
  }

  @Post(':id/copy')
  copy(
    @Req() req: { user: { technicianId: number } },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.service.copyActivity(req.user.technicianId, id);
  }

  @Delete(':id')
  delete(
    @Req() req: { user: { technicianId: number } },
    @Param('id', ParseIntPipe) id: number,
    @Query('force') force?: string,
  ) {
    return this.service.deleteActivity(
      req.user.technicianId,
      id,
      force === '1' || force === 'true',
    );
  }
}
