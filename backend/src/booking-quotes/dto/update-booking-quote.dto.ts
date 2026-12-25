import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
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
import { BookingQuoteLineDto } from './create-booking-quote.dto';

export class UpdateBookingQuoteDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  version?: number;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  clientName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  requirement?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(9)
  @IsString({ each: true })
  referenceImages?: string[];

  @IsOptional()
  @IsIn(['到店美甲', '上门美甲'])
  serviceType?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => BookingQuoteLineDto)
  lines?: BookingQuoteLineDto[];

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100000000)
  finalPriceFen?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1440)
  totalDurationMinutes?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  validDays?: number;

  @IsOptional()
  @IsIn(['classic', 'christmas', 'new_year', 'spring_festival'])
  themeKey?: 'classic' | 'christmas' | 'new_year' | 'spring_festival';

  @IsOptional()
  @IsString()
  @MaxLength(60)
  greetingNote?: string;
}
