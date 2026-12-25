import { IsIn, IsInt, Min, Max } from 'class-validator';
class PricingSettingsDto {
  @IsIn(['none', 'fixed', 'percentage']) depositMode: string;
  @IsInt() @Min(0) @Max(100000000) depositValue: number;
}
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBody,
} from '@nestjs/swagger';
import { TechnicianJwtAuthGuard } from '../technician-auth/technician-jwt-auth.guard';
import { TouristGuard } from '../technician-auth/tourist.guard';
import { TechnicianServicesService } from './technician-services.service';

@ApiTags('美甲师-服务')
@ApiBearerAuth()
@Controller('technician/services')
@UseGuards(TechnicianJwtAuthGuard, TouristGuard)
export class TechnicianServicesController {
  constructor(
    private readonly technicianServicesService: TechnicianServicesService,
  ) {}

  @Get()
  @ApiOperation({ summary: '获取服务列表' })
  @ApiResponse({ status: 200, description: '返回服务列表' })
  @ApiResponse({ status: 401, description: '未授权' })
  list(@Req() request: { user: { technicianId: number } }) {
    return this.technicianServicesService.list(request.user.technicianId);
  }

  @Post()
  @ApiOperation({ summary: '创建服务' })
  @ApiBody({
    schema: {
      properties: {
        name: { type: 'string', description: '服务名称' },
        description: { type: 'string', description: '服务描述' },
        category: {
          type: 'string',
          enum: [
            'basic_care',
            'color_style',
            'extension_reinforcement',
            'removal',
            'surcharge_home',
            'surcharge_night',
            'surcharge_holiday',
          ],
          description: '服务分类',
        },
        priceType: { type: 'string', enum: ['fixed', 'starting'], description: '定价方式：fixed 一口价，starting 起步价（¥X起）' },
        price: { type: 'number', description: '参考价格' },
        durationMinutes: { type: 'number', description: '预计服务时长（分钟）' },
        depositMode: { type: 'string', enum: ['none', 'fixed', 'percentage'], description: '定金模式' },
        depositValue: { type: 'number', description: '定金值（fixed: 分, percentage: 万分比）' },
      },
      required: ['name', 'category'],
    },
  })
  @ApiResponse({ status: 200, description: '服务创建成功' })
  @ApiResponse({ status: 400, description: '参数校验失败' })
  @ApiResponse({ status: 401, description: '未授权' })
  create(
    @Req() request: { user: { technicianId: number } },
    @Body()
    body: {
      name: string;
      description?: string;
      category:
        | 'basic_care'
        | 'color_style'
        | 'extension_reinforcement'
        | 'removal' | 'surcharge_home' | 'surcharge_night' | 'surcharge_holiday';
      priceType?: 'fixed' | 'starting';
      price?: number;
      durationMinutes?: number;
      depositMode?: string;
      depositValue?: number;
    },
  ) {
    return this.technicianServicesService.create(
      request.user.technicianId,
      body,
    );
  }

  @Get('pricing-settings')
  pricingSettings(@Req() request: { user: { technicianId: number } }) {
    return this.technicianServicesService.pricingSettings(request.user.technicianId);
  }

  @Patch('pricing-settings')
  updatePricingSettings(@Req() request: { user: { technicianId: number } }, @Body() body: PricingSettingsDto) {
    return this.technicianServicesService.updatePricingSettings(request.user.technicianId, body);
  }

  @Get('loyalty-settings')
  loyaltySettings(@Req() request: { user: { technicianId: number } }) {
    return this.technicianServicesService.loyaltySettings(request.user.technicianId);
  }

  @Patch('loyalty-settings')
  updateLoyaltySettings(@Req() request: { user: { technicianId: number } }, @Body() body: unknown) {
    return this.technicianServicesService.updateLoyaltySettings(request.user.technicianId, body);
  }

  @Patch(':id')
  @ApiOperation({ summary: '更新服务' })
  @ApiParam({ name: 'id', type: String, description: '服务ID' })
  @ApiBody({
    schema: {
      properties: {
        name: { type: 'string', description: '服务名称' },
        description: { type: 'string', description: '服务描述' },
        category: {
          type: 'string',
          enum: [
            'basic_care',
            'color_style',
            'extension_reinforcement',
            'removal',
            'surcharge_home',
            'surcharge_night',
            'surcharge_holiday',
          ],
          description: '服务分类',
        },
        isActive: { type: 'boolean', description: '是否启用' },
        sortOrder: { type: 'number', description: '排序顺序' },
        priceType: { type: 'string', enum: ['fixed', 'starting'], description: '定价方式：fixed 一口价，starting 起步价（¥X起）' },
        price: { type: 'number', description: '参考价格' },
        durationMinutes: { type: 'number', description: '预计服务时长（分钟）' },
        depositMode: { type: 'string', enum: ['none', 'fixed', 'percentage'], description: '定金模式' },
        depositValue: { type: 'number', description: '定金值（fixed: 分, percentage: 万分比）' },
      },
    },
  })
  @ApiResponse({ status: 200, description: '服务更新成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  @ApiResponse({ status: 404, description: '服务不存在' })
  update(
    @Req() request: { user: { technicianId: number } },
    @Param('id') id: string,
    @Body()
    body: {
      name?: string;
      description?: string;
      category?:
        | 'basic_care'
        | 'color_style'
        | 'extension_reinforcement'
        | 'removal' | 'surcharge_home' | 'surcharge_night' | 'surcharge_holiday';
      isActive?: boolean;
      sortOrder?: number;
      priceType?: 'fixed' | 'starting';
      price?: number;
      durationMinutes?: number;
      depositMode?: string;
      depositValue?: number;
    },
  ) {
    return this.technicianServicesService.update(
      request.user.technicianId,
      id,
      body,
    );
  }

  @Patch(':id/toggle')
  @ApiOperation({ summary: '切换服务状态' })
  @ApiParam({ name: 'id', type: String, description: '服务ID' })
  @ApiResponse({ status: 200, description: '状态切换成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  @ApiResponse({ status: 404, description: '服务不存在' })
  toggle(
    @Req() request: { user: { technicianId: number } },
    @Param('id') id: string,
  ) {
    return this.technicianServicesService.toggleStatus(
      request.user.technicianId,
      id,
    );
  }

  @Delete(':id')
  @ApiOperation({ summary: '删除服务' })
  @ApiParam({ name: 'id', type: String, description: '服务ID' })
  @ApiResponse({ status: 200, description: '服务删除成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  @ApiResponse({ status: 404, description: '服务不存在' })
  remove(
    @Req() request: { user: { technicianId: number } },
    @Param('id') id: string,
  ) {
    return this.technicianServicesService.delete(request.user.technicianId, id);
  }
}
