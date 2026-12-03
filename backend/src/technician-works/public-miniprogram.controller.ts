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
    description: '跳转目标：login（默认）/ artist / work / quote / shop / home',
  })
  @ApiQuery({ name: 'phone', required: false, description: '可选：带入登录页的手机号' })
  @ApiQuery({ name: 'artistId', required: false, description: '可选：美甲师主页 ID' })
  @ApiQuery({ name: 'workId', required: false, description: '可选：作品 ID' })
  @ApiQuery({ name: 'shareToken', required: false, description: '可选：作品分享授权 Token' })
  @ApiQuery({ name: 'token', required: false, description: '可选：报价单公开 Token' })
  @ApiQuery({ name: 'shopIndex', required: false, description: '可选：门店索引' })
  async getLaunchLink(
    @Query('target') target?: string,
    @Query('phone') phone?: string,
    @Query('artistId') artistId?: string,
    @Query('workId') workId?: string,
    @Query('shareToken') shareToken?: string,
    @Query('token') token?: string,
    @Query('shopIndex') shopIndex?: string,
  ) {
    let path = 'pages/login/index';
    const params = new URLSearchParams();

    if (target === 'artist') {
      path = 'pages/client/artist-home/index';
      const parsedId = Number(artistId);
      if (Number.isInteger(parsedId) && parsedId > 0) {
        params.set('id', String(parsedId));
        params.set('artistId', String(parsedId));
      }
    } else if (target === 'work') {
      path = 'pages/client/public-work/index';
      const cleanShareToken = String(shareToken || '').trim();
      const parsedWorkId = Number(workId);
      if (/^[a-f0-9]{48}$/i.test(cleanShareToken)) {
        params.set('shareToken', cleanShareToken);
      } else if (Number.isInteger(parsedWorkId) && parsedWorkId > 0) {
        params.set('id', String(parsedWorkId));
      }
    } else if (target === 'quote') {
      path = 'pages/client/quote-confirm/index';
      const cleanToken = String(token || '').trim();
      if (/^[a-f0-9]{48}$/i.test(cleanToken)) {
        params.set('token', cleanToken);
      }
    } else if (target === 'shop') {
      path = 'pages/client/shop-guidance/index';
      const parsedId = Number(artistId);
      if (Number.isInteger(parsedId) && parsedId > 0) {
        params.set('techId', String(parsedId));
      }
      const parsedIdx = Number(shopIndex);
      if (Number.isInteger(parsedIdx) && parsedIdx >= 0) {
        params.set('shopIndex', String(parsedIdx));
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
