import { publicHomeSettings } from '../technicians/service-forms';
import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Optional,
  Param,
  ParseIntPipe,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { PrismaService } from '../common/prisma/prisma.service';
import { bookingReadiness } from '../technicians/booking-readiness';
import {
  isLaunchTechnician,
  isMiniProgramAuditMode,
} from '../common/miniprogram-launch-mode';
import { WorkShareCodeService } from './work-share-code.service';

const UPLOAD_BASE_URL = process.env.UPLOAD_BASE_URL || 'http://localhost:3000';

function toAbsoluteUrl(url: string | null): string | null {
  if (!url) return null;
  return url.startsWith('http') ? url : `${UPLOAD_BASE_URL}${url}`;
}

function parseJsonObject(value: string | null): Record<string, unknown> | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function parseJsonArray(value: string | null): unknown[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const ARTIST_TIER_LABELS: Record<string, string> = {
  free: '自由美甲师',
  starter: '资深美甲师',
  advanced: '高级美甲师',
  pro: '高级美甲师',
  demo_unlimited: '高级美甲师',
  ultimate: '品牌工作室',
  enterprise: '品牌工作室',
};

function resolveArtistTier(planCode?: string | null): { code: string; title: string } {
  const normalized = String(planCode || 'free')
    .trim()
    .toLowerCase()
    .replace(/_(monthly|quarterly|yearly|permanent|m|q|y|p)$/i, '') || 'free';
  const code = normalized === 'demo_unlimited'
    ? 'advanced'
    : (ARTIST_TIER_LABELS[normalized] ? normalized : 'free');
  return {
    code,
    title: ARTIST_TIER_LABELS[normalized] || '自由美甲师',
  };
}

@ApiTags('公开-美甲师名片')
@Controller('public/artist')
export class PublicArtistController {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly shareCodes?: WorkShareCodeService,
  ) {}

  @Get('id/:id')
  @ApiOperation({ summary: '通过 ID 获取美甲师公开经营主页' })
  async getBusinessPage(@Param('id', ParseIntPipe) id: number) {
    return this.getPublicCard({ id });
  }

  @Get('id/:id/share-code')
  @ApiOperation({ summary: '获取美甲师主页分享小程序码' })
  async getArtistShareCode(@Param('id', ParseIntPipe) id: number) {
    const technician = await this.prisma.technician.findFirst({
      where: { id, status: 'active' },
      select: { id: true },
    });
    if (!technician || !isLaunchTechnician(technician.id)) {
      throw new NotFoundException('美甲师不存在或未启用');
    }
    if (!this.shareCodes) throw new BadRequestException('分享服务暂不可用');
    return this.shareCodes.generateForArtist(id);
  }

  @Get('id/:id/shop-share-code')
  @ApiOperation({ summary: '获取店铺主页分享小程序码' })
  async getShopShareCode(
    @Param('id', ParseIntPipe) id: number,
    @Query('shopIndex') shopIndexRaw?: string,
  ) {
    const technician = await this.prisma.technician.findFirst({
      where: { id, status: 'active' },
      select: { id: true },
    });
    if (!technician || !isLaunchTechnician(technician.id)) {
      throw new NotFoundException('美甲师不存在或未启用');
    }
    if (!this.shareCodes) throw new BadRequestException('分享服务暂不可用');
    const parsedIndex = shopIndexRaw !== undefined && shopIndexRaw !== '' ? Number(shopIndexRaw) : undefined;
    const shopIndex = Number.isInteger(parsedIndex) && parsedIndex! >= 0 ? parsedIndex : undefined;
    return this.shareCodes.generateForShop(id, shopIndex);
  }

  @Get('id/:id/shop-guidance')
  @ApiOperation({ summary: '获取无需登录的公开店铺到店指引' })
  async getShopGuidance(
    @Param('id', ParseIntPipe) id: number,
    @Query('shopName') shopName?: string,
    @Query('address') address?: string,
  ) {
    const technician = await this.prisma.technician.findFirst({
      where: { id, status: 'active' },
      select: { id: true, name: true, shopAddresses: true },
    });
    if (!technician || !isLaunchTechnician(technician.id)) {
      throw new NotFoundException('美甲师不存在或未启用');
    }
    const normalizedAddress = String(address || '').replace(/\s+/g, '');
    const shops = parseJsonArray(technician.shopAddresses).filter(
      (item: any) => item && item.enabled !== false && item.guidance?.enabled === true,
    ) as any[];
    const shop = shops.find((item: any) => {
      if (shopName && item.name === shopName) return true;
      const fullAddress = [item.province, item.city, item.district, item.detailAddress]
        .filter(Boolean).join('').replace(/\s+/g, '');
      const detailAddress = String(item.detailAddress || '').replace(/\s+/g, '');
      return normalizedAddress && (
        fullAddress === normalizedAddress ||
        (detailAddress && normalizedAddress.includes(detailAddress)) ||
        fullAddress.includes(normalizedAddress)
      );
    }) || (shops.length === 1 ? shops[0] : null);
    if (!shop) throw new NotFoundException('到店指引不存在或未公开');

    const section = (value: any) => {
      const blocks = Array.isArray(value?.blocks) ? value.blocks.map((block: any) => (
        block?.type === 'image'
          ? { ...block, url: toAbsoluteUrl(block.url) }
          : block
      )).filter(Boolean) : [];
      return {
        blocks,
        text: typeof value?.text === 'string' ? value.text : '',
        images: Array.isArray(value?.images) ? value.images.map((url: string) => toAbsoluteUrl(url)) : [],
      };
    };
    return {
      technicianId: technician.id,
      technicianName: technician.name,
      shop: {
        id: shop.id,
        name: shop.name,
        province: shop.province,
        city: shop.city,
        district: shop.district,
        detailAddress: shop.detailAddress,
        latitude: shop.latitude,
        longitude: shop.longitude,
      },
      guidance: {
        enabled: true,
        metro: section(shop.guidance.metro),
        bus: section(shop.guidance.bus),
        driving: section(shop.guidance.driving),
      },
    };
  }

  @Get(':code')
  @ApiOperation({ summary: '通过邀请码获取美甲师公开名片（不含作品）' })
  @ApiParam({ name: 'code', type: String, description: '美甲师邀请码' })
  @ApiResponse({ status: 200, description: '返回美甲师名片信息' })
  @ApiResponse({ status: 404, description: '美甲师不存在或未启用' })
  async getCard(@Param('code') code: string) {
    return this.getPublicCard({ invitationCode: code });
  }

  private async getPublicCard(where: { id?: number; invitationCode?: string }) {
    const technician = await this.prisma.technician.findFirst({
      where: { ...where, status: { in: ['active', 'inactive'] } },
    });

    if (!technician) {
      throw new NotFoundException('美甲师不存在或未启用');
    }
    if (!isLaunchTechnician(technician.id)) {
      throw new NotFoundException('美甲师不存在或未启用');
    }

    // 邀请落地页只用于识别美甲师和完成注册，不向未登录访客下发作品。
    const works: never[] = [];
    const readiness = bookingReadiness(technician);

    // Get qualifications
    const qualifications = await this.prisma.technicianQualification.findMany({
      where: { technicianId: technician.id },
      orderBy: [{ sortOrder: 'asc' }, { year: 'desc' }],
    });

    // Get featured comments with review details
    const featuredComments =
      await this.prisma.technicianFeaturedComment.findMany({
        where: { technicianId: technician.id },
        orderBy: { sortOrder: 'asc' },
        take: 5,
      });

    const featuredReviews: Array<{
      id: number;
      content: string | null;
      rating: number;
      client: { id: number; name: string; avatarUrl: string | null };
      createdAt: Date;
    } | null> = [];

    for (const fc of featuredComments) {
      const review = await this.prisma.serviceReview.findUnique({
        where: { id: fc.commentId },
        include: {
          clientUser: {
            select: {
              id: true,
              nickname: true,
              avatarUrl: true,
            },
          },
        },
      });
      if (review) {
        featuredReviews.push({
          id: review.id,
          content: review.content,
          rating: review.rating,
          client: {
            id: review.clientUser.id,
            name: review.clientUser.nickname || '匿名用户',
            avatarUrl: toAbsoluteUrl(review.clientUser.avatarUrl),
          },
          createdAt: review.createdAt,
        });
      }
    }

    const likeCount = 0;
    const favoriteCount = 0;

    // Get rating from service reviews
    const reviews = await this.prisma.serviceReview.findMany({
      where: { technicianId: technician.id },
      select: { rating: true },
    });
    const avgRating =
      reviews.length > 0
        ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
        : null;
    const followerCount = await this.prisma.technicianFollow.count({
      where: { technicianId: technician.id },
    });
    const activeSub = this.prisma.technicianSubscription?.findFirst
      ? await this.prisma.technicianSubscription.findFirst({
          where: {
            technicianId: technician.id,
            status: 'active',
            OR: [{ expiredAt: null }, { expiredAt: { gt: new Date() } }],
          },
          include: { plan: { select: { code: true } } },
          orderBy: { id: 'desc' },
        })
      : null;
    const artistTier = resolveArtistTier(activeSub?.plan?.code);

    const auditMode = isMiniProgramAuditMode();
    const socialMedia: Record<string, any> = parseJsonObject(technician.socialMedia) || {};
    const protectWechat = socialMedia.protectWechat === true;
    const qrCodeUrl = typeof socialMedia.wechatQrCodeUrl === 'string'
      ? toAbsoluteUrl(socialMedia.wechatQrCodeUrl)
      : null;
    if (qrCodeUrl) socialMedia.wechatQrCodeUrl = qrCodeUrl;
    for (const key of ['xiaohongshu', 'douyin', 'weibo']) {
      const entry = socialMedia[key];
      if (entry && typeof entry === 'object' && typeof entry.qrCodeUrl === 'string' && entry.qrCodeUrl) {
        socialMedia[key] = { ...entry, qrCodeUrl: toAbsoluteUrl(entry.qrCodeUrl) };
      }
    }

    return {
      artist: {
        acceptingBookings: technician.status === 'active',
        id: technician.id,
        name: technician.name,
        avatarUrl: toAbsoluteUrl(technician.avatarUrl),
        coverImageUrl: toAbsoluteUrl(technician.coverImageUrl),
        city: technician.city,
        serviceArea: technician.serviceArea,
        bio: technician.bio,
        servicePhilosophy: technician.servicePhilosophy,
        bookingNotes: technician.bookingNotes,
        styleTags: parseJsonArray(technician.styleTags),
        isVerified: technician.isVerified,
        artistTierCode: artistTier.code,
        artistTierTitle: artistTier.title,
        homeService: auditMode ? false : technician.homeService,
        homeServiceSettings: publicHomeSettings(technician.homeServiceSettings),
        shopService: technician.shopService,
        protectWechat,
        auditMode,
        invitationCode: technician.invitationCode,
        serviceItems: parseJsonArray(technician.serviceItems).filter(
          (item: any) => item && item.isActive !== false,
        ),
        shopAddresses: parseJsonArray(technician.shopAddresses)
          .filter((item: any) => item && item.enabled !== false)
          .map((item: any) => ({
            ...item,
            photos: Array.isArray(item.photos)
              ? item.photos.map((url: string) => toAbsoluteUrl(url)).filter(Boolean)
              : [],
            qualifications: Array.isArray(item.qualifications)
              ? item.qualifications.map((qualification: any) => ({
                  name: qualification?.name,
                  imageUrl: toAbsoluteUrl(qualification?.imageUrl || null),
                })).filter((qualification: any) => qualification.name)
              : [],
          })),
        serviceSchedule: parseJsonObject(technician.serviceSchedule),
        socialMedia,
        followerCount,
        stats: {
          followerCount,
          likeCount,
          favoriteCount,
          workCount: works.length,
          rating: avgRating ? Math.round(avgRating * 10) / 10 : null,
          reviewCount: reviews.length,
        },
        bookingReady: readiness.ready,
        bookingReadinessIssues: readiness.issues,
      },
      auditMode,
      works,
      qualifications: qualifications.map((q) => ({
        id: q.id,
        type: q.type,
        title: q.title,
        detail: q.detail,
        organization: q.organization,
        year: q.year,
        month: q.month,
        imageUrl: toAbsoluteUrl(q.imageUrl),
        isVerified: q.isVerified,
      })),
      featuredReviews,
    };
  }
}
