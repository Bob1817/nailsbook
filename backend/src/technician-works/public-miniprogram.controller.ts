import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { WorkShareCodeService } from './work-share-code.service';

@ApiTags('公开-小程序拉起链接')
@Controller('public/miniprogram')
export class PublicMiniprogramController {
  constructor(private readonly shareCodes: WorkShareCodeService) {}

  @Get('launch-link')
  @ApiOperation({ summary: '获取移动端拉起小程序的 URL Link 与明文 URL Scheme' })
  @ApiQuery({
    name: 'target',
    required: false,
    description: '跳转目标：login（默认）/ artist / home',
  })
  @ApiQuery({ name: 'phone', required: false, description: '可选：带入登录页的手机号' })
  @ApiQuery({ name: 'artistId', required: false, description: '可选：美甲师主页 ID' })
  async getLaunchLink(
    @Query('target') target?: string,
    @Query('phone') phone?: string,
    @Query('artistId') artistId?: string,
  ) {
    let path = 'pages/login/index';
    const params = new URLSearchParams();

    if (target === 'artist') {
      path = 'pages/client/artist-home/index';
      const parsedId = Number(artistId);
      if (Number.isInteger(parsedId) && parsedId > 0) {
        params.set('artistId', String(parsedId));
      }
    } else if (target === 'home') {
      path = 'pages/technician/home/index';
    } else if (phone && /^1\d{10}$/.test(phone.trim())) {
      params.set('phone', phone.trim());
    }

    return this.shareCodes.generateLaunchLink({
      path,
      query: params.toString() || undefined,
    });
  }
}
