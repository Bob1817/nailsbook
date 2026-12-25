import { publicHomeSettings } from '../technicians/service-forms';
import {
  assertPhoneAvailable,
  assertClientBinding,
  resolvePhoneRole,
  phoneAccounts,
  REGISTERED_PHONE,
  ROLE_SWITCH_DISABLED,
  INVALID_ARTIST_INVITE,
} from '../common/account-role-policy';
import { eraseAccountData, findAccountBlockers } from '../account-deletion/account-erasure.util';
import { recordWorkShareRegistration } from '../common/work-share-registration';
import { BindSharedWorkDto } from './dto/bind-shared-work.dto';
import {
  Injectable,
  Optional,
  UnauthorizedException,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../common/prisma/prisma.service';
import { ClientLoginDto } from './dto/client-login.dto';
import { RegisterByInviteDto } from './dto/register-by-invite.dto';
import { RegisterBySmsDto } from './dto/register-by-sms.dto';
import { LoginBySmsDto } from './dto/login-by-sms.dto';
import { SetupPasswordDto } from './dto/setup-password.dto';
import { BindTechnicianDto } from './dto/bind-technician.dto';
import { VerificationCodeService } from '../common/verification-code/verification-code.service';
import { SmsService } from '../common/sms/sms.service';
import { buildDefaultServiceItems } from '../common/default-service-items';
import { ChatGateway } from '../chat/chat.gateway';
import { DingtalkAlertService } from '../notifications/dingtalk-alert.service';
import { WechatOfficialAlertService } from '../wechat-official/wechat-official-alert.service';
import { LoginGuardService } from '../common/security/login-guard.service';
import type { Prisma } from '@prisma/client';
import {
  isLaunchTechnician,
  launchTechnicianFilterId,
} from '../common/miniprogram-launch-mode';

type ClientWithBindings = Prisma.ClientUserGetPayload<{
  include: { bindings: { include: { technician: true } } };
}>;

@Injectable()
export class ClientAuthService {
  private static readonly RESET_PASSWORD_CODE_PURPOSE = 'client:reset-password';
  private static readonly SMS_LOGIN_CODE_PURPOSE = 'client:sms-login';
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly verificationCode: VerificationCodeService,
    private readonly sms: SmsService,
    private readonly chatGateway: ChatGateway,
    @Optional() private readonly dingtalkAlert?: DingtalkAlertService,
    @Optional() private readonly wechatAlert?: WechatOfficialAlertService,
    @Optional() private readonly loginGuard?: LoginGuardService,
  ) {}

  /** 客户后续登录或注册时，按手机号自动认领此前免登录预约创建的客户档案与历史预约 */
  async claimGuestRecordsByPhone(clientUserId: number, rawPhone: string | null | undefined) {
    const phone = String(rawPhone || '').trim().replace(/^\+86/, '');
    if (!/^1[3-9]\d{9}$/.test(phone)) return;
    try {
      const guestCustomers = await this.prisma.customer.findMany({
        where: { phone, clientUserId: null, archivedAt: null },
        select: { id: true, technicianId: true },
      });
      for (const guest of guestCustomers) {
        const existingBound = await this.prisma.customer.findUnique({
          where: {
            technicianId_clientUserId: {
              technicianId: guest.technicianId,
              clientUserId,
            },
          },
          select: { id: true },
        });
        if (!existingBound) {
          await this.prisma.customer.update({
            where: { id: guest.id },
            data: { clientUserId },
          });
          await this.prisma.order.updateMany({
            where: { customerId: guest.id, clientUserId: null },
            data: { clientUserId },
          });
        }
      }
    } catch {
      // 认领异常不阻断正常登录流程
    }
  }

  private notifyClientRegistered(name: string | null | undefined, phone: string, source: string) {
    const payload = { role: 'client' as const, name, phone, source };
    this.dingtalkAlert?.notifyUserRegistration(payload).catch(() => {});
    this.wechatAlert?.notifyUserRegistration(payload).catch(() => {});
  }

  // 忘记密码：发送验证码（防枚举，统一返回；仅已注册账号真正发送）
  async sendResetCode(phone: string) {
    try {
      const client = await this.prisma.clientUser.findUnique({
        where: { phone },
      });
      if (client) {
        const code = await this.verificationCode.generate(
          phone,
          ClientAuthService.RESET_PASSWORD_CODE_PURPOSE,
        );
        // 后台发送（带重试），不阻塞响应，也消除"是否注册"的响应耗时差异
        void this.sms
          .sendVerificationCode(phone, code, '重置密码')
          .catch(() => {});
      }
    } catch {
      // 频率限制等错误静默，避免暴露手机号是否注册
    }
    return { sent: true, devCode: this.verificationCode.getDevCode() };
  }

  // 忘记密码：校验验证码并重置密码
  async resetPasswordByCode(phone: string, code: string, newPassword: string) {
    await this.verificationCode.validate(
      phone,
      code,
      ClientAuthService.RESET_PASSWORD_CODE_PURPOSE,
    );
    await this.resetPasswordByPhoneOwnership(phone, newPassword);
  }

  /** 微信手机号授权重置：号码归属已由微信侧验证，直接重置（tokenVersion 递增使旧 token 全失效） */
  async resetPasswordByPhoneOwnership(phone: string, newPassword: string) {
    const client = await this.prisma.clientUser.findUnique({
      where: { phone },
    });
    if (!client) {
      throw new BadRequestException('该手机号未注册');
    }
    const passwordHash = await bcrypt.hash(newPassword, 10);
    await this.prisma.clientUser.update({
      where: { id: client.id },
      data: {
        passwordHash,
        managedPasswordCiphertext: null,
        tokenVersion: { increment: 1 },
      },
    });
    return { success: true };
  }

  async checkPhone(phone: string) {
    const { client, technician } = await phoneAccounts(this.prisma, phone);
    return {
      exists: !!(client || technician),
    };
  }

  // ── SMS 验证码登录 / 注册（免邀请码） ──

  /** 旧版免邀请码注册入口已关闭。 */
  async registerBySms(dto: RegisterBySmsDto) {
    void dto;
    throw new BadRequestException('客户仅可通过美甲师邀请注册');
  }

  /** 手机号 + 短信验证码 → 登录（无需密码，无需绑定美甲师） */
  async loginBySms(dto: LoginBySmsDto) {
    // 1. 校验短信验证码
    await this.verificationCode.validate(
      dto.phone,
      dto.smsCode,
      ClientAuthService.SMS_LOGIN_CODE_PURPOSE,
    );

    // 2. 查找用户
    const client = await this.prisma.clientUser.findUnique({
      where: { phone: dto.phone },
      include: {
        bindings: {
          where: { status: { in: ['active', 'pending'] } },
          include: { technician: true },
          orderBy: { isDefault: 'desc' },
        },
      },
    });

    if (!client) {
      throw new UnauthorizedException('该手机号未注册');
    }
    if (client.status !== 'active') {
      throw new UnauthorizedException('账号已被禁用');
    }

    await this.claimGuestRecordsByPhone(client.id, client.phone);

    // 3. 收集角色信息
    const roles = ['client'];
    await resolvePhoneRole(this.prisma, client.phone);
    await assertClientBinding(this.prisma, client.id);
    const needsOnboarding = false;

    // 4. 构建返回数据
    // 绑定记录可能只指向当前小程序发布范围之外的美甲师。此时仍应允许
    // 客户完成认证，由后续引导处理绑定；不能把发布范围过滤误报为 404。
    const hasLaunchBinding = this.hasLaunchBinding(client);
    if (hasLaunchBinding) {
      return {
        ...this.buildLoginResult(client),
        roles,
        needsOnboarding,
      };
    }
    if (client.bindings.length > 0) {
      return {
        ...this.buildOutOfScopeLoginResult(client),
        roles,
        needsOnboarding: false,
      };
    }

    // 没有绑定的纯客户登录
    const isDefaultPassword = !client.passwordHash || Boolean(client.managedPasswordCiphertext);
    return {
      accessToken: this.signToken(client.id, client.phone, client.tokenVersion),
      refreshToken: this.signRefreshToken(
        client.id,
        client.phone,
        client.tokenVersion,
      ),
      client: {
        id: client.id,
        nickname: client.nickname,
        phone: client.phone,
        wechat: client.wechat,
        avatarUrl: client.avatarUrl,
        city: client.city,
        bio: client.bio,
        status: client.status,
        isDefaultPassword,
      },
      technicians: [],
      roles,
      needsOnboarding,
      isDefaultPassword,
      passwordSetupToken: isDefaultPassword ? this.createPasswordSetupToken(client.id) : undefined,
    };
  }

  /** 发送 SMS 登录验证码（防枚举） */
  async sendSmsCodeForLogin(phone: string) {
    try {
      const client = await this.prisma.clientUser.findUnique({
        where: { phone },
      });
      if (client) {
        const code = await this.verificationCode.generate(
          phone,
          ClientAuthService.SMS_LOGIN_CODE_PURPOSE,
        );
        void this.sms.sendVerificationCode(phone, code, '登录').catch(() => {});
      }
    } catch {
      // 静默处理
    }
    return { sent: true, devCode: this.verificationCode.getDevCode() };
  }

  /** 旧版免邀请码短信注册入口已关闭。 */
  async sendSmsCodeForRegister(phone: string) {
    void phone;
    throw new BadRequestException('客户仅可通过美甲师邀请注册');
  }

  async activateTechnician(_clientUserId: number, _activationKey: string) {
    throw new BadRequestException(ROLE_SWITCH_DISABLED);
  }

  // ── 辅助方法 ──

  /** 生成随机托管密码 */
  private generateManagedPassword(): string {
    const chars =
      'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$';
    let pwd = '';
    for (let i = 0; i < 16; i++) {
      pwd += chars[Math.floor(Math.random() * chars.length)];
    }
    return pwd;
  }

  /** 在事务中分配唯一邀请码 */
  private async allocateInvitationCodeInTx(tx: any): Promise<string> {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 8; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    while (
      await tx.technician.findUnique({ where: { invitationCode: code } })
    ) {
      code = '';
      for (let i = 0; i < 8; i++) {
        code += chars[Math.floor(Math.random() * chars.length)];
      }
    }
    return code;
  }

  /** 微信授权 + 邀请码注册：创建客户并自动绑定美甲师（active） */
  async registerClientByWechatInvite(
    dto: {
      phone: string;
      inviteCode: string;
      source?: 'invite' | 'card';
    },
    wechatIdentity?: { appId: string; openId: string; unionId?: string },
  ) {
    await assertPhoneAvailable(this.prisma, dto.phone);

    const technician = await this.findActiveTechnicianByInviteCode(
      dto.inviteCode,
      '该邀请码无效，请跟您的美甲师确认后再注册',
    );

    const registrationSource = dto.source || 'invite';

    const client = await this.prisma.$transaction(async (tx) => {
      await assertPhoneAvailable(tx, dto.phone);
      const created = await tx.clientUser.create({
        data: {
          phone: dto.phone,
          passwordHash: '', // 待设置密码
          managedPasswordCiphertext: null,
          status: 'active',
        },
      });

      await tx.clientTechBinding.create({
        data: {
          clientId: created.id,
          techId: technician.id,
          inviteCode: dto.inviteCode,
          bindSource: registrationSource,
          isDefault: true,
        },
      });

      const existingGuestCustomer = await tx.customer.findFirst({
        where: {
          technicianId: technician.id,
          phone: dto.phone,
          clientUserId: null,
          archivedAt: null,
        },
        orderBy: { id: 'asc' },
      });
      if (existingGuestCustomer) {
        await tx.customer.update({
          where: { id: existingGuestCustomer.id },
          data: { clientUserId: created.id },
        });
        await tx.order.updateMany({
          where: { customerId: existingGuestCustomer.id, clientUserId: null },
          data: { clientUserId: created.id },
        });
      } else {
        await tx.customer.create({
          data: {
            technicianId: technician.id,
            clientUserId: created.id,
            name: created.nickname || dto.phone,
            phone: dto.phone,
            sourceType: registrationSource,
            sourceRef: dto.inviteCode,
          },
        });
      }

      return created;
    });

    await this.claimGuestRecordsByPhone(client.id, client.phone);
    this.notifyClientRegistered(client.nickname, client.phone, '微信邀请注册');

    const technicianPayload = {
      name: technician.name,
      phone: technician.phone,
      avatarUrl: technician.avatarUrl,
      city: technician.city,
      serviceArea: technician.serviceArea,
      status: technician.status,
      homeService: technician.homeService,
        homeServiceSettings: publicHomeSettings(technician.homeServiceSettings),
      shopService: technician.shopService,
      shopAddresses: technician.shopAddresses
        ? JSON.parse(technician.shopAddresses)
        : [],
      serviceItems: this.parseServiceItems(technician.serviceItems),
      isDefault: true,
      bindSource: registrationSource,
    };

    return {
      client: {
        id: client.id,
        nickname: client.nickname,
        phone: client.phone,
        wechat: client.wechat,
        avatarUrl: client.avatarUrl,
        city: client.city,
        bio: client.bio,
        status: client.status,
      },
      technician: technicianPayload,
      technicians: [technicianPayload],
    };
  }

  async registerByInvite(
    dto: RegisterByInviteDto,
    wechatIdentity?: { appId: string; openId: string; unionId?: string },
  ) {
    const existing = await phoneAccounts(this.prisma, dto.phone);
    if (existing.client) {
      throw new ConflictException(REGISTERED_PHONE);
    }
    if (existing.technician && !dto.confirmTechnicianConversion) {
      throw new ConflictException({
        code: 'TECHNICIAN_ACCOUNT_EXISTS',
        needsTechnicianConversion: true,
        message: '该手机号码已经注册了美甲师账号，是否将美甲师账号转换成客户账号？',
      });
    }

    const normalizedInviteCode = String(dto.inviteCode || '').trim();
    if (!normalizedInviteCode) {
      throw new BadRequestException('客户仅可通过美甲师邀请注册');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const registrationSource = dto.source || 'invite';

    const technician = await this.findActiveTechnicianByInviteCode(
      normalizedInviteCode,
      '该邀请码无效，请跟您的美甲师确认后再注册',
    );

    const client = await this.prisma.$transaction(async (tx) => {
      if (existing.technician && dto.confirmTechnicianConversion) {
        const blockers = await findAccountBlockers(tx, 'technician', existing.technician.id);
        if (blockers.length) {
          throw new ConflictException(`美甲师账号尚有未完结事项，暂无法注销转换：${blockers.join('；')}`);
        }
        await eraseAccountData(tx, 'technician', existing.technician.id);
      }
      await assertPhoneAvailable(tx, dto.phone);
      const created = await tx.clientUser.create({
        data: {
          phone: dto.phone,
          passwordHash,
          nickname: dto.nickname || null,
        },
      });

      if (technician) {
        await tx.clientTechBinding.create({
          data: {
            clientId: created.id,
            techId: technician.id,
            inviteCode: dto.inviteCode!.trim(),
            bindSource: registrationSource,
            isDefault: true,
          },
        });

        const existingGuestCustomer = await tx.customer.findFirst({
          where: {
            technicianId: technician.id,
            phone: dto.phone,
            clientUserId: null,
            archivedAt: null,
          },
          orderBy: { id: 'asc' },
        });
        if (existingGuestCustomer) {
          await tx.customer.update({
            where: { id: existingGuestCustomer.id },
            data: { clientUserId: created.id },
          });
          await tx.order.updateMany({
            where: { customerId: existingGuestCustomer.id, clientUserId: null },
            data: { clientUserId: created.id },
          });
        } else {
          await tx.customer.create({
            data: {
              technicianId: technician.id,
              clientUserId: created.id,
              name: dto.nickname || dto.phone,
              phone: dto.phone,
              sourceType: registrationSource,
              sourceRef: dto.inviteCode!.trim(),
            },
          });
        }
      }

      if (wechatIdentity) {
        await tx.wechatIdentity.create({
          data: {
            appId: wechatIdentity.appId,
            openId: wechatIdentity.openId,
            ...(wechatIdentity.unionId !== undefined ? { unionId: wechatIdentity.unionId } : {}),
            clientUserId: created.id,
          },
        });
      }

      return created;
    });

    await this.claimGuestRecordsByPhone(client.id, client.phone);
    this.notifyClientRegistered(client.nickname, client.phone, '邀请码注册');
    await recordWorkShareRegistration(this.prisma, client.id, dto);

    // 构建返回数据
    const result: any = {
      accessToken: this.signToken(client.id, client.phone, client.tokenVersion),
      refreshToken: this.signRefreshToken(
        client.id,
        client.phone,
        client.tokenVersion,
      ),
      client: {
        id: client.id,
        nickname: client.nickname,
        phone: client.phone,
        wechat: client.wechat,
        avatarUrl: client.avatarUrl,
        city: client.city,
        bio: client.bio,
        status: client.status,
      },
      roles: ['client'],
    };

    if (technician) {
      const technicianPayload = {
        id: technician.id,
        name: technician.name,
        phone: technician.phone,
        avatarUrl: technician.avatarUrl,
        city: technician.city,
        serviceArea: technician.serviceArea,
        status: technician.status,
        homeService: technician.homeService,
        homeServiceSettings: publicHomeSettings(technician.homeServiceSettings),
        shopService: technician.shopService,
        shopAddresses: technician.shopAddresses
          ? JSON.parse(technician.shopAddresses)
          : [],
        serviceItems: this.parseServiceItems(technician.serviceItems),
        isDefault: true,
        bindSource: registrationSource,
      };
      result.technician = technicianPayload;
      result.technicians = [technicianPayload];
    }

    return result;
  }

  async login(dto: ClientLoginDto) {
    this.loginGuard?.assertNotLocked('client', dto.phone);

    const client = await this.prisma.clientUser.findUnique({
      where: { phone: dto.phone },
      include: {
        bindings: {
          where: { status: { in: ['active', 'pending'] } },
          include: {
            technician: true,
          },
          orderBy: {
            isDefault: 'desc',
          },
        },
      },
    });

    if (!client) {
      this.loginGuard?.recordFailure('client', dto.phone);
      throw new UnauthorizedException('手机号或密码错误');
    }

    if (client.status !== 'active') {
      throw new UnauthorizedException('账号已被禁用');
    }

    if (!client.passwordHash) {
      throw new UnauthorizedException('账号未设置密码，请通过微信登录设置密码');
    }

    const valid = await bcrypt.compare(dto.password, client.passwordHash);
    if (!valid) {
      this.loginGuard?.recordFailure('client', dto.phone);
      throw new UnauthorizedException('手机号或密码错误');
    }

    this.loginGuard?.recordSuccess('client', dto.phone);
    await this.claimGuestRecordsByPhone(client.id, client.phone);

    // 收集角色信息（与 loginBySms 一致）
    const roles = ['client'];
    await resolvePhoneRole(this.prisma, client.phone);
    await assertClientBinding(this.prisma, client.id);
    const needsOnboarding = false;

    // 构建返回数据（与 loginBySms 一致）：仅有首期内绑定时才走完整登录结果
    if (this.hasLaunchBinding(client)) {
      return {
        ...this.buildLoginResult(client),
        roles,
        needsOnboarding,
      };
    }
    if (client.bindings.length > 0) {
      return {
        ...this.buildOutOfScopeLoginResult(client),
        roles,
        needsOnboarding: false,
      };
    }

    // 没有绑定的客户登录，返回 needsOnboarding 让前端引导
    const isDefaultPassword = !client.passwordHash || Boolean(client.managedPasswordCiphertext);
    return {
      accessToken: this.signToken(client.id, client.phone, client.tokenVersion),
      refreshToken: this.signRefreshToken(
        client.id,
        client.phone,
        client.tokenVersion,
      ),
      client: {
        id: client.id,
        nickname: client.nickname,
        phone: client.phone,
        wechat: client.wechat,
        avatarUrl: client.avatarUrl,
        city: client.city,
        bio: client.bio,
        status: client.status,
        isDefaultPassword,
      },
      technicians: [],
      roles,
      needsOnboarding,
      isDefaultPassword,
      passwordSetupToken: isDefaultPassword ? this.createPasswordSetupToken(client.id) : undefined,
    };
  }

  /**
   * 登录并自动绑定美甲师
   * - 新用户：自动注册 + 绑定 + 登录
   * - 老用户：登录 + 绑定（未绑定时）/ 跳过（已绑定）/ 提示已满（超限）
   */
  async loginAndBind(dto: { phone: string; password: string; techId: number; source?: string }) {
    const MAX_ACTIVE_BINDINGS = 5;
    const techId = dto.techId;
    const bindSource = dto.source || 'login_and_bind';

    // 校验美甲师
    if (!isLaunchTechnician(techId)) throw new NotFoundException('美甲师不存在');
    const technician = await this.prisma.technician.findUnique({ where: { id: techId } });
    if (!technician) throw new NotFoundException('美甲师不存在');
    if (technician.status !== 'active') throw new BadRequestException('美甲师暂未开放服务');

    const loadClient = () =>
      this.prisma.clientUser.findUnique({
        where: { phone: dto.phone },
        include: {
          bindings: {
            where: { status: { in: ['active', 'pending'] } },
            include: { technician: true },
            orderBy: { isDefault: 'desc' },
          },
        },
      });

    this.loginGuard?.assertNotLocked('client', dto.phone);

    // 查找用户
    let existing = await this.prisma.clientUser.findUnique({ where: { phone: dto.phone } });
    let isNewUser = false;

    if (!existing) {
      this.loginGuard?.recordFailure('client', dto.phone);
      throw new BadRequestException('客户注册必须填写有效的美甲师邀请码');
    } else {
      // ── 老用户：验证密码 ──
      if (existing.status !== 'active') throw new UnauthorizedException('账号已被禁用');
      if (!existing.passwordHash) throw new UnauthorizedException('账号未设置密码，请通过微信登录设置密码');
      const valid = await bcrypt.compare(dto.password, existing.passwordHash);
      if (!valid) {
        this.loginGuard?.recordFailure('client', dto.phone);
        throw new UnauthorizedException('手机号或密码错误');
      }
      this.loginGuard?.recordSuccess('client', dto.phone);
    }

    // 加载完整绑定数据
    let client = await loadClient();
    if (!client) throw new UnauthorizedException('用户加载失败');
    await this.claimGuestRecordsByPhone(client.id, client.phone);

    // 检查是否已绑定该美甲师
    const existingBinding = client.bindings.find(b => b.techId === techId);
    let bound = false;
    let bindingsFull = false;

    if (existingBinding) {
      bound = true;
    } else {
      const activeCount = await this.prisma.clientTechBinding.count({
        where: { clientId: client.id, status: 'active' },
      });
      if (activeCount >= MAX_ACTIVE_BINDINGS) {
        bindingsFull = true;
      } else {
        await this.prisma.$transaction(async (tx) => {
          await tx.clientTechBinding.create({
            data: { clientId: client!.id, techId, inviteCode: null, bindSource, status: 'active', isDefault: activeCount === 0 },
          });
          await tx.customer.upsert({
            where: { technicianId_clientUserId: { technicianId: techId, clientUserId: client!.id } },
            update: { phone: client!.phone },
            create: { technicianId: techId, clientUserId: client!.id, name: client!.nickname || client!.phone, phone: client!.phone, sourceType: bindSource, sourceRef: 'auto_bind' },
          });
        });
        bound = true;
        client = await loadClient();
        if (!client) throw new UnauthorizedException('用户加载失败');
      }
    }

    // 收集角色
    const roles = ['client'];
    await resolvePhoneRole(this.prisma, client.phone);
    await assertClientBinding(this.prisma, client.id);

    // 构建返回
    const loginResult = this.hasLaunchBinding(client)
      ? this.buildLoginResult(client)
      : client.bindings.length > 0
        ? this.buildOutOfScopeLoginResult(client)
        : {
            accessToken: this.signToken(client.id, client.phone, client.tokenVersion),
            refreshToken: this.signRefreshToken(client.id, client.phone, client.tokenVersion),
            client: { id: client.id, nickname: client.nickname, phone: client.phone, wechat: client.wechat, avatarUrl: client.avatarUrl, city: client.city, bio: client.bio, status: client.status },
            technician: null,
            technicians: [],
          };

    return { ...loginResult, roles, needsOnboarding: isNewUser, bound, bindingsFull, isNewUser };
  }

  /** 签发密码设置短期 token（供 wechat-auth completeClient 调用） */
  createPasswordSetupToken(clientId: number): string {
    return this.jwtService.sign(
      { clientId, sub: clientId.toString(), tokenType: 'password-setup' },
      { expiresIn: '10m' },
    );
  }

  /** 微信注册/首次登录后设置密码 */
  async setupPassword(dto: SetupPasswordDto) {
    // 1. 验证 password-setup JWT
    let payload: { clientId: number; tokenType: string };
    try {
      payload = this.jwtService.verify(dto.passwordSetupToken);
    } catch {
      throw new UnauthorizedException('密码设置凭证已过期，请重新登录');
    }
    if (payload.tokenType !== 'password-setup' || !payload.clientId) {
      throw new UnauthorizedException('无效的密码设置凭证');
    }

    // 2. 查找用户
    const client = await this.prisma.clientUser.findUnique({
      where: { id: payload.clientId },
    });
    if (!client) {
      throw new UnauthorizedException('用户不存在');
    }
    if (client.status !== 'active') {
      throw new UnauthorizedException('账号已被禁用');
    }

    // 3. 幂等：已设置自定义密码则直接登录
    const hasCustomPassword = Boolean(client.passwordHash && !client.managedPasswordCiphertext);
    if (hasCustomPassword) {
      return this.loginByWechat(client.id);
    }

    // 4. 哈希并保存密码
    const passwordHash = await bcrypt.hash(dto.password, 10);
    await this.prisma.clientUser.update({
      where: { id: client.id },
      data: {
        passwordHash,
        managedPasswordCiphertext: null, // 用户自设密码后清除托管密码
      },
    });

    // 5. 登录
    return this.loginByWechat(client.id);
  }

  /** 注册后选择角色；两种角色都必须持有对应的邀请凭证。 */
  async selectRole(_clientUserId: number, _dto: { role: 'client' | 'technician'; inviteCode?: string; activationKey?: string }) {
    throw new BadRequestException(ROLE_SWITCH_DISABLED);
  }

  /** 确保客户与美甲师之间存在 active 绑定（注册/选择角色时用） */
  private async ensureActiveBinding(
    clientId: number,
    techId: number,
    inviteCode: string,
    bindSource: string,
  ) {
    const client = await this.prisma.clientUser.findUnique({
      where: { id: clientId },
    });
    if (!client) throw new UnauthorizedException('用户不存在');

    const existing = await this.prisma.clientTechBinding.findUnique({
      where: { clientId_techId: { clientId, techId } },
    });

    if (existing?.status === 'active') return;

    await this.prisma.$transaction(async (tx) => {
      if (existing) {
        await tx.clientTechBinding.update({
          where: { id: existing.id },
          data: { status: 'active', inviteCode, bindSource },
        });
      } else {
        await tx.clientTechBinding.create({
          data: {
            clientId,
            techId,
            inviteCode,
            bindSource,
            status: 'active',
            isDefault: true,
          },
        });
      }

      const customer = await tx.customer.findFirst({
        where: { technicianId: techId, clientUserId: clientId },
      });
      if (!customer) {
        await tx.customer.create({
          data: {
            technicianId: techId,
            clientUserId: clientId,
            name: client.nickname || client.phone,
            phone: client.phone,
            sourceType: bindSource,
            sourceRef: inviteCode,
          },
        });
      }
    });
  }

  async loginByWechat(clientUserId: number) {
    const client = await this.prisma.clientUser.findUnique({
      where: { id: clientUserId },
      include: {
        bindings: {
          where: { status: 'active' },
          include: { technician: true },
          orderBy: { isDefault: 'desc' },
        },
      },
    });
    if (!client || client.status !== 'active') {
      throw new UnauthorizedException('用户不存在或已被禁用');
    }

    await this.claimGuestRecordsByPhone(client.id, client.phone);
    // 收集角色信息
    const roles = ['client'];
    await resolvePhoneRole(this.prisma, client.phone);
    await assertClientBinding(this.prisma, client.id);
    const needsOnboarding = false;

    if (this.hasLaunchBinding(client)) {
      return { ...this.buildLoginResult(client), roles, needsOnboarding };
    }
    if (client.bindings.length > 0) {
      return {
        ...this.buildOutOfScopeLoginResult(client),
        roles,
        needsOnboarding: false,
      };
    }

    const isDefaultPassword = !client.passwordHash || Boolean(client.managedPasswordCiphertext);
    return {
      accessToken: this.signToken(client.id, client.phone, client.tokenVersion),
      refreshToken: this.signRefreshToken(
        client.id,
        client.phone,
        client.tokenVersion,
      ),
      client: {
        id: client.id,
        nickname: client.nickname,
        phone: client.phone,
        wechat: client.wechat,
        avatarUrl: client.avatarUrl,
        city: client.city,
        bio: client.bio,
        status: client.status,
        isDefaultPassword,
      },
      technicians: [],
      roles,
      needsOnboarding,
      isDefaultPassword,
      passwordSetupToken: isDefaultPassword ? this.createPasswordSetupToken(client.id) : undefined,
    };
  }

  async loginAsClientForTechnician(_technicianId: number) {
    throw new BadRequestException(ROLE_SWITCH_DISABLED);
  }

  /** 绑定是否落在当前小程序首期开放范围内 */
  private hasLaunchBinding(client: ClientWithBindings) {
    return client.bindings.some((binding) => isLaunchTechnician(binding.techId));
  }

  /**
   * 有绑定记录但均不在首期开放范围：仍允许登录，
   * 避免把发布范围过滤误报成「没有绑定美甲师」。
   */
  private buildOutOfScopeLoginResult(client: ClientWithBindings) {
    const isDefaultPassword = !client.passwordHash || Boolean(client.managedPasswordCiphertext);
    return {
      accessToken: this.signToken(client.id, client.phone, client.tokenVersion),
      refreshToken: this.signRefreshToken(
        client.id,
        client.phone,
        client.tokenVersion,
      ),
      client: {
        id: client.id,
        nickname: client.nickname,
        phone: client.phone,
        wechat: client.wechat,
        avatarUrl: client.avatarUrl,
        city: client.city,
        bio: client.bio,
        status: client.status,
        isDefaultPassword,
      },
      technician: null,
      technicians: [],
      bindingsOutsideLaunchScope: true,
      isDefaultPassword,
      passwordSetupToken: isDefaultPassword ? this.createPasswordSetupToken(client.id) : undefined,
    };
  }

  private buildLoginResult(client: ClientWithBindings) {
    const launchBindings = client.bindings.filter((binding) =>
      isLaunchTechnician(binding.techId),
    );
    const defaultBinding =
      launchBindings.find((b) => b.isDefault) || launchBindings[0];
    if (!defaultBinding) {
      if (client.bindings.length > 0) {
        throw new NotFoundException(
          '当前账号绑定的美甲师不在本期开放范围，请联系客服确认，或使用本期邀请码重新绑定',
        );
      }
      throw new NotFoundException('当前账号尚未绑定指定美甲店');
    }

    const isDefaultPassword = !client.passwordHash || Boolean(client.managedPasswordCiphertext);

    return {
      accessToken: this.signToken(client.id, client.phone, client.tokenVersion),
      refreshToken: this.signRefreshToken(
        client.id,
        client.phone,
        client.tokenVersion,
      ),
      client: {
        id: client.id,
        nickname: client.nickname,
        phone: client.phone,
        wechat: client.wechat,
        avatarUrl: client.avatarUrl,
        city: client.city,
        bio: client.bio,
        status: client.status,
        isDefaultPassword,
      },
      technician: {
        id: defaultBinding.technician.id,
        name: defaultBinding.technician.name,
        phone: defaultBinding.technician.phone,
        status: defaultBinding.technician.status,
        homeService: defaultBinding.technician.homeService,
        homeServiceSettings: publicHomeSettings(defaultBinding.technician.homeServiceSettings),
        shopService: defaultBinding.technician.shopService,
        shopAddresses: defaultBinding.technician.shopAddresses
          ? JSON.parse(defaultBinding.technician.shopAddresses)
          : [],
        serviceItems: this.parseServiceItems(
          defaultBinding.technician.serviceItems,
        ),
      },
      technicians: launchBindings.map((b) => ({
        id: b.technician.id,
        name: b.technician.name,
        phone: b.technician.phone,
        avatarUrl: b.technician.avatarUrl,
        city: b.technician.city,
        serviceArea: b.technician.serviceArea,
        status: b.technician.status,
        homeService: b.technician.homeService,
        homeServiceSettings: publicHomeSettings(b.technician.homeServiceSettings),
        shopService: b.technician.shopService,
        invitationCode: b.technician.invitationCode,
        socialMedia: b.technician.socialMedia
          ? JSON.parse(b.technician.socialMedia)
          : null,
        shopAddresses: b.technician.shopAddresses
          ? JSON.parse(b.technician.shopAddresses)
          : [],
        serviceItems: this.parseServiceItems(b.technician.serviceItems),
        serviceSchedule: this.parseServiceSchedule(
          b.technician.serviceSchedule,
        ),
        isDefault: b.isDefault,
        showOnProfile: b.showOnProfile,
        bindSource: b.bindSource,
      })),
      isDefaultPassword,
      passwordSetupToken: isDefaultPassword ? this.createPasswordSetupToken(client.id) : undefined,
    };
  }

  async getProfile(clientUserId: number) {
    const client = await this.prisma.clientUser.findUnique({
      where: { id: clientUserId },
      include: {
        bindings: {
          where: { status: { in: ['active', 'pending'] } },
          include: {
            technician: { include: { brandProfile: true } },
          },
          orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
        },
      },
    });

    if (!client) {
      throw new UnauthorizedException('客户不存在');
    }

    const activeBindings = client.bindings.filter(
      (b) => b.status === 'active' && isLaunchTechnician(b.techId),
    );
    const pendingBindings = client.bindings.filter(
      (b) => b.status === 'pending' && isLaunchTechnician(b.techId),
    );
    const defaultBinding = activeBindings.find((b) => b.isDefault);

    const relationshipStats = activeBindings.length
      ? await this.prisma.order.groupBy({
          by: ['technicianId'],
          where: {
            clientUserId,
            technicianId: { in: activeBindings.map((binding) => binding.techId) },
            status: 'completed',
          },
          _count: { _all: true },
          _sum: { discountAmountFen: true, actualAmount: true },
          _max: { completedAt: true },
        })
      : [];
    const statsByTechnician = new Map(
      relationshipStats.map((item) => [item.technicianId, item]),
    );

    // 检查是否同时是美甲师
    const technicianAccount = await this.prisma.technician.findUnique({
      where: { phone: client.phone },
      select: {
        id: true,
        status: true,
        passwordHash: true,
        invitationCode: true,
      },
    });

    const isDefaultPassword = !client.passwordHash || Boolean(client.managedPasswordCiphertext);

    return {
      id: client.id,
      nickname: client.nickname,
      phone: client.phone,
      wechat: client.wechat,
      avatarUrl: client.avatarUrl,
      city: client.city,
      bio: client.bio,
      status: client.status,
      isDefaultPassword,
      capabilities: {
        hasBoundTechnician: activeBindings.length > 0,
        isTechnician: !!technicianAccount,
        isTechnicianActivated:
          !!technicianAccount && !!technicianAccount.passwordHash,
      },
      binding: defaultBinding
        ? {
            techId: defaultBinding.techId,
            inviteCode: defaultBinding.inviteCode,
            bindSource: defaultBinding.bindSource,
            technician: {
              id: defaultBinding.technician.id,
              name: defaultBinding.technician.name,
              brandName: defaultBinding.technician.brandProfile?.publicationStatus === 'published'
                ? defaultBinding.technician.brandProfile.brandName
                : null,
              accountName: defaultBinding.technician.name,
              phone: defaultBinding.technician.phone,
              status: defaultBinding.technician.status,
              homeService: defaultBinding.technician.homeService,
        homeServiceSettings: publicHomeSettings(defaultBinding.technician.homeServiceSettings),
              shopService: defaultBinding.technician.shopService,
              shopAddresses: defaultBinding.technician.shopAddresses
                ? JSON.parse(defaultBinding.technician.shopAddresses)
                : [],
              serviceItems: this.parseServiceItems(
                defaultBinding.technician.serviceItems,
              ),
            },
          }
        : null,
      pendingTechnicianIds: pendingBindings.map((b) => b.techId),
      pendingTechnicians: pendingBindings.map((b) => ({
        id: b.technician.id,
        name: b.technician.name,
        brandName: b.technician.brandProfile?.publicationStatus === 'published'
          ? b.technician.brandProfile.brandName
          : null,
        accountName: b.technician.name,
        phone: b.technician.phone,
        avatarUrl: b.technician.avatarUrl,
        city: b.technician.city,
        status: b.technician.status,
        bindingStatus: 'pending',
        boundAt: b.createdAt,
        shopService: b.technician.shopService,
        shopAddresses: b.technician.shopAddresses
          ? JSON.parse(b.technician.shopAddresses)
          : [],
      })),
      technicians: activeBindings.map((b) => {
        const stats = statsByTechnician.get(b.techId);
        const settings = b.technician.loyaltySettings
          ? JSON.parse(b.technician.loyaltySettings)
          : { enabled: false, tiers: [] };
        const metrics = {
          visits: stats?._count._all || 0,
          spend: Number(stats?._sum.actualAmount || 0),
          points: b.loyaltyPoints || 0,
        };
        const tiers = settings.enabled && Array.isArray(settings.tiers) ? settings.tiers : [];
        const currentTier = tiers.reduce((selected, tier) =>
          metrics[tier.thresholdType as keyof typeof metrics] >= Number(tier.thresholdValue || 0) ? tier : selected, null);
        const nextTier = tiers.find((tier) => metrics[tier.thresholdType as keyof typeof metrics] < Number(tier.thresholdValue || 0)) || null;
        return ({
        id: b.technician.id,
        name: b.technician.name,
        brandName: b.technician.brandProfile?.publicationStatus === 'published'
          ? b.technician.brandProfile.brandName
          : null,
        accountName: b.technician.name,
        phone: b.technician.phone,
        avatarUrl: b.technician.avatarUrl,
        city: b.technician.city,
        bio: b.technician.bio,
        serviceArea: b.technician.serviceArea,
        status: b.technician.status,
        homeService: b.technician.homeService,
        homeServiceSettings: publicHomeSettings(b.technician.homeServiceSettings),
        shopService: b.technician.shopService,
        invitationCode: b.technician.invitationCode,
        socialMedia: b.technician.socialMedia
          ? JSON.parse(b.technician.socialMedia)
          : null,
        shopAddresses: b.technician.shopAddresses
          ? JSON.parse(b.technician.shopAddresses)
          : [],
        serviceItems: this.parseServiceItems(b.technician.serviceItems),
        serviceSchedule: this.parseServiceSchedule(
          b.technician.serviceSchedule,
        ),
          relationship: {
            completedVisits: metrics.visits,
            lifetimeSpend: metrics.spend,
            lastServiceAt: stats?._max.completedAt || null,
            savedAmountFen: stats?._sum.discountAmountFen || 0,
            membership: currentTier ? { name: currentTier.name, discountPercent: currentTier.discountPercent || 0 } : null,
            points: metrics.points,
            benefits: currentTier?.benefits || [],
            nextTier: nextTier ? { name: nextTier.name, thresholdType: nextTier.thresholdType, remaining: Math.max(0, Number(nextTier.thresholdValue) - metrics[nextTier.thresholdType as keyof typeof metrics]) } : null,
          },
        isDefault: b.isDefault,
        bindSource: b.bindSource,
        bindId: b.id,
        boundAt: b.createdAt,
        });
      }),
    };
  }

  // 一键预约邀请必须匹配当前开放的美甲师。
  async getPrivateTechnicianNotes(clientId: number) {
    return this.prisma.clientTechnicianNote.findMany({ where: { clientId }, select: { techId: true, content: true } });
  }

  async savePrivateTechnicianNote(clientId: number, techId: number, content: unknown) {
    if (!Number.isInteger(techId) || techId <= 0 || typeof content !== 'string' || content.length > 200) {
      throw new BadRequestException('备注最多 200 字');
    }
    const binding = await this.prisma.clientTechBinding.findUnique({ where: { clientId_techId: { clientId, techId } } });
    if (!binding || binding.status !== 'active') throw new NotFoundException('未绑定该美甲师');
    return this.prisma.clientTechnicianNote.upsert({
      where: { clientId_techId: { clientId, techId } },
      create: { clientId, techId, content: content.trim() },
      update: { content: content.trim() },
      select: { techId: true, content: true },
    });
  }

  async setTechnicianProfileVisibility(clientId: number, techId: number, showOnProfile: unknown) {
    if (!Number.isInteger(techId) || techId <= 0 || typeof showOnProfile !== 'boolean') {
      throw new BadRequestException('展示设置无效');
    }
    const binding = await this.prisma.clientTechBinding.findUnique({
      where: { clientId_techId: { clientId, techId } },
    });
    if (!binding || binding.status !== 'active') throw new NotFoundException('未绑定该美甲师');
    return this.prisma.clientTechBinding.update({
      where: { id: binding.id },
      data: { showOnProfile },
      select: { techId: true, showOnProfile: true },
    });
  }

  async validateQuickBookingInvite(techId: number, inviteCode?: string) {
    if (!inviteCode) throw new BadRequestException('预约邀请已失效');
    const technician = await this.findActiveTechnicianByInviteCode(inviteCode, '预约邀请已失效');
    if (technician.id !== techId) throw new BadRequestException('邀请码与美甲师不匹配');
    return technician;
  }

  async bindQuickBookingInvite(clientId: number, techId: number, inviteCode: string) {
    await this.validateQuickBookingInvite(techId, inviteCode);
    return this.activateInvitedBinding(clientId, techId, inviteCode, 'card');
  }

  private async activateInvitedBinding(
    clientId: number,
    techId: number,
    inviteCode: string,
    bindSource: string,
    note: string | null = null,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const client = await tx.clientUser.findUnique({ where: { id: clientId } });
      if (!client || client.status !== 'active') throw new UnauthorizedException('请重新登录');
      const existing = await tx.clientTechBinding.findUnique({ where: { clientId_techId: { clientId, techId } } });
      if (existing?.status === 'active') {
        await tx.customer.upsert({
          where: { technicianId_clientUserId: { technicianId: techId, clientUserId: clientId } },
          update: {},
          create: { technicianId: techId, clientUserId: clientId, name: client.nickname || client.phone,
            phone: client.phone, sourceType: bindSource, sourceRef: inviteCode },
        });
        return { status: 'active', techId };
      }
      const currentDefault = await tx.clientTechBinding.findFirst({ where: { clientId, status: 'active', isDefault: true } });
      if (existing) {
        await tx.clientTechBinding.update({
          where: { id: existing.id },
          data: {
            inviteCode,
            bindSource,
            status: 'active',
            note,
            isDefault: existing.isDefault || !currentDefault,
          },
        });
      } else {
        await tx.clientTechBinding.create({ data: {
          clientId, techId, inviteCode, bindSource, status: 'active', note, isDefault: !currentDefault,
        } });
      }
      await tx.customer.upsert({
        where: { technicianId_clientUserId: { technicianId: techId, clientUserId: clientId } },
        update: {},
        create: { technicianId: techId, clientUserId: clientId, name: client.nickname || client.phone,
          phone: client.phone, sourceType: bindSource, sourceRef: inviteCode },
      });
      return { status: 'active', techId };
    }, { isolationLevel: 'Serializable' });
  }

  // 作品分享入口独立于人工申请，以作品所属美甲师为准。
  async bindSharedWork(clientId: number, dto: BindSharedWorkDto) {
    if (dto.confirmed !== true) throw new BadRequestException('请先确认绑定');
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.prisma.$transaction(async (tx) => {
          const work = await tx.nailWork.findFirst({
            where: { id: dto.workId, isVisible: true, archivedAt: null, publicationStatus: 'approved' },
            select: { id: true, visibilityScope: true, technician: {
              select: { id: true, status: true, invitationCode: true },
            } },
          });
          if (!work || !isLaunchTechnician(work.technician.id)) {
            throw new NotFoundException('作品不存在或不允许分享');
          }
          if (dto.shareToken || work.visibilityScope !== 'public') {
            const grant = dto.shareToken && await tx.nailWorkShareGrant.findFirst({
              where: { token: dto.shareToken, workId: work.id, revokedAt: null,
                expiresAt: { gt: new Date() }, access: { canView: true, canShare: true } },
              select: { id: true },
            });
            if (!grant) throw new NotFoundException('分享已失效或未获授权');
          }
          if (work.technician.status !== 'active') {
            throw new BadRequestException('这位美甲师暂未开启接单');
          }
          const techId = work.technician.id;
          const client = await tx.clientUser.findUnique({ where: { id: clientId } });
          if (!client) throw new UnauthorizedException('请重新登录');
          const existing = await tx.clientTechBinding.findUnique({
            where: { clientId_techId: { clientId, techId } },
          });
          if (existing?.status === 'active') return { status: 'active', techId, workId: work.id };
          const currentDefault = await tx.clientTechBinding.findFirst({
            where: { clientId, status: 'active', isDefault: true },
          });
          const bindingData = {
            inviteCode: work.technician.invitationCode,
            status: 'active',
            bindSource: 'work_share',
            note: null,
            isDefault: existing?.isDefault || !currentDefault,
          };
          if (existing) {
            await tx.clientTechBinding.update({ where: { id: existing.id }, data: bindingData });
          } else {
            await tx.clientTechBinding.create({ data: { clientId, techId, ...bindingData } });
          }
          await tx.customer.upsert({
            where: { technicianId_clientUserId: { technicianId: techId, clientUserId: clientId } },
            update: {},
            create: {
              technicianId: techId, clientUserId: clientId, name: client.nickname || client.phone,
              phone: client.phone, sourceType: 'work_share', sourceRef: String(work.id),
            },
          });
          await tx.conversionEvent.create({ data: {
            eventId: `work-bind-${clientId}-${techId}-${Date.now()}`,
            technicianId: techId, workId: work.id, clientUserId: clientId,
            eventType: 'binding_created', source: 'work_share',
          } });
          return { status: 'active', techId, workId: work.id };
        }, { isolationLevel: 'Serializable' });
      } catch (error) {
        if (attempt < 2 && ['P2034', 'P2002'].includes((error as { code?: string }).code || '')) continue;
        throw error;
      }
    }
  }

  async bindTechnician(clientUserId: number, dto: BindTechnicianDto) {
    if (!isLaunchTechnician(dto.techId)) {
      throw new NotFoundException('美甲师不存在');
    }
    const technician = await this.prisma.technician.findUnique({
      where: { id: dto.techId },
    });
    if (!technician) {
      throw new NotFoundException('美甲师不存在');
    }
    if (technician.status !== 'active') {
      throw new UnauthorizedException('美甲师账号已被禁用');
    }
    const normalizedCode = String(dto.inviteCode || '').trim().toUpperCase();
    if (
      !technician.invitationCode ||
      technician.invitationCode !== normalizedCode
    ) {
      throw new UnauthorizedException('邀请码无效');
    }
    return this.activateInvitedBinding(
      clientUserId,
      dto.techId,
      normalizedCode,
      dto.source || 'manual',
      dto.note?.trim() || null,
    );
  }

  async listFollowedTechnicians(clientUserId: number) {
    const technicianId = launchTechnicianFilterId();
    const follows = await this.prisma.technicianFollow.findMany({
      where: {
        clientUserId,
        technician: { status: 'active' },
        ...(technicianId ? { technicianId } : {}),
      },
      include: { technician: true },
      orderBy: { createdAt: 'desc' },
    });
    const bindings = await this.prisma.clientTechBinding.findMany({
      where: { clientId: clientUserId },
      select: { techId: true, status: true },
    });
    const statusByTech = new Map(
      bindings.map((item) => [item.techId, item.status]),
    );
    return follows
      .filter((item) => statusByTech.get(item.technicianId) !== 'active')
      .map((item) => ({
        id: item.technician.id,
        name: item.technician.name,
        avatarUrl: item.technician.avatarUrl,
        city: item.technician.city,
        bindingStatus: statusByTech.get(item.technicianId) || 'unbound',
      }));
  }

  /// 已关注或有历史绑定关系的客户，可直接恢复绑定。
  async requestRebind(clientUserId: number, techId: number, note?: string) {
    const technician = await this.prisma.technician.findUnique({
      where: { id: techId },
    });
    if (!technician || technician.status !== 'active') {
      throw new NotFoundException('美甲师不存在或已禁用');
    }
    const existing = await this.prisma.clientTechBinding.findUnique({
      where: { clientId_techId: { clientId: clientUserId, techId } },
    });
    const followed = await this.prisma.technicianFollow.findUnique({
      where: {
        clientUserId_technicianId: { clientUserId, technicianId: techId },
      },
    });
    if (!existing && !followed) {
      throw new BadRequestException('请先关注该美甲师或使用邀请码绑定');
    }
    const inviteCode = existing?.inviteCode || technician.invitationCode;
    if (!inviteCode) throw new BadRequestException('美甲师邀请码不可用，请联系美甲师');
    return this.activateInvitedBinding(
      clientUserId,
      techId,
      inviteCode,
      followed ? 'follow' : 'rebind',
      note?.trim() || null,
    );
  }

  /// 创建/复用 pending 绑定申请并给美甲师发送申请系统消息（含客户信息）。
  private async applyBindingPending(
    clientUserId: number,
    techId: number,
    inviteCode: string | null,
    note: string | null,
    bindSource = 'manual',
  ) {
    const existing = await this.prisma.clientTechBinding.findUnique({
      where: { clientId_techId: { clientId: clientUserId, techId } },
    });
    if (existing?.status === 'active') {
      throw new ConflictException('您已绑定该美甲师');
    }
    if (existing?.status === 'pending') {
      throw new ConflictException('绑定申请审核中，请等待美甲师通过');
    }

    const binding = existing
      ? await this.prisma.clientTechBinding.update({
          where: { id: existing.id },
          data: { status: 'pending', inviteCode, bindSource, note },
        })
      : await this.prisma.clientTechBinding.create({
          data: {
            clientId: clientUserId,
            techId,
            inviteCode,
            bindSource,
            status: 'pending',
            note,
          },
        });

    const client = await this.prisma.clientUser.findUnique({
      where: { id: clientUserId },
    });
    const addr = await this.prisma.clientAddress.findFirst({
      where: { clientId: clientUserId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
    const lines = [
      '【绑定申请】有客户申请绑定您',
      `客户：${client?.nickname || client?.phone || '客户'}`,
      `手机：${client?.phone || '未填写'}`,
      `地址：${this.formatClientAddress(addr)}`,
      `申请时间：${this.formatDateTime(new Date())}`,
    ];
    if (note) lines.push(`备注：${note}`);
    await this.sendBindingSystemMessage({
      clientId: clientUserId,
      techId,
      senderType: 'client',
      senderId: clientUserId,
      receiverType: 'technician',
      receiverId: techId,
      content: lines.join('\n'),
      relatedId: binding.id,
    });

    return { status: 'pending', bindingId: binding.id };
  }

  /// 美甲师查看待审批的绑定申请。
  async listPendingBindingApplications(technicianId: number) {
    const apps = await this.prisma.clientTechBinding.findMany({
      where: { techId: technicianId, status: 'pending' },
      orderBy: { createdAt: 'desc' },
    });
    const results = await Promise.all(
      apps.map(async (b) => {
        const client = await this.prisma.clientUser.findUnique({
          where: { id: b.clientId },
        });
        const addr = await this.prisma.clientAddress.findFirst({
          where: { clientId: b.clientId },
          orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
        });
        return {
          id: b.id,
          clientId: b.clientId,
          name: client?.nickname || client?.phone || '客户',
          avatarUrl: client?.avatarUrl || null,
          phone: client?.phone || null,
          address: this.formatClientAddress(addr),
          note: b.note,
          appliedAt: b.createdAt,
        };
      }),
    );
    return results;
  }

  /// 美甲师通过绑定申请：置为 active、补建客户记录、回执通知客户。
  async approveBindingApplication(technicianId: number, bindingId: number) {
    const binding = await this.prisma.clientTechBinding.findFirst({
      where: { id: bindingId, techId: technicianId },
    });
    if (!binding) throw new NotFoundException('绑定申请不存在');
    if (binding.status !== 'pending') {
      throw new BadRequestException('该申请已处理');
    }

    const hasDefault = await this.prisma.clientTechBinding.findFirst({
      where: { clientId: binding.clientId, status: 'active', isDefault: true },
    });

    await this.prisma.$transaction(async (tx) => {
      await tx.clientTechBinding.update({
        where: { id: binding.id },
        data: { status: 'active', isDefault: !hasDefault },
      });
      const client = await tx.clientUser.findUnique({
        where: { id: binding.clientId },
      });
      await tx.customer.upsert({
        where: {
          technicianId_clientUserId: {
            technicianId,
            clientUserId: binding.clientId,
          },
        },
        update: {},
        create: {
          technicianId,
          clientUserId: binding.clientId,
          name: client?.nickname || client?.phone || '客户',
          phone: client?.phone || null,
          sourceType: 'binding',
          sourceRef: String(binding.id),
        },
      });
    });

    await this.sendBindingSystemMessage({
      clientId: binding.clientId,
      techId: technicianId,
      senderType: 'technician',
      senderId: technicianId,
      receiverType: 'client',
      receiverId: binding.clientId,
      content: '美甲师已通过您的绑定申请，现在可以预约和沟通啦～',
      relatedId: binding.id,
    });
    return { status: 'active' };
  }

  /// 美甲师拒绝绑定申请：置为 rejected 并通知客户。
  async rejectBindingApplication(
    technicianId: number,
    bindingId: number,
    reason?: string,
  ) {
    const binding = await this.prisma.clientTechBinding.findFirst({
      where: { id: bindingId, techId: technicianId },
    });
    if (!binding) throw new NotFoundException('绑定申请不存在');
    if (binding.status !== 'pending') {
      throw new BadRequestException('该申请已处理');
    }
    await this.prisma.clientTechBinding.update({
      where: { id: binding.id },
      data: { status: 'rejected' },
    });
    const tail = reason?.trim() ? `：${reason.trim()}` : '';
    await this.sendBindingSystemMessage({
      clientId: binding.clientId,
      techId: technicianId,
      senderType: 'technician',
      senderId: technicianId,
      receiverType: 'client',
      receiverId: binding.clientId,
      content: `美甲师暂时拒绝了您的绑定申请${tail}`,
      relatedId: binding.id,
    });
    return { status: 'rejected' };
  }

  // ── 绑定相关：系统消息 + 格式化辅助 ──

  private formatClientAddress(
    addr: {
      province?: string | null;
      city?: string | null;
      district?: string | null;
      detailAddress?: string | null;
    } | null,
  ): string {
    if (!addr) return '未填写';
    const s = [addr.province, addr.city, addr.district, addr.detailAddress]
      .filter((x) => x && x.trim())
      .join('');
    return s || '未填写';
  }

  private formatDateTime(d: Date): string {
    const p = (n: number) => n.toString().padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  private async sendBindingSystemMessage(params: {
    clientId: number;
    techId: number;
    senderType: string;
    senderId: number;
    receiverType: string;
    receiverId: number;
    content: string;
    relatedId: number;
  }) {
    const preview = params.content.split('\n')[0];
    let conversationId: number | null = null;
    let message: any = null;
    await this.prisma.$transaction(async (tx) => {
      const conv = await tx.conversation.upsert({
        where: {
          clientId_techId: { clientId: params.clientId, techId: params.techId },
        },
        update: { lastMessage: preview, lastMessageAt: new Date() },
        create: {
          clientId: params.clientId,
          techId: params.techId,
          lastMessage: preview,
          lastMessageAt: new Date(),
        },
      });
      conversationId = conv.id;
      message = await tx.message.create({
        data: {
          conversationId: conv.id,
          senderType: params.senderType,
          senderId: params.senderId,
          receiverType: params.receiverType,
          receiverId: params.receiverId,
          messageType: 'system',
          content: params.content,
          relatedType: 'binding',
          relatedId: params.relatedId,
        },
      });
    });
    if (message && conversationId) {
      try {
        const conv = await this.prisma.conversation.findUnique({
          where: { id: conversationId },
        });
        this.chatGateway.server
          .to(`conversation:${String(conversationId)}`)
          .emit('message:new', { message, conversation: conv });
      } catch (e) {
        console.error('[ClientAuthService] 绑定系统消息 WS 推送失败:', e);
      }
    }
  }

  async unbindTechnician(clientUserId: number, techId: number, confirmAccountClosure = false) {
    const binding = await this.prisma.clientTechBinding.findUnique({
      where: {
        clientId_techId: {
          clientId: clientUserId,
          techId: techId,
        },
      },
    });

    if (!binding || binding.status !== 'active') {
      throw new NotFoundException('绑定关系不存在');
    }

    const activeBindingCount = await this.prisma.clientTechBinding.count({
      where: { clientId: clientUserId, status: 'active' },
    });
    const closesAccount = activeBindingCount <= 1;
    if (closesAccount && !confirmAccountClosure) {
      throw new BadRequestException('解绑最后一位美甲师将注销账号，请确认后重试');
    }

    // 待上门/待到店/进行中：正在进行的预约，禁止解除绑定。
    const BLOCKING_STATUSES = ['pending_home', 'pending_shop', 'in_progress'];
    // 历史状态：解除后保留，不删除、不改动。
    const TERMINAL_STATUSES = ['completed', 'cancelled', 'expired'];

    const blockingCount = await this.prisma.order.count({
      where: {
        clientUserId,
        technicianId: techId,
        status: { in: BLOCKING_STATUSES },
      },
    });
    if (blockingCount > 0) {
      throw new BadRequestException(
        '有正在进行的美甲预约，无法解除与该美甲师的绑定关系，请完成预约再试',
      );
    }

    const result = await this.prisma.$transaction(async (tx) => {
      // 其余未完结的预约（待报价/待确认等）随解除一并取消；历史记录保留。
      await tx.order.updateMany({
        where: {
          clientUserId,
          technicianId: techId,
          status: { notIn: [...BLOCKING_STATUSES, ...TERMINAL_STATUSES] },
        },
        data: { status: 'cancelled' },
      });

      const updated = await tx.clientTechBinding.update({
        where: { id: binding.id },
        data: { status: 'inactive' },
      });

      if (closesAccount) {
        await tx.clientTechBinding.updateMany({
          where: { clientId: clientUserId },
          data: { status: 'inactive', isDefault: false, note: null },
        });
        await tx.clientAddress.deleteMany({ where: { clientId: clientUserId } });
        await tx.customer.updateMany({
          where: { clientUserId },
          data: {
            name: '已注销用户', phone: null, avatarUrl: null,
            gender: null, birthday: null, address: null, tags: null, notes: null,
          },
        });
        await tx.nailWorkShareGrant.updateMany({
          where: { clientUserId },
          data: { revokedAt: new Date() },
        });
        await tx.deviceToken.deleteMany({
          where: { clientUserId, role: 'client' },
        });
        await tx.wechatSubscriptionAuthorization.deleteMany({
          where: { ownerKey: `client:${clientUserId}`, role: 'client' },
        });
        await tx.wechatIdentity.updateMany({
          where: { clientUserId },
          data: { clientUserId: null },
        });
        await tx.clientUser.update({
          where: { id: clientUserId },
          data: {
            status: 'deleted',
            phone: `deleted_client_${clientUserId}`,
            wechat: null,
            passwordHash: '',
            managedPasswordCiphertext: null,
            nickname: '已注销用户',
            avatarUrl: null,
            city: null,
            bio: null,
            tokenVersion: { increment: 1 },
          },
        });
      }

      // If unbinding the default, set another as default
      if (binding.isDefault) {
        const anotherBinding = await tx.clientTechBinding.findFirst({
          where: {
            clientId: clientUserId,
            status: 'active',
            id: { not: binding.id },
          },
          orderBy: { createdAt: 'desc' },
        });

        if (anotherBinding) {
          await tx.clientTechBinding.update({
            where: { id: anotherBinding.id },
            data: { isDefault: true },
          });
        }
      }

      return updated;
    });

    return { binding: result, accountClosed: closesAccount };
  }

  async cancelPendingBinding(clientUserId: number, techId: number) {
    const binding = await this.prisma.clientTechBinding.findUnique({
      where: { clientId_techId: { clientId: clientUserId, techId } },
    });
    if (!binding || binding.status !== 'pending') {
      throw new NotFoundException('待确认的绑定申请不存在');
    }
    await this.prisma.clientTechBinding.update({
      where: { id: binding.id },
      data: { status: 'inactive', isDefault: false },
    });
    return { success: true };
  }

  async setDefaultTechnician(clientUserId: number, techId: number) {
    const binding = await this.prisma.clientTechBinding.findUnique({
      where: {
        clientId_techId: {
          clientId: clientUserId,
          techId: techId,
        },
      },
    });

    if (!binding || binding.status !== 'active') {
      throw new NotFoundException('绑定关系不存在');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.clientTechBinding.updateMany({
        where: { clientId: clientUserId },
        data: { isDefault: false },
      });

      await tx.clientTechBinding.update({
        where: { id: binding.id },
        data: { isDefault: true },
      });
    });

    return { success: true };
  }

  async updateProfile(
    clientUserId: number,
    data: {
      nickname?: string;
      avatarUrl?: string;
      wechat?: string | null;
      city?: string | null;
      bio?: string | null;
    },
  ) {
    let normalizedWechat: string | null | undefined = undefined;
    if (data.wechat !== undefined) {
      const trimmed = data.wechat === null ? '' : String(data.wechat).trim();
      if (trimmed.length > 64) {
        throw new BadRequestException('微信号最多 64 个字符');
      }
      normalizedWechat = trimmed || null;
    }

    const beforeClient = await this.prisma.clientUser.findUnique({
      where: { id: clientUserId },
      select: { nickname: true, phone: true },
    });

    const client = await this.prisma.clientUser.update({
      where: { id: clientUserId },
      data: {
        ...(data.nickname !== undefined && { nickname: data.nickname }),
        ...(data.avatarUrl !== undefined && { avatarUrl: data.avatarUrl }),
        ...(normalizedWechat !== undefined && { wechat: normalizedWechat }),
        ...(data.city !== undefined && { city: data.city }),
        ...(data.bio !== undefined && { bio: data.bio }),
      },
    });

    // 头像始终同步到美甲师端客户快照；名称仅在美甲师未自定义备注名时跟随客户端昵称更新，绝不覆盖美甲师备注名。
    if (data.avatarUrl !== undefined) {
      await this.prisma.customer.updateMany({
        where: { clientUserId },
        data: { avatarUrl: data.avatarUrl },
      });
    }
    if (data.nickname !== undefined && data.nickname) {
      const defaultNames = Array.from(
        new Set(
          [beforeClient?.nickname, beforeClient?.phone].filter(
            (v): v is string => Boolean(v && v.trim()),
          ),
        ),
      );
      if (defaultNames.length > 0) {
        await this.prisma.customer.updateMany({
          where: { clientUserId, name: { in: defaultNames } },
          data: { name: data.nickname },
        });
      }
    }

    return this.mapClientSelf(client);
  }

  private mapClientSelf(client: {
    id: number;
    nickname: string | null;
    phone: string;
    wechat?: string | null;
    avatarUrl: string | null;
    city: string | null;
    bio: string | null;
    status: string;
  }) {
    return {
      id: client.id,
      nickname: client.nickname,
      phone: client.phone,
      wechat: client.wechat ?? null,
      avatarUrl: client.avatarUrl,
      city: client.city,
      bio: client.bio,
      status: client.status,
    };
  }

  async changePassword(
    clientUserId: number,
    oldPassword: string,
    newPassword: string,
  ) {
    const client = await this.prisma.clientUser.findUnique({
      where: { id: clientUserId },
    });
    if (!client) {
      throw new NotFoundException('用户不存在');
    }
    if (!client.passwordHash) {
      throw new BadRequestException('账号未设置密码');
    }
    const valid = await bcrypt.compare(oldPassword, client.passwordHash);
    if (!valid) {
      throw new BadRequestException('当前密码不正确');
    }
    const sameAsOld = await bcrypt.compare(newPassword, client.passwordHash);
    if (sameAsOld) {
      throw new BadRequestException('新密码不能与当前密码相同');
    }
    const passwordHash = await bcrypt.hash(newPassword, 10);
    const updated = await this.prisma.clientUser.update({
      where: { id: clientUserId },
      data: {
        passwordHash,
        managedPasswordCiphertext: null,
        tokenVersion: { increment: 1 },
      },
    });
    return {
      success: true,
      accessToken: this.signToken(
        updated.id,
        updated.phone,
        updated.tokenVersion,
      ),
      refreshToken: this.signRefreshToken(
        updated.id,
        updated.phone,
        updated.tokenVersion,
      ),
    };
  }

  private async findActiveTechnicianByInviteCode(
    inviteCode: string,
    notFoundMessage: string,
  ) {
    const technicianId = launchTechnicianFilterId();
    const technician = await this.prisma.technician.findFirst({
      where: {
        invitationCode: inviteCode,
        status: 'active',
        ...(technicianId ? { id: technicianId } : {}),
      },
    });

    if (!technician) {
      throw new NotFoundException(INVALID_ARTIST_INVITE);
    }

    return technician;
  }

  async findTechnicianByInviteCode(inviteCode: string) {
    const normalizedCode = String(inviteCode || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{8}$/.test(normalizedCode)) {
      throw new NotFoundException('邀请码无效或美甲师不存在');
    }
    const technician = await this.findActiveTechnicianByInviteCode(
      normalizedCode,
      '邀请码无效或美甲师不存在',
    );

    return {
      id: technician.id,
      name: technician.name,
      phone: technician.phone,
      avatarUrl: technician.avatarUrl,
      city: technician.city,
      serviceArea: technician.serviceArea,
      status: technician.status,
      homeService: technician.homeService,
        homeServiceSettings: publicHomeSettings(technician.homeServiceSettings),
      shopService: technician.shopService,
      shopAddresses: technician.shopAddresses
        ? JSON.parse(technician.shopAddresses)
        : [],
      serviceItems: this.parseServiceItems(technician.serviceItems),
      invitationCode: technician.invitationCode,
    };
  }

  private signToken(clientUserId: number, phone: string, tokenVersion = 0) {
    return this.jwtService.sign({
      sub: clientUserId,
      phone,
      userType: 'client',
      tv: tokenVersion,
    });
  }

  private signRefreshToken(
    clientUserId: number,
    phone: string,
    tokenVersion = 0,
  ) {
    return this.jwtService.sign(
      {
        sub: clientUserId,
        phone,
        userType: 'client',
        tokenType: 'refresh',
        tv: tokenVersion,
      },
      { expiresIn: '30d' },
    );
  }

  async refreshAccessToken(refreshToken: string) {
    let payload: any;
    try {
      payload = this.jwtService.verify(refreshToken);
    } catch {
      throw new UnauthorizedException('刷新令牌无效或已过期');
    }

    if (payload.tokenType !== 'refresh') {
      throw new UnauthorizedException('无效的令牌类型');
    }

    const client = await this.prisma.clientUser.findUnique({
      where: { id: payload.sub },
    });

    if (!client || client.status !== 'active') {
      throw new UnauthorizedException('用户不存在或已被禁用');
    }
    if ((payload.tv ?? 0) !== client.tokenVersion) {
      throw new UnauthorizedException('登录状态已失效，请重新登录');
    }

    await resolvePhoneRole(this.prisma, client.phone);
    await assertClientBinding(this.prisma, client.id);
    return {
      accessToken: this.signToken(client.id, client.phone, client.tokenVersion),
      refreshToken: this.signRefreshToken(
        client.id,
        client.phone,
        client.tokenVersion,
      ),
    };
  }

  private parseServiceItems(serviceItems: string | null) {
    return serviceItems ? JSON.parse(serviceItems) : buildDefaultServiceItems();
  }

  // 解析技师工作时间方案（供客户端预约日历联动休息日/工作时段）
  private parseServiceSchedule(serviceSchedule: string | null) {
    if (!serviceSchedule) return null;
    try {
      return JSON.parse(serviceSchedule);
    } catch {
      return null;
    }
  }
}
