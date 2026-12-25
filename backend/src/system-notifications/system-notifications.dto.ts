import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class SaveSystemAnnouncementDto {
  @IsString()
  @MinLength(1, { message: '通知标题不能为空' })
  @MaxLength(120, { message: '通知标题不能超过 120 字' })
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  summary?: string;

  @IsString()
  @MinLength(1, { message: '通知内容不能为空' })
  @MaxLength(4000, { message: '通知内容不能超过 4000 字' })
  content!: string;

  @IsOptional()
  @IsIn(['all', 'client', 'technician'])
  audience?: 'all' | 'client' | 'technician';

  @IsOptional()
  @IsIn(['message', 'popup'])
  deliveryMode?: 'message' | 'popup';

  @IsOptional()
  @IsBoolean()
  showOfficialContact?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  developerWechat?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  developerQrCodeUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  groupName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  groupDesc?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  groupQrCodeUrl?: string;

  @IsOptional()
  @IsBoolean()
  publishNow?: boolean;
}

export class UpdateOfficialContactDto {
  @IsOptional()
  @IsString()
  @MaxLength(60)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  subtitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  officialAccountName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  officialAccountId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  officialAccountDesc?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  officialAccountQrUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  developerLabel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  developerWechat?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  developerDesc?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  developerQrUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  groupName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  groupDesc?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  groupQrUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  serviceHours?: string;
}
