import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, IsString, MaxLength } from 'class-validator';
import { DashboardService } from './dashboard.service';

export class RecordPlatformFunnelEventDto {
  @IsString()
  @MaxLength(120)
  visitorId: string;

  @IsString()
  @IsIn(['home_view', 'register_view', 'guest_enter', 'register_submit'])
  eventType: 'home_view' | 'register_view' | 'guest_enter' | 'register_submit';

  @IsOptional()
  @IsString()
  @IsIn(['website', 'wxapp'])
  platform?: 'website' | 'wxapp';

  @IsOptional()
  @IsString()
  @MaxLength(40)
  sourceChannel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  pagePath?: string;

  @IsOptional()
  @IsInt()
  technicianId?: number;
}

@ApiTags('公开-转化漏斗埋点')
@Controller('public/funnel-events')
export class PublicFunnelEventsController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Post()
  @HttpCode(200)
  @ApiOperation({ summary: '上报平台访问与注册漏斗事件（按天去重）' })
  record(@Body() dto: RecordPlatformFunnelEventDto) {
    return this.dashboardService.recordFunnelEvent(dto);
  }
}
