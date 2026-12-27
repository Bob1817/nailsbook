import {
  Controller,
  Delete,
  Get,
  ParseIntPipe,
  Patch,
  Post,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBody,
} from '@nestjs/swagger';
import { CustomersService } from './customers.service';
import { TechnicianJwtAuthGuard } from '../technician-auth/technician-jwt-auth.guard';
import { TouristGuard } from '../technician-auth/tourist.guard';
import { CreateCustomerFollowUpDto } from './dto/create-customer-follow-up.dto';

@ApiTags('美甲师-客户')
@ApiBearerAuth()
@Controller('technician/customers')
@UseGuards(TechnicianJwtAuthGuard, TouristGuard)
export class TechnicianCustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Get()
  @ApiOperation({ summary: '获取客户列表' })
  @ApiQuery({
    name: 'search',
    type: String,
    description: '搜索关键词',
    required: false,
  })
  @ApiQuery({
    name: 'tags',
    type: String,
    description: '标签筛选',
    required: false,
  })
  @ApiResponse({ status: 200, description: '返回客户列表' })
  @ApiResponse({ status: 401, description: '未授权' })
  findAll(
    @Req() request: { user: { technicianId: number } },
    @Query('search') search?: string,
    @Query('tags') tags?: string,
  ) {
    return this.customersService.findAll(
      1,
      100,
      request.user.technicianId,
      search,
      tags,
    );
  }

  @Post()
  @ApiOperation({ summary: '手动新建客户' })
  @ApiResponse({ status: 201, description: '客户创建成功' })
  create(
    @Req() request: { user: { technicianId: number } },
    @Body()
    body: {
      name: string;
      phone?: string;
      wechat?: string;
      notes?: string;
      tags?: string;
    },
  ) {
    return this.customersService.createForTechnician(
      request.user.technicianId,
      body,
    );
  }

  @Post('import')
  @ApiOperation({ summary: '批量导入客户' })
  @ApiResponse({ status: 201, description: '批量导入完成' })
  batchImport(
    @Req() request: { user: { technicianId: number } },
    @Body()
    body: {
      customers: Array<{
        name: string;
        phone?: string;
        wechat?: string;
        notes?: string;
        tags?: string;
      }>;
    },
  ) {
    return this.customersService.batchImportForTechnician(
      request.user.technicianId,
      body?.customers,
    );
  }

  @Get('tags')
  @ApiOperation({ summary: '获取客户标签列表' })
  @ApiResponse({ status: 200, description: '返回标签列表' })
  @ApiResponse({ status: 401, description: '未授权' })
  getTags(@Req() request: { user: { technicianId: number } }) {
    return this.customersService.getDistinctTags(request.user.technicianId);
  }

  @Get('tag-templates')
  @ApiOperation({ summary: '获取客户标签模板' })
  getTagTemplates(
    @Req() request: { user: { technicianId: number } },
    @Query('type') type?: 'customer' | 'work',
  ) {
    return this.customersService.getTagTemplates(
      request.user.technicianId,
      type === 'work' ? 'work' : 'customer',
    );
  }

  @Post('tag-templates')
  @ApiOperation({ summary: '新增客户标签模板' })
  createTagTemplate(
    @Req() request: { user: { technicianId: number } },
    @Body() body: { name: string; type?: 'customer' | 'work' },
  ) {
    return this.customersService.createTagTemplate(
      request.user.technicianId,
      body.name,
      body.type === 'work' ? 'work' : 'customer',
    );
  }

  @Delete('tag-templates/:templateId')
  @ApiOperation({ summary: '删除客户标签模板' })
  deleteTagTemplate(
    @Req() request: { user: { technicianId: number } },
    @Param('templateId') templateId: string,
  ) {
    return this.customersService.deleteTagTemplate(
      request.user.technicianId,
      templateId,
    );
  }

  @Get('follow-ups/today')
  @ApiOperation({ summary: '获取今日待跟进客户' })
  getTodayFollowUps(@Req() request: { user: { technicianId: number } }) {
    return this.customersService.getTodayFollowUps(request.user.technicianId);
  }

  @Get('maintenance-due')
  @ApiOperation({ summary: '获取复购周期已到期或3天内到期的老客列表（含上次档案与推荐话术）' })
  getMaintenanceDue(@Req() request: { user: { technicianId: number } }) {
    return this.customersService.getMaintenanceDue(request.user.technicianId);
  }

  @Post(':id/maintenance-action')
  @ApiOperation({ summary: '处理老客复购提醒（已关怀/推迟7天/暂不提醒）' })
  handleMaintenanceAction(
    @Req() request: { user: { technicianId: number } },
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { action: 'contacted' | 'snooze_7d' | 'dismiss'; note?: string },
  ) {
    return this.customersService.handleMaintenanceAction(
      id,
      request.user.technicianId,
      body.action,
      body.note,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: '获取客户详情' })
  @ApiParam({ name: 'id', type: Number, description: '客户ID' })
  @ApiResponse({ status: 200, description: '返回客户详情' })
  @ApiResponse({ status: 401, description: '未授权' })
  @ApiResponse({ status: 404, description: '客户不存在' })
  findOne(
    @Req() request: { user: { technicianId: number } },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.customersService.findOneForTechnician(
      id,
      request.user.technicianId,
    );
  }

  @Post(':id/follow-ups')
  @ApiOperation({ summary: '创建客户跟进记录' })
  createFollowUp(
    @Req() request: { user: { technicianId: number } },
    @Param('id', ParseIntPipe) id: number,
    @Body() body: CreateCustomerFollowUpDto,
  ) {
    return this.customersService.createFollowUp(
      id,
      request.user.technicianId,
      body,
    );
  }

  @Patch(':id/follow-ups/:followUpId/complete')
  @ApiOperation({ summary: '完成客户跟进记录' })
  completeFollowUp(
    @Req() request: { user: { technicianId: number } },
    @Param('id', ParseIntPipe) id: number,
    @Param('followUpId', ParseIntPipe) followUpId: number,
  ) {
    return this.customersService.completeFollowUp(
      id,
      followUpId,
      request.user.technicianId,
    );
  }

  @Post(':id/profile-facts')
  @ApiOperation({ summary: '把客户自述确认并写入客户档案' })
  @ApiParam({ name: 'id', type: Number, description: '客户ID' })
  createProfileFact(
    @Req() request: { user: { technicianId: number } },
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { category: string; content: string },
  ) {
    return this.customersService.createProfileFact(
      id,
      request.user.technicianId,
      body.category,
      body.content,
    );
  }

  @Patch(':id/profile-facts/:factId')
  @ApiOperation({ summary: '确认或忽略客户档案信息' })
  @ApiParam({ name: 'id', type: Number, description: '客户ID' })
  @ApiParam({ name: 'factId', type: Number, description: '档案信息ID' })
  updateProfileFact(
    @Req() request: { user: { technicianId: number } },
    @Param('id', ParseIntPipe) id: number,
    @Param('factId', ParseIntPipe) factId: number,
    @Body() body: { status: 'active' | 'inactive' },
  ) {
    return this.customersService.updateProfileFact(
      id,
      factId,
      request.user.technicianId,
      body.status,
    );
  }

  @Patch(':id/tags')
  @ApiOperation({ summary: '更新客户标签' })
  @ApiParam({ name: 'id', type: Number, description: '客户ID' })
  @ApiBody({
    schema: {
      properties: { tags: { type: 'string', description: '客户标签' } },
    },
  })
  @ApiResponse({ status: 200, description: '标签更新成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  @ApiResponse({ status: 404, description: '客户不存在' })
  updateTags(
    @Req() request: { user: { technicianId: number } },
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { tags: string },
  ) {
    return this.customersService.updateTags(
      id,
      request.user.technicianId,
      body.tags,
    );
  }

  @Patch(':id/name')
  @ApiOperation({ summary: '更新客户备注名（仅美甲师可见）' })
  @ApiParam({ name: 'id', type: Number, description: '客户ID' })
  @ApiBody({
    schema: {
      properties: { name: { type: 'string', description: '客户备注名' } },
    },
  })
  @ApiResponse({ status: 200, description: '备注名更新成功' })
  @ApiResponse({ status: 401, description: '未授权' })
  @ApiResponse({ status: 404, description: '客户不存在' })
  updateName(
    @Req() request: { user: { technicianId: number } },
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { name: string },
  ) {
    return this.customersService.updateName(
      id,
      request.user.technicianId,
      body.name,
    );
  }

  @Patch(':id/notes')
  @ApiOperation({ summary: '更新客户其他备注' })
  updateNotes(
    @Req() request: { user: { technicianId: number } },
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { notes: string },
  ) {
    return this.customersService.updateNotes(
      id,
      request.user.technicianId,
      body.notes,
    );
  }

  @Post('merge')
  @ApiOperation({ summary: '合并两位重复客户档案（将 duplicateId 合并入 targetId）' })
  mergeCustomers(
    @Req() request: { user: { technicianId: number } },
    @Body() body: { targetId: number; duplicateId: number },
  ) {
    return this.customersService.mergeCustomers(
      request.user.technicianId,
      Number(body.targetId),
      Number(body.duplicateId),
    );
  }

  @Post(':id/confirm-guest')
  @ApiOperation({ summary: '将免登录预约新客确认维护到客户管理并设置备注名' })
  confirmGuest(
    @Req() request: { user: { technicianId: number } },
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { name?: string },
  ) {
    return this.customersService.confirmGuestCustomer(
      id,
      request.user.technicianId,
      body?.name,
    );
  }

  @Patch(':id/archive')
  @ApiOperation({ summary: '归档长期未互动客户' })
  archive(
    @Req() request: { user: { technicianId: number } },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.customersService.archiveCustomer(
      id,
      request.user.technicianId,
    );
  }
}
