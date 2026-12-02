import { IsBoolean, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class CancelOrderDto {
  @IsOptional() @IsString() @MaxLength(200) reason?: string;
  @IsOptional() @IsBoolean() refundDeposit?: boolean;
  @IsOptional()
  @IsIn(['normal', 'no_show', 'late_reschedule'])
  cancelCategory?: 'normal' | 'no_show' | 'late_reschedule';
}
