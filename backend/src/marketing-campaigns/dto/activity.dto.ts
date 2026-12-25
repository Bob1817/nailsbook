import {
  ArrayMaxSize,
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  IsDateString,
  IsBoolean,
  IsIn,
} from 'class-validator';

export class CreateActivityDto {
  @IsNotEmpty({ message: '活动标题不能为空' })
  @IsString()
  @MaxLength(40, { message: '活动标题最多40个字符' })
  title: string;

  @IsNotEmpty({ message: '活动封面主图不能为空' })
  @IsString()
  coverUrl: string;

  @IsOptional()
  @IsIn(['promo', 'hand_model'], { message: '活动类型不正确' })
  activityType?: string;

  @IsOptional()
  @IsString()
  modelConfig?: string; // JSON string of hand-model config

  @IsOptional()
  promoConfig?: string | Record<string, any>; // JSON string or object of promo config

  @IsOptional()
  @IsBoolean()
  recommendToHero?: boolean;

  @IsOptional()
  @IsString()
  contentBlocks?: string; // JSON string of blocks

  @IsOptional()
  @IsDateString({}, { message: '活动开始时间格式不正确' })
  startTime?: string;

  @IsOptional()
  @IsDateString({}, { message: '活动结束时间格式不正确' })
  endTime?: string;

  @IsOptional()
  @IsBoolean()
  isScheduled?: boolean;

  @IsOptional()
  @IsDateString({}, { message: '定时时间格式不正确' })
  scheduledAt?: string;

  @IsOptional()
  @IsBoolean()
  isDraft?: boolean;
}

export class UpdateActivityDto {
  @IsOptional()
  @IsString()
  @MaxLength(40, { message: '活动标题最多40个字符' })
  title?: string;

  @IsOptional()
  @IsString()
  coverUrl?: string;

  @IsOptional()
  @IsIn(['promo', 'hand_model'], { message: '活动类型不正确' })
  activityType?: string;

  @IsOptional()
  @IsString()
  modelConfig?: string;

  @IsOptional()
  promoConfig?: string | Record<string, any>;

  @IsOptional()
  @IsBoolean()
  recommendToHero?: boolean;

  @IsOptional()
  @IsString()
  contentBlocks?: string;

  @IsOptional()
  @IsDateString({}, { message: '活动开始时间格式不正确' })
  startTime?: string;

  @IsOptional()
  @IsDateString({}, { message: '活动结束时间格式不正确' })
  endTime?: string;

  @IsOptional()
  @IsBoolean()
  isScheduled?: boolean;

  @IsOptional()
  @IsDateString({}, { message: '定时时间格式不正确' })
  scheduledAt?: string;

  @IsOptional()
  @IsBoolean()
  isDraft?: boolean;
}

export class SetHeroRecommendationDto {
  @IsNotEmpty()
  @IsBoolean()
  recommendToHero: boolean;
}

export class ApplyHandModelDto {
  @IsNotEmpty({ message: '请输入称呼或姓名' })
  @IsString()
  @MaxLength(30, { message: '姓名最多30个字符' })
  clientName: string;

  @IsNotEmpty({ message: '请输入联系手机号' })
  @IsString()
  @MaxLength(20, { message: '手机号格式不正确' })
  clientPhone: string;

  @IsOptional()
  @IsString()
  @MaxLength(40, { message: '微信号最多40个字符' })
  clientWechat?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  preferredDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200, { message: '备注最多200个字符' })
  note?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3, { message: '最多上传3张手部照片' })
  @IsString({ each: true })
  handPhotoUrls?: string[];
}

export class UpdateActivityBookingStatusDto {
  @IsNotEmpty()
  @IsIn(['pending', 'confirmed', 'cancelled'], { message: '报名状态不正确' })
  status: string;

  @IsOptional()
  @IsString()
  @MaxLength(120, { message: '婉拒原因最多120个字符' })
  rejectReason?: string;
}

export class MatchPromoLineDto {
  @IsOptional()
  @IsString()
  servicePublicId?: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  unitPriceFen?: number;

  @IsOptional()
  quantity?: number;
}

export class MatchPromoDto {
  @IsOptional()
  techId?: number;

  @IsOptional()
  clientUserId?: number;

  @IsOptional()
  customerId?: number;

  @IsOptional()
  @IsString()
  serviceDate?: string;

  @IsOptional()
  @IsString()
  startTime?: string;

  @IsOptional()
  @IsString()
  serviceType?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  selectedServiceIds?: string[];

  @IsOptional()
  @IsArray()
  items?: MatchPromoLineDto[];

  @IsOptional()
  sourceWorkId?: number;

  @IsOptional()
  sourceWorkPriceFen?: number;

  @IsOptional()
  subtotalFen?: number;
}
