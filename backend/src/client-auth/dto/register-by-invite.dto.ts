import { WorkShareRegistrationDto } from '../../common/work-share-registration';
import { IsBoolean, IsIn, IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsStrongPassword } from '../../common/validators/password.validator';

export class RegisterByInviteDto extends WorkShareRegistrationDto {
  @ApiProperty({ description: '手机号', example: '13800138000' })
  @IsString()
  @Matches(/^1\d{10}$/, { message: '手机号格式不正确' })
  phone: string;

  @ApiProperty({ description: '密码（至少 8 位，含字母和数字）' })
  @IsString()
  @IsStrongPassword()
  password: string;

  @ApiProperty({ description: '美甲师邀请码（必填，客户仅可通过美甲师邀请注册）', example: 'A3F9K2M7' })
  @IsString()
  @IsNotEmpty({ message: '客户仅可通过美甲师邀请注册，请填写有效邀请码' })
  inviteCode: string;

  @ApiPropertyOptional({ description: '用户昵称', example: '小美' })
  @IsOptional()
  @IsString()
  nickname?: string;

  @ApiPropertyOptional({ description: '注册来源', enum: ['invite', 'card'] })
  @IsOptional()
  @IsIn(['invite', 'card'])
  source?: 'invite' | 'card';

  @ApiPropertyOptional({ description: '确认将同手机号美甲师账号注销并转换为客户账号' })
  @IsOptional()
  @IsBoolean()
  confirmTechnicianConversion?: boolean;
}
