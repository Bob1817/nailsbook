import {
  IsString,
  IsOptional,
  IsInt,
  IsArray,
  ValidateNested,
  IsBoolean,
  ArrayMaxSize,
  MaxLength,
  Matches,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class ShopAddressDto {
  @ApiProperty({ description: '店铺名称', example: '美甲工作室' })
  @IsString()
  name: string;
}

export class CreateClientOrderDto {
  @IsOptional() @IsString() expectedDepositMode?: string;
  @IsOptional() @IsInt() expectedDepositValue?: number;
  @IsOptional() @IsInt() expectedPriceFen?: number;
  @IsOptional() @IsInt() expectedHomeServiceFeeFen?: number;
  @IsOptional() @IsInt() appliedActivityId?: number;
  @IsOptional() @IsInt() expectedDiscountFen?: number;
  @IsOptional() @IsBoolean() quickBooking?: boolean;
  @IsOptional() @IsBoolean() referenceOnly?: boolean;

  @ApiPropertyOptional({ description: '客户端生成的预约申请幂等键' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  applicationKey?: string;

  @ApiProperty({ description: '美甲师ID', example: 1 })
  @IsInt()
  techId: number;

  @ApiProperty({ description: '服务日期', example: '2024-01-15' })
  @IsString()
  serviceDate: string;

  @ApiProperty({ description: '开始时间', example: '14:00' })
  @IsString()
  startTime: string;

  @ApiProperty({ description: '服务类型', example: '到店' })
  @IsString()
  serviceType: string;

  @ApiPropertyOptional({ description: '地址ID（上门服务时使用）', example: 1 })
  @IsOptional()
  @IsInt()
  addressId?: number;

  @ApiPropertyOptional({ description: '备注', example: '请准备粉色系甲油' })
  @IsOptional()
  @IsString()
  remark?: string;

  @ApiPropertyOptional({
    description: '选择的服务项目ID列表（系统选择模式）',
    example: ['svc_1', 'svc_2'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  selectedServiceIds?: string[];

  @ApiPropertyOptional({ description: '自定义需求标题（自定义模式）' })
  @IsOptional()
  @IsString()
  customTitle?: string;

  @ApiPropertyOptional({ description: '自定义需求描述（自定义模式）' })
  @IsOptional()
  @IsString()
  customDescription?: string;

  @ApiPropertyOptional({ description: '自定义需求参考图（自定义模式）' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  customImages?: string[];

  @ApiPropertyOptional({ description: '自定义需求参考的作品 ID，最多 3 个' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @IsInt({ each: true })
  intentWorkIds?: number[];

  @ApiPropertyOptional({ description: '预约同款的来源作品 ID' })
  @IsOptional()
  @IsInt()
  sourceWorkId?: number;

  @ApiPropertyOptional({ description: '来源作品的限时分享授权，提交预约时重新校验' })
  @IsOptional()
  @IsString()
  @Matches(/^[a-f0-9]{48}$/)
  sourceShareToken?: string;

  @ApiPropertyOptional({ description: '预约发起入口，仅用于转化归因' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  attributionSource?: string;

  @ApiPropertyOptional({ description: '店铺地址（到店服务时使用）' })
  @IsOptional()
  @ValidateNested()
  @Type(() => ShopAddressDto)
  shopAddress?: ShopAddressDto;

  @ApiPropertyOptional({
    description: '从聊天发起的预约，跳过服务内容必填校验',
  })
  @IsOptional()
  @IsBoolean()
  chatMode?: boolean;
}
