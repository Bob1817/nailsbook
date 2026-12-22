import { Body, Controller, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ApplyHandModelDto } from './dto/activity.dto';
import { MarketingCampaignsService } from './marketing-campaigns.service';

@Controller('client/activities')
export class ClientActivitiesController {
  constructor(private readonly service: MarketingCampaignsService) {}

  @Get(':id')
  detail(@Param('id', ParseIntPipe) id: number) {
    return this.service.getClientActivity(id);
  }

  @Post(':id/apply')
  apply(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: ApplyHandModelDto,
  ) {
    return this.service.applyHandModel(id, body);
  }
}
