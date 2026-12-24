import {
  IsArray,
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

export class CreateAssistantDeliveryLinkDto {
  @IsString()
  @IsIn(['basic', 'pro'])
  tier!: 'basic' | 'pro';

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
