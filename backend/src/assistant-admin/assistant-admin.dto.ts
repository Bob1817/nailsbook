import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class AssistantChangelogEntryDto {
  @IsString()
  @MaxLength(40)
  version!: string;

  @IsString()
  @MaxLength(30)
  date!: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  tag?: string;

  @IsArray()
  @IsString({ each: true })
  changes!: string[];
}

export class AssistantFaqEntryDto {
  @IsString()
  @MaxLength(200)
  q!: string;

  @IsString()
  @MaxLength(2000)
  a!: string;
}

export class UpdateAssistantConfigDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  basicPrice?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  basicOriginalPrice?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  basicPromoNote?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  proPrice?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  proOriginalPrice?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  proPromoNote?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  promoBannerNote?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  xianyuUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  xiaohongshuUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  douyinUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  cozeUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  xianyuAccount?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  officialWechatQrUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  trialShareQrUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  trialShareUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  basicShareQrUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  basicShareUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  proShareQrUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  proShareUrl?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AssistantChangelogEntryDto)
  changelog?: AssistantChangelogEntryDto[] | null;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AssistantFaqEntryDto)
  faqs?: AssistantFaqEntryDto[] | null;
}

export class CreateAssistantSkillPackageDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  skillCode?: string;

  @IsString()
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  version?: string;

  @IsString()
  @MaxLength(60)
  stage!: string;

  @IsString()
  @MaxLength(200)
  targetAudience!: string;

  @IsString()
  @MaxLength(40)
  price!: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  originalPrice?: string;

  @IsString()
  @MaxLength(2000)
  description!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  coverImageUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  deliveryQrUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  deliveryUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  workbuddyUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  installGuide?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  xianyuUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  xiaohongshuUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  douyinUrl?: string;

  @IsOptional()
  @IsString()
  @IsIn(['synced', 'pending_release', 'needs_enrichment'])
  releaseStatus?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  updateFreq?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  implementedFeatures?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  pendingFeatures?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  changelog?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  releaseNotes?: string;

  @IsOptional()
  @IsBoolean()
  isListed?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(9999)
  sortOrder?: number;
}

export class UpdateAssistantSkillPackageDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  skillCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  version?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  stage?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  targetAudience?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  price?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  originalPrice?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  coverImageUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  deliveryQrUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  deliveryUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  workbuddyUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  installGuide?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  xianyuUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  xiaohongshuUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  douyinUrl?: string;

  @IsOptional()
  @IsString()
  @IsIn(['synced', 'pending_release', 'needs_enrichment'])
  releaseStatus?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  updateFreq?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  implementedFeatures?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  pendingFeatures?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  changelog?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  releaseNotes?: string;

  @IsOptional()
  @IsBoolean()
  isListed?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(9999)
  sortOrder?: number;
}

export class RegistrySkillItemDto {
  @IsOptional()
  @IsInt()
  order?: number;

  @IsString()
  @MaxLength(80)
  id!: string;

  @IsString()
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsInt()
  stage?: number;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  stage_name?: string;

  @IsOptional()
  price_cny?: number | string;

  @IsString()
  @MaxLength(40)
  version!: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  release_status?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  freq?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  implemented_features?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  pending_features?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  changelog?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  target_audience?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  doubao_share_url?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  workbuddy_url?: string;

  @IsOptional()
  @IsString()
  skill_markdown?: string;
}

export class ImportRegistryPreviewDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RegistrySkillItemDto)
  skills!: RegistrySkillItemDto[];
}

export class ImportRegistryConfirmDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RegistrySkillItemDto)
  skills!: RegistrySkillItemDto[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  selectedSkillCodes?: string[];

  @IsOptional()
  @IsBoolean()
  allowDowngrade?: boolean;
}

export class ToggleAssistantSkillPackageListingDto {
  @IsBoolean()
  isListed!: boolean;
}

export class CreateAssistantDeliveryLinkDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  packageId?: number;

  @IsOptional()
  @IsString()
  @IsIn(['basic', 'pro', 'package'])
  tier?: 'basic' | 'pro' | 'package';

  @IsOptional()
  @IsString()
  @MaxLength(200)
  orderNote?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(72)
  expiresInHours?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  maxOpens?: number;
}

export class TriggerOrderDeliveryLinkDto {
  @IsInt()
  @Min(1)
  packageId!: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  orderNo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  buyerNote?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(72)
  expiresInHours?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  maxOpens?: number;
}

export class CreateAssistantAutoReplyTemplateDto {
  @IsString()
  @MaxLength(100)
  title!: string;

  @IsString()
  @MaxLength(60)
  scene!: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  triggerKeywords?: string;

  @IsString()
  @MaxLength(4000)
  content!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  packageId?: number | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(9999)
  sortOrder?: number;
}

export class UpdateAssistantAutoReplyTemplateDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  scene?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  triggerKeywords?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  content?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  packageId?: number | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(9999)
  sortOrder?: number;
}

export class CreateAssistantOrderDto {
  @IsInt()
  @Min(1)
  packageId!: number;

  @IsString()
  @MaxLength(20)
  phone!: string;

  @IsBoolean()
  agreedRefundPolicy!: boolean;

  @IsOptional()
  @IsString()
  @IsIn(['native', 'h5'])
  tradeType?: 'native' | 'h5';
}

export class ConfirmMockAssistantOrderDto {
  @IsString()
  @MaxLength(20)
  phone!: string;
}

export class SendAssistantOrderSmsDto {
  @IsString()
  @MaxLength(20)
  phone!: string;
}

export class VerifyAssistantOrderSmsDto {
  @IsString()
  @MaxLength(20)
  phone!: string;

  @IsString()
  @MaxLength(10)
  code!: string;
}

export class LookupAssistantOrderByTradeNoDto {
  @IsString()
  @MaxLength(64)
  tradeNo!: string;
}

export class RequestAssistantOrderRefundDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}

export class AdminRefundAssistantOrderDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}

export class ListAdminAssistantOrdersQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(30)
  status?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  keyword?: string;

  @IsOptional()
  @IsString()
  limit?: string;
}

export class ActivateDeliveryVipDto {
  @IsString()
  @MaxLength(20)
  phone!: string;

  @IsString()
  @MaxLength(20)
  confirmPhone!: string;
}

export class SubmitExternalClaimDto {
  @IsString()
  @IsIn(['xiaohongshu', 'xianyu', 'douyin', 'other'])
  platform!: 'xiaohongshu' | 'xianyu' | 'douyin' | 'other';

  @IsString()
  @MaxLength(80)
  externalOrderNo!: string;

  @IsInt()
  @Min(1)
  packageId!: number;

  @IsString()
  @MaxLength(20)
  phone!: string;

  @IsString()
  @MaxLength(20)
  confirmPhone!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  buyerNote?: string;
}

export class RejectExternalClaimDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}

export class ListExternalClaimsQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(30)
  status?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  keyword?: string;

  @IsOptional()
  @IsString()
  limit?: string;
}

export class CreatePendingGiftVipDto {
  @IsString()
  @MaxLength(20)
  phone!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  orderNo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  packageName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;
}

export class ListPendingGiftVipsQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(30)
  status?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  keyword?: string;

  @IsOptional()
  @IsString()
  limit?: string;
}



