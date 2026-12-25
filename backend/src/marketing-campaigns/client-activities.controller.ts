import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { ClientOptionalJwtAuthGuard } from '../client-auth/client-optional-jwt-auth.guard';
import { clientUploadMulterOptions } from '../client-upload/client-upload.config';
import { ClientUploadService } from '../client-upload/client-upload.service';
import { ApplyHandModelDto, MatchPromoDto } from './dto/activity.dto';
import { MarketingCampaignsService } from './marketing-campaigns.service';

@Controller('client/activities')
export class ClientActivitiesController {
  constructor(
    private readonly service: MarketingCampaignsService,
    private readonly clientUploadService: ClientUploadService,
  ) {}

  @Post('match-promo')
  @UseGuards(ClientOptionalJwtAuthGuard)
  matchPromo(
    @Req() req: { user?: { clientUserId?: number } },
    @Body() body: MatchPromoDto,
  ) {
    return this.service.matchPromosForClient(
      req.user?.clientUserId ?? null,
      body,
    );
  }

  @Get(':id')
  detail(@Param('id', ParseIntPipe) id: number) {
    return this.service.getClientActivity(id);
  }

  @Get(':id/my-application')
  @Throttle({ default: { ttl: 60000, limit: 30 } })
  myApplication(
    @Param('id', ParseIntPipe) id: number,
    @Query('phone') phone?: string,
    @Query('wechat') wechat?: string,
  ) {
    return this.service.getHandModelApplicationStatus(id, { phone, wechat });
  }

  @Post(':id/hand-photo')
  @Throttle({ default: { ttl: 60000, limit: 15 } })
  @UseInterceptors(FileInterceptor('file', clientUploadMulterOptions))
  async uploadHandPhoto(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    if (!file) {
      throw new BadRequestException('请选择手部照片');
    }
    await this.service.assertActiveHandModelActivity(id);
    return this.clientUploadService.uploadImage(file);
  }

  @Post(':id/apply')
  apply(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: ApplyHandModelDto,
  ) {
    return this.service.applyHandModel(id, body);
  }
}
