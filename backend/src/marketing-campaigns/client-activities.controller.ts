import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { clientUploadMulterOptions } from '../client-upload/client-upload.config';
import { ClientUploadService } from '../client-upload/client-upload.service';
import { ApplyHandModelDto } from './dto/activity.dto';
import { MarketingCampaignsService } from './marketing-campaigns.service';

@Controller('client/activities')
export class ClientActivitiesController {
  constructor(
    private readonly service: MarketingCampaignsService,
    private readonly clientUploadService: ClientUploadService,
  ) {}

  @Get(':id')
  detail(@Param('id', ParseIntPipe) id: number) {
    return this.service.getClientActivity(id);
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
